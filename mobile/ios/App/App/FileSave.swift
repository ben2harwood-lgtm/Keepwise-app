import UIKit
import WebKit
import Security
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

    /// Never offered in the share sheet: no Save to Photos for text, no contact photos, no clipboard.
    static let excludedActivities: [UIActivity.ActivityType] = [.saveToCameraRoll, .assignToContact, .copyToPasteboard]

    enum SheetStep: Equatable { case shared, cancelled, failed }

    /// J08-6: what one share sheet answers, settled once. Each callback's result is recorded as it arrives, and a
    /// later one replaces it (from iOS 13, cancelling a share extension calls back with completed false and an
    /// activity type while the sheet stays open, and another action can still complete). The sheet is finished
    /// when an action completes, when the sheet itself is closed (a callback with no activity type), or when it has
    /// been seen off screen on two checks in a row; the recorded result is then the answer.
    struct ShareOutcome {
        private(set) var answer: SheetStep?
        private var recorded: SheetStep?
        private var goneChecks = 0

        mutating func callback(completed: Bool, activityChosen: Bool, failed: Bool) -> SheetStep? {
            guard answer == nil else { return nil }
            if completed { return settle(.shared) }
            let result: SheetStep = failed || recorded == .failed ? .failed : .cancelled
            if !activityChosen { return settle(result) }
            recorded = result
            goneChecks = 0
            return nil
        }

        mutating func check(presented: Bool) -> SheetStep? {
            guard answer == nil else { return nil }
            if presented {
                goneChecks = 0
                return nil
            }
            goneChecks += 1
            return goneChecks >= 2 ? settle(recorded ?? .cancelled) : nil
        }

            /// J01-4: the household re-locked with the sheet still open: it is closed and the save counts as cancelled.
        mutating func abandon() -> SheetStep? {
            guard answer == nil else { return nil }
            return settle(.cancelled)
        }

        private mutating func settle(_ step: SheetStep) -> SheetStep {
            answer = step
            return step
        }
    }

    /// J08-3: the StoreRules calls that only the KeepWise site's own main frame may make.
    static func isGuardedCall(plugin: String?, method: String?) -> Bool {
        plugin == "StoreRules" &&
            (method == "saveFile" || method == "print" || method == "fileSupport" || method == "fileTicket")
    }

    /// J08-3: a bridge message came from the main frame, and that frame's origin is exactly the KeepWise site
    /// (scheme, host and port; WebKit gives port 0 for the default port).
    static func trustedSender(mainFrame: Bool, scheme: String, host: String, port: Int, site: String?) -> Bool {
        guard mainFrame, let site, let url = URL(string: site), let siteScheme = url.scheme, let siteHost = url.host else {
            return false
        }
        return scheme.lowercased() == siteScheme.lowercased() && host.lowercased() == siteHost.lowercased() &&
            port == (url.port ?? 0)
    }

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
        // J08-8: the length first, with nothing copied, so an oversized request is refused before any allocation.
        let chars = base64.utf8
        let length = chars.count
        guard length > 0, length <= maxBase64Chars, length % 4 == 0 else { return nil }
        let equals = UInt8(ascii: "=")
        let padding = chars.last == equals ? (chars.dropLast().last == equals ? 2 : 1) : 0
        for c in chars.dropLast(padding) {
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

/// J01-12, J01-13: one native ticket per tap for save and print. Mirrors FileTickets.java. The generation only ever
/// goes up: it moves on every main-frame load (a reload of the same address too), every address change in the page,
/// a re-lock or the lock screen coming up, an account change and the app going to the background. A ticket is 128
/// random bits tied to the generation it was issued in; only the newest is kept, and each is used once. No clock is
/// involved. Main thread only. Pure, unit-tested (AppTests/FileRulesTests).
struct FileTickets {
    private(set) var generation: UInt64 = 0
    private var ticket: String?
    private var ticketGeneration: UInt64 = 0

    /// The page, the lock or the account moved on: every ticket and every operation started before now is refused.
    mutating func bump() {
        generation += 1
        ticket = nil
    }

    /// A new ticket for the page on screen now, or nil if no random bits could be had. Any older ticket is dropped.
    mutating func issue() -> String? {
        var bits = [UInt8](repeating: 0, count: 16)
        guard SecRandomCopyBytes(kSecRandomDefault, bits.count, &bits) == errSecSuccess else {
            ticket = nil
            return nil
        }
        let value = bits.map { String(format: "%02x", $0) }.joined()
        ticket = value
        ticketGeneration = generation
        return value
    }

    /// Uses the newest ticket, once: the generation the operation belongs to, or nil if
    /// it isn't the newest ticket or the generation has moved since it was issued.
    mutating func use(_ presented: String?) -> UInt64? {
        guard let newest = ticket, ticketGeneration == generation else { ticket = nil; return nil }
        // Roll-86 Q01 J01-17: an older (or wrong) ticket is refused without using up the newest one.
        guard let presented, Array(newest.utf8) == Array(presented.utf8) else { return nil }
        ticket = nil
        return generation
    }

    /// The operation belongs to the generation now on screen.
    func current(_ operation: UInt64?) -> Bool {
        guard let operation else { return false }
        return operation == generation
    }
}

/// A8: the one save or print sheet that can be open, and the temporary folder a shared file waits in.
/// Files go only in tmp/KeepWiseFiles/<random>/, with complete file protection. The folder is swept when a sheet
/// finishes, on start, on becoming active and when protected data becomes available again (J08-7: a removal that
/// fails is retried by the next sweep), never while a sheet is open.
final class FileSheets {
    static let shared = FileSheets()
    private(set) var isOpen = false
    let root: URL

    init(root: URL = FileManager.default.temporaryDirectory.appendingPathComponent("KeepWiseFiles", isDirectory: true)) {
        self.root = root
        // J08-7: files with complete protection can't be removed while the device is locked; retry once it unlocks.
        NotificationCenter.default.addObserver(forName: UIApplication.protectedDataDidBecomeAvailableNotification,
                                               object: nil, queue: nil) { [weak self] _ in self?.sweep() }
    }

    /// Claims the one sheet. False if one is already open.
    func claim() -> Bool {
        if isOpen { return false }
        isOpen = true
        return true
    }

    func release() {
        isOpen = false
        openSheetCheck = nil
        closeForLock = nil
        closeOnMove = nil
    }

    /// J01-13: set while a print preview is open. Closes it when the generation moves (another page, a re-lock, an
    /// account change, the app going to the background), so it never draws a page its ticket wasn't for.
    var closeOnMove: (() -> Void)?

    /// J01-4: set while a share sheet or print preview is open. Closes it at once (no animation) and answers its call;
    /// called when the household re-locks. A file already handed to a destination, or a job already sent, is kept.
    var closeForLock: (() -> Void)?

    /// Set while a share sheet is open: finishes it if it has gone without a final callback.
    var openSheetCheck: (() -> Void)?

    /// On becoming active: finish a sheet that was closed without telling us, then clear what was left behind.
    func becameActive() {
        openSheetCheck?()
        sweep()
    }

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

/// J08-3: WebKit says which frame sent each bridge message, but Capacitor doesn't look. This sits in front of
/// Capacitor's "bridge" message handler: save, print and fileSupport go through only from the main frame on the
/// KeepWise site. A sub-frame's call is dropped (no Capacitor runs there to answer); the main frame on any other
/// origin gets "unavailable". Everything else is passed to Capacitor unchanged.
final class FileCallGate: NSObject, WKScriptMessageHandler {
    private static let name = "bridge"
    /// Roll-86 Q01 J01-13: callback id to the file generation it arrived in (main thread only).
    static var askedIn: [String: UInt64] = [:]
    private weak var inner: WebViewDelegationHandler?
    private weak var bridge: CapacitorBridge?
    private let site: String?

    private init(inner: WebViewDelegationHandler, bridge: CapacitorBridge, site: String?) {
        self.inner = inner
        self.bridge = bridge
        self.site = site
    }

    static func install(on bridge: CapacitorBridge, site: String?) {
        let handler = bridge.webViewDelegationHandler
        let controller = handler.contentController
        controller.removeScriptMessageHandler(forName: name)
        controller.add(FileCallGate(inner: handler, bridge: bridge, site: site), name: name)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if let body = message.body as? [String: Any], (body["type"] as? String) == "message",
           FileRules.isGuardedCall(plugin: body["pluginId"] as? String, method: body["methodName"] as? String) {
            let frame = message.frameInfo
            let origin = frame.securityOrigin
            guard FileRules.trustedSender(mainFrame: frame.isMainFrame, scheme: origin.protocol, host: origin.host,
                                          port: origin.port, site: site) else {
                if frame.isMainFrame { refuse(body) }
                return
            }
            // Roll-86 Q01 J01-13: the file generation when a ticket was asked for. If the page, the lock or the account
            // moves on (even back to the same address) before the request is handled, no ticket is issued for it.
            if (body["methodName"] as? String) == "fileTicket", let id = body["callbackId"] as? String,
               let rules = bridge?.plugin(withName: "StoreRules") as? StoreRulesPlugin {
                Self.askedIn[id] = rules.tickets.generation
            }
        }
        inner?.userContentController(controller, didReceive: message)
    }

    private func refuse(_ body: [String: Any]) {
        guard let id = body["callbackId"] as? String, let plugin = body["pluginId"] as? String,
              let method = body["methodName"] as? String else { return }
        let reply: [String: Any] = ["callbackId": id, "pluginId": plugin, "methodName": method, "success": false,
                                    "error": ["message": "unavailable"]]
        guard let data = try? JSONSerialization.data(withJSONObject: reply),
              let json = String(data: data, encoding: .utf8) else { return }
        bridge?.eval(js: "window.Capacitor.fromNative(\(json))")
    }
}

extension StoreRulesPlugin {
    private var keepWiseSite: String? { Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String }

    /// J01-12, J01-13: a ticket for one tap on save or print, on the page now on screen. Refused if `page` isn't that
    /// page or files aren't allowed here.
    @objc func fileTicket(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let askedIn = FileCallGate.askedIn.removeValue(forKey: call.callbackId)
            guard askedIn == self.tickets.generation,
                  let webView = self.bridge?.webView, FileRules.isSite(webView.url, site: self.keepWiseSite),
                  let page = call.getString("page"), page == webView.url?.absoluteString, !self.filesBlocked,
                  let ticket = self.tickets.issue() else {
                return call.reject("unavailable")
            }
            call.resolve(["ticket": ticket])
        }
    }

    @objc func fileSupport(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard FileRules.isSite(self.bridge?.webView?.url, site: self.keepWiseSite) else {
                return call.reject("unavailable")
            }
            // J08-10: only offer print where the device can actually print.
            call.resolve(["save": true, "print": UIPrintInteractionController.isPrintingAvailable])
        }
    }

    /// Shares one file through UIActivityViewController. Resolves "shared" only when the sheet completes an action.
    @objc func saveFile(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let webView = self.bridge?.webView, let presenter = self.bridge?.viewController,
                  presenter.viewIfLoaded?.window != nil, FileRules.isSite(webView.url, site: self.keepWiseSite),
                  !self.filesBlocked else {
                return call.reject("unavailable")
            }
            // J08-8: only the length is looked at here (no copy). The sheet is claimed before any expensive work,
            // and the checks, decoding and file writing happen off the main thread.
            let name = call.getString("name")
            let type = call.getString("type")
            let base64 = call.getString("base64")
            // J01-12: this tap's ticket, from this page in this generation, used once. The save belongs to that
            // generation: another page (or a return to the same address), a re-lock or leaving the app refuses it.
            let operation = self.tickets.use(call.getString("ticket"))
            guard self.tickets.current(operation) else { return call.reject("unavailable") }
            guard let base64, base64.utf8.count <= FileRules.maxBase64Chars else { return call.reject("failed") }
            guard presenter.presentedViewController == nil, FileSheets.shared.claim() else { return call.reject("busy") }
            let sheets = FileSheets.shared
            DispatchQueue.global(qos: .userInitiated).async {
                guard let name, FileRules.mimeType(name: name, type: type) != nil, let data = FileRules.decode(base64) else {
                    return DispatchQueue.main.async {
                        sheets.release()
                        call.reject("failed")
                    }
                }
                let file = sheets.write(data, name: name)
                DispatchQueue.main.async {
                    guard let file else {
                        sheets.release()
                        return call.reject("failed")
                    }
                    // Still allowed now the work is done (the page may have changed or been covered meanwhile).
                    guard presenter.viewIfLoaded?.window != nil, presenter.presentedViewController == nil,
                          FileRules.isSite(webView.url, site: self.keepWiseSite), !self.filesBlocked,
                          self.tickets.current(operation) else {
                        sheets.release()
                        sheets.sweep()
                        return call.reject("unavailable")
                    }
                    self.presentShareSheet(file: file, call: call, webView: webView, presenter: presenter)
                }
            }
        }
    }

    private func presentShareSheet(file: URL, call: CAPPluginCall, webView: WKWebView, presenter: UIViewController) {
        let sheets = FileSheets.shared
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.excludedActivityTypes = FileRules.excludedActivities
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = webView
            popover.sourceRect = CGRect(x: webView.bounds.midX, y: webView.bounds.midY, width: 1, height: 1)
            popover.permittedArrowDirections = []
        }
        var outcome = FileRules.ShareOutcome()
        var watcher: Timer?
        func finish(_ step: FileRules.SheetStep?) {
            guard let step else { return }
            watcher?.invalidate()
            watcher = nil
            sheet.completionWithItemsHandler = nil
            switch step {
            case .shared: call.resolve(["outcome": "shared"])
            case .cancelled: call.resolve(["outcome": "cancelled"])
            case .failed: call.reject("failed")
            }
            // J08-7: the temporary copy goes now; whatever can't be removed yet, a later sweep retries.
            sheets.release()
            sheets.sweep()
        }
        func check() {
            // J01-11: a sheet still being dismissed is still there (an interactive dismissal can be called off).
            // It counts as gone only once the dismissal has finished.
            finish(outcome.check(presented: sheet.presentingViewController != nil))
        }
        // J08-6: every result is recorded the moment it arrives; the sheet's closing is watched, not guessed.
        // J01-11: on the main thread already, recorded at once, not queued behind the watcher.
        sheet.completionWithItemsHandler = { activity, completed, _, error in
            let record = {
                finish(outcome.callback(completed: completed, activityChosen: activity != nil, failed: error != nil))
            }
            if Thread.isMainThread { record() } else { DispatchQueue.main.async(execute: record) }
        }
        // Back in the app: look at once, in case the sheet went while the app was away.
        sheets.openSheetCheck = { check() }
        sheets.closeForLock = {
            // Dismiss from the presenter, so a share extension the sheet opened (Mail, Save to Files) closes too.
            if let presenting = sheet.presentingViewController { presenting.dismiss(animated: false) }
            finish(outcome.abandon())
        }
        presenter.present(sheet, animated: true) {
            guard outcome.answer == nil else { return }
            watcher = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in check() }
        }
    }

    /// Prints the page on screen with the system print sheet. Creates no file.
    @objc func print(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            // J01-13: this tap's ticket, checked before the preview is presented; the preview closes if the
            // generation moves while it is open.
            let operation = self.tickets.use(call.getString("ticket"))
            guard let webView = self.bridge?.webView, FileRules.isSite(webView.url, site: self.keepWiseSite),
                  !self.filesBlocked, self.tickets.current(operation) else {
                return call.reject("unavailable")
            }
            guard UIPrintInteractionController.isPrintingAvailable else { return call.reject("unavailable") }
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
                if error != nil { return call.reject("failed") }
                call.resolve(["outcome": completed ? "opened" : "cancelled"])
            }
            // J01-4: re-locked with the print preview open: close it. A job already sent is not affected.
            FileSheets.shared.closeForLock = {
                controller.dismiss(animated: false)
                done(controller, false, nil)
            }
            FileSheets.shared.closeOnMove = FileSheets.shared.closeForLock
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
                call.reject("failed")
            }
        }
    }
}
