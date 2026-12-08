import Foundation
import ImageIO
import CoreGraphics

/// The hand-over point between the share extension and the app. Built into both targets.
/// One small file in the app group's Caches folder: capped at 4,000 UTF-16 units before it is written,
/// excluded from backups, readable only while the phone is unlocked, read once, and dropped after
/// 10 minutes (also on every app launch), so shared text never sits around.
enum SharedInbox {
    static let group = "group.uk.keepwise.app"
    static let maxShare = 4000
    static let maxAge: TimeInterval = 10 * 60

    private static var fileURL: URL? {
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return nil }
        let caches = container.appendingPathComponent("Library/Caches", isDirectory: true)
        try? FileManager.default.createDirectory(at: caches, withIntermediateDirectories: true)
        return caches.appendingPathComponent("share-inbox.json")
    }

    /// Cuts to the agreed length without splitting an emoji, and drops nulls.
    static func clean(_ text: String) -> String? {
        var clean = text.replacingOccurrences(of: "\u{0}", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.utf16.count > maxShare {
            var units = Array(clean.utf16.prefix(maxShare))
            if let last = units.last, UTF16.isLeadSurrogate(last) { units.removeLast() }
            clean = String(decoding: units, as: UTF16.self)
        }
        return clean.isEmpty ? nil : clean
    }

    static func put(_ text: String) {
        guard let clean = clean(text), var url = fileURL else { return }
        let record: [String: Any] = ["text": clean, "at": Date().timeIntervalSince1970]
        guard let data = try? JSONSerialization.data(withJSONObject: record) else { return }
        do {
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
        } catch {
            try? FileManager.default.removeItem(at: url)
        }
    }

    /// The waiting text, if fresh. Always deletes the file.
    static func take() -> String? {
        guard let url = fileURL else { return nil }
        defer { try? FileManager.default.removeItem(at: url) }
        guard let data = try? Data(contentsOf: url),
              let record = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let text = record["text"] as? String,
              let at = record["at"] as? Double,
              Date().timeIntervalSince1970 - at <= maxAge else { return nil }
        return clean(text)
    }

    /// Called at launch: removes a stale item without opening it.
    static func dropIfStale() {
        guard let url = fileURL,
              let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
              let modified = attrs[.modificationDate] as? Date else { return }
        if Date().timeIntervalSince(modified) > maxAge { try? FileManager.default.removeItem(at: url) }
    }
}

/// A shared screenshot waiting for the app: one JPEG in the app group's Caches folder, shrunk on the phone to a
/// longest side of 2,000 px and at most 4 MB, excluded from backups, file protection on, read once, gone after
/// 10 minutes. The app hands it to the checker page in memory (agreed with Team 5), never in a URL.
enum SharedImageInbox {
    static let maxSide: CGFloat = 2000
    static let maxBytes = 4 * 1024 * 1024
    static let quality: CGFloat = 0.85

    private static var fileURL: URL? {
        guard let container = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: SharedInbox.group) else { return nil }
        let caches = container.appendingPathComponent("Library/Caches", isDirectory: true)
        try? FileManager.default.createDirectory(at: caches, withIntermediateDirectories: true)
        return caches.appendingPathComponent("share-image.jpg")
    }

    /// Shrinks without decoding the full image (ImageIO thumbnail), so big photos fit in the extension's memory.
    static func shrink(_ source: CGImageSource) -> Data? {
        let options: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxSide,
        ]
        guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { return nil }
        let data = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(data, "public.jpeg" as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: quality] as CFDictionary)
        guard CGImageDestinationFinalize(dest), data.length > 0, data.length <= maxBytes else { return nil }
        return data as Data
    }

    static func put(_ jpeg: Data) {
        guard jpeg.count <= maxBytes, var url = fileURL else { return }
        do {
            try jpeg.write(to: url, options: [.atomic, .completeFileProtection])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
        } catch {
            try? FileManager.default.removeItem(at: url)
        }
    }

    static func take() -> Data? {
        guard let url = fileURL else { return nil }
        defer { try? FileManager.default.removeItem(at: url) }
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
              let modified = attrs[.modificationDate] as? Date,
              Date().timeIntervalSince(modified) <= SharedInbox.maxAge,
              let data = try? Data(contentsOf: url), data.count <= maxBytes else { return nil }
        return data
    }

    static func dropIfStale() {
        guard let url = fileURL,
              let attrs = try? FileManager.default.attributesOfItem(atPath: url.path),
              let modified = attrs[.modificationDate] as? Date else { return }
        if Date().timeIntervalSince(modified) > SharedInbox.maxAge { try? FileManager.default.removeItem(at: url) }
    }

    /// The script that hands the image to the checker page, retrying until it says it is ready (up to 10 s).
    static func handOverScript(_ jpeg: Data) -> String {
        "(function(d){var n=0;function go(){"
            + "if(location.pathname!=='/library/check')return;"
            + "if(window.__kwShareImageReady){window.dispatchEvent(new CustomEvent('kw:share-image',{detail:d}));return;}"
            + "if(++n<20)setTimeout(go,500);}go();})({type:'image/jpeg',dataUrl:'data:image/jpeg;base64,"
            + jpeg.base64EncodedString() + "'});"
    }
}
