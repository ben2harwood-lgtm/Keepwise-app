import UIKit
import WebKit
import Capacitor

/// A8: the rules for one file from the KeepWise site to the share sheet. Pure, unit-tested (AppTests/FileRulesTests).
/// Mirrors StoreRules.fileMimeType / base64FileSize / decodeFile on Android. Fail closed.
enum FileRules {
    static let maxBytes = 10 * 1024 * 1024
    /// Longest padded base64 that can hold maxBytes. Checked before anything is decoded.
    static let maxBase64Chars = (maxBytes + 2) / 3 * 4
    static let types: [String: String] = [
        "txt": "text/plain", "ics": "text/calendar", "json": "application/json",
        "png": "image/png", "wav": "audio/wav", "pdf": "application/pdf"
    ]

    /// The page is on the KeepWise site: the site half of householdUnlocked's check.
    static func isSite(_ page: URL?, site: String?) -> Bool {
        guard let page, let site, !site.isEmpty else { return false }
        return page.absoluteString.hasPrefix(site + "/")
    }

    /// The MIME type for this name and type, or nil if refused. The name is 1 to 100 characters of letters, digits,
    /// space, dot, dash and underscore, with exactly one dot (one extension), not leading, and an allowed extension.
    /// The type (before any ";" parameters) must be that extension's; audio/x-wav is also accepted for .wav.
    static func mimeType(name: String?, type: String?) -> String? {
        guard let name, let type, (1...100).contains(name.count) else { return nil }
        let allowed = Set("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 ._-".unicodeScalars)
        guard name.unicodeScalars.count == name.count, name.unicodeScalars.allSatisfy({ allowed.contains($0) }) else { return nil }
        guard !name.hasPrefix("."), !name.contains(".."), name.filter({ $0 == "." }).count == 1,
              let dot = name.firstIndex(of: ".") else { return nil }
        let ext = String(name[name.index(after: dot)...])
        guard let expected = types[ext] else { return nil }
        let base = (type.split(separator: ";", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? "")
            .trimmingCharacters(in: .whitespaces).lowercased()
        if base == expected || (expected == "audio/wav" && base == "audio/x-wav") { return expected }
        return nil
    }

    /// The decoded size of standard padded base64, or nil if it isn't that, is empty, or is over maxBytes.
    /// Looks only at the length and characters: nothing is decoded.
    static func base64Size(_ base64: String?) -> Int? {
        guard let base64 else { return nil }
        let chars = Array(base64.utf8)
        let length = chars.count
        guard length > 0, length <= maxBase64Chars, length % 4 == 0 else { return nil }
        let equals = UInt8(ascii: "=")
        let padding = chars[length - 1] == equals ? (chars[length - 2] == equals ? 2 : 1) : 0
        for c in chars[0..<(length - padding)] {
            let ok = (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c == 43 || c == 47
            if !ok { return nil }
        }
        let size = length / 4 * 3 - padding
        return size > maxBytes ? nil : size
    }

    /// The file's bytes, or nil if the base64 is refused.
    static func decode(_ base64: String?) -> Data? {
        guard let size = base64Size(base64), let base64, let data = Data(base64Encoded: base64), data.count == size else {
            return nil
        }
        return data
    }
}

/// A8: the one save or print sheet that can be open, and the temporary folder a shared file waits in.
/// Files go only in tmp/KeepWiseFiles/<random>/, with complete file protection, and are deleted when the sheet
/// closes, whatever the outcome. The folder is swept on start and on becoming active, never while a sheet is open.
final class FileSheets {
    static let shared = FileSheets()
    private(set) var isOpen = false
    let root: URL

    init(root: URL = FileManager.default.temporaryDirectory.appendingPathComponent("KeepWiseFiles", isDirectory: true)) {
        self.root = root
    }

    /// Claims the one sheet. False if one is already open.
    func claim() -> Bool {
        if isOpen { return false }
        isOpen = true
        return true
    }

    func release() { isOpen = false }

    /// Writes the file into a new random folder. Returns the file's URL, or nil (and nothing left behind) on failure.
    func write(_ data: Data, name: String) -> URL? {
        let folder = root.appendingPathComponent(UUID().uuidString, isDirectory: true)
        let protection: [FileAttributeKey: Any] = [.protectionKey: FileProtectionType.complete]
        do {
            try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true, attributes: protection)
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: false, attributes: protection)
            let file = folder.appendingPathComponent(name, isDirectory: false)
            try data.write(to: file, options: [.withoutOverwriting, .completeFileProtection])
            return file
        } catch {
            remove(folder)
            return nil
        }
    }

