import Foundation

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
