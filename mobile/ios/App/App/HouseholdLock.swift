import Foundation

/// Per web view. Neither the successful unlock nor a destination survives a cold start.
struct HouseholdLock {
    var unlocked = false
    private var away: ContinuousClock.Instant?

    mutating func leave(_ now: ContinuousClock.Instant) {
        if away == nil { away = now }
    }

    /// A fresh successful unlock: time away before it no longer counts.
    mutating func unlock() {
        unlocked = true
        away = nil
    }

    mutating func resume(_ now: ContinuousClock.Instant) {
        if let away, away.duration(to: now) >= .seconds(300) { unlocked = false }
        away = nil
    }

    static func requiresUnlock(_ url: URL?) -> Bool {
        guard let url, let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              var host = parts.host?.lowercased() else { return false }
        if host.hasSuffix(".") { host.removeLast() }
        guard StoreRules.keepwiseHosts.contains(host) else { return false }
        var path = parts.percentEncodedPath
        for _ in 0..<3 where path.contains("%") {
            guard let decoded = path.removingPercentEncoding else { return true }
            path = decoded
        }
        guard !path.contains("%") else { return true }
        var segments = [String]()
        for part in path.lowercased().replacingOccurrences(of: "\\", with: "/").split(separator: "/") {
            if part == "." { continue }
            if part == ".." { _ = segments.popLast() }
            else { segments.append(String(part)) }
        }
        let route = "/" + segments.joined(separator: "/")
        return route == "/library" || route.hasPrefix("/library/household") || route == "/code-word"
    }
}
