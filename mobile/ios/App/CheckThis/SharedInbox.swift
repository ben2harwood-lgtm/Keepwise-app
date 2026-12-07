import Foundation

// Built into both the app and the share extension.
/// The hand-over point between the share extension and the app: one item in the shared app group.
enum SharedInbox {
    static let group = "group.uk.keepwise.app"
    static let key = "pendingShare"
    static let keyAt = "pendingShareAt"
    /// Shares older than this are dropped rather than opened by surprise later.
    static let maxAge: TimeInterval = 10 * 60

    static func put(_ text: String) {
        guard let defaults = UserDefaults(suiteName: group) else { return }
        defaults.set(text, forKey: key)
        defaults.set(Date().timeIntervalSince1970, forKey: keyAt)
    }

    static func take() -> String? {
        guard let defaults = UserDefaults(suiteName: group) else { return nil }
        let text = defaults.string(forKey: key)
        let at = defaults.double(forKey: keyAt)
        defaults.removeObject(forKey: key)
        defaults.removeObject(forKey: keyAt)
        guard let text, Date().timeIntervalSince1970 - at <= maxAge else { return nil }
        return text
    }
}