    func remove(_ folder: URL) {
        try? FileManager.default.removeItem(at: folder)
    }

    /// Deletes everything left in the temporary folder (the app was killed with a sheet open). Not while one is open.
    func sweep() {
        guard !isOpen else { return }
        try? FileManager.default.removeItem(at: root)
    }
}

extension StoreRulesPlugin {
    private var keepWiseSite: String? { Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String }

    @objc func fileSupport(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard FileRules.isSite(self.bridge?.webView?.url, site: self.keepWiseSite) else {
                return call.reject("Not available here")
            }
            call.resolve(["save": true, "print": true])
        }
    }

    /// Shares one file through UIActivityViewController. Resolves "shared" only when the sheet completes an action.
    @objc func saveFile(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let webView = self.bridge?.webView, let presenter = self.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil, FileRules.isSite(webView.url, site: self.keepWiseSite) else {
                return call.reject("Not available here")
            }
            guard let name = call.getString("name"), FileRules.mimeType(name: name, type: call.getString("type")) != nil,
                  FileRules.base64Size(call.getString("base64")) != nil else {
                return call.reject("Invalid file")
            }
            guard presenter.presentedViewController == nil, FileSheets.shared.claim() else { return call.reject("busy") }
            let sheets = FileSheets.shared
            guard let data = FileRules.decode(call.getString("base64")), let file = sheets.write(data, name: name) else {
                sheets.release()
                return call.reject("Save failed")
            }
            let folder = file.deletingLastPathComponent()
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.excludedActivityTypes = [.saveToCameraRoll, .assignToContact]
            if let popover = sheet.popoverPresentationController {
                popover.sourceView = webView
                popover.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
                popover.permittedArrowDirections = []
            }
            var answered = false
            sheet.completionWithItemsHandler = { _, completed, _, error in
                DispatchQueue.main.async {
                    sheets.remove(folder)
                    guard !answered else { return }
                    answered = true
                    sheets.release()
                    if error != nil { return call.reject("Save failed") }
                    call.resolve(["outcome": completed ? "shared" : "cancelled"])
                }
            }
            presenter.present(sheet, animated: true)
        }
    }

    /// Prints the page on screen with the system print sheet. Creates no file.
    @objc func print(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let webView = self.bridge?.webView, FileRules.isSite(webView.url, site: self.keepWiseSite) else {
                return call.reject("Not available here")
            }
            guard UIPrintInteractionController.isPrintingAvailable else { return call.reject("Print unavailable") }
            guard self.bridge?.viewController?.presentedViewController == nil, FileSheets.shared.claim() else {
                return call.reject("busy")
            }
            let controller = UIPrintInteractionController.shared
            let info = UIPrintInfo(dictionary: nil)
            info.outputType = .general
            info.jobName = "KeepWise"
            controller.printInfo = info
            controller.printFormatter = webView.viewPrintFormatter()
            var answered = false
            let done: UIPrintInteractionController.CompletionHandler = { controller, completed, error in
                guard !answered else { return }
                answered = true
                controller.printFormatter = nil
                FileSheets.shared.release()
                if error != nil { return call.reject("Print failed") }
                call.resolve(["outcome": completed ? "opened" : "cancelled"])
            }
            let shown: Bool
            if UIDevice.current.userInterfaceIdiom == .pad {
                let rect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
                shown = controller.present(from: rect, in: webView, animated: true, completionHandler: done)
            } else {
                shown = controller.present(animated: true, completionHandler: done)
            }
            if !shown, !answered {
                answered = true
                controller.printFormatter = nil
                FileSheets.shared.release()
                call.reject("Print unavailable")
            }
        }
    }
}
