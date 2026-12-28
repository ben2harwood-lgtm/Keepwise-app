import Foundation
import CryptoKit
import WebKit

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
        // Time away is counted above; idle time starts again from the return.
        lastTouch = now
    }

    /// Q02: when the screen was last touched while the app was in front.
    private var lastTouch: ContinuousClock.Instant?

    mutating func touched(_ now: ContinuousClock.Instant) {
        lastTouch = now
    }

    /// Q02: five minutes in front with no touch while unlocked re-locks. True if this call re-locked.
    mutating func idle(_ now: ContinuousClock.Instant) -> Bool {
        guard unlocked else { return false }
        guard let lastTouch else {
            self.lastTouch = now
            return false
        }
        guard lastTouch.duration(to: now) >= .seconds(300) else { return false }
        unlocked = false
        return true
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

/// Q02 J01-1: notices when the signed-in account changes (sign-in, sign-out or another adult), from the site's own
/// sign-in cookies, read natively (they are HttpOnly, so a page can't set them over the real ones). Only a SHA-256 of
/// the account is kept, in memory. The account is the session token's `sub`, so the hourly renewal (which replaces both
/// cookies with new values for the same adult) is not a change. With only the renewal cookie present nothing can be
/// told, and nothing changes. The first look is the starting point. Mirrors SignInWatch.java.
struct SignInWatch {
    static let session = "kw_adult_session"
    static let renew = "kw_adult_renew"
    private var last: String?

    /// True when the account in these cookie values differs from the one seen last time.
    mutating func changed(session: String?, renew: String?) -> Bool {
        guard let now = Self.account(session: session, renew: renew) else { return false }
        guard let last else {
            self.last = now
            return false
        }
        guard last != now else { return false }
        self.last = now
        return true
    }

    /// A SHA-256 of who is signed in ("signed-out" when neither cookie is there), or nil if it can't be told.
    static func account(session: String?, renew: String?) -> String? {
        let who: String
        if let session, !session.isEmpty {
            who = subject(session).map { "account:" + $0 } ?? "token:" + session
        } else if let renew, !renew.isEmpty {
            return nil
        } else {
            who = "signed-out"
        }
        return SHA256.hash(data: Data(who.utf8)).map { String(format: "%02x", $0) }.joined()
    }

    /// The token's `sub` claim (read only: the server checks the signature), or nil.
    static func subject(_ token: String) -> String? {
        let parts = token.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 3, token.count <= 8192 else { return nil }
        var base64 = parts[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while base64.count % 4 != 0 { base64 += "=" }
        guard let data = Data(base64Encoded: base64),
              let claims = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let sub = claims["sub"] as? String, !sub.isEmpty else { return nil }
        return sub
    }

    /// The sign-in cookies the site itself set: HttpOnly, path "/", on the configured site's host only. A cookie a
    /// page script could write (not HttpOnly), or one for another host or path, is ignored.
    static func pick(_ cookies: [HTTPCookie], host: String?) -> (session: String?, renew: String?) {
        guard let host = host?.lowercased() else { return (nil, nil) }
        let ours = cookies.filter { cookie in
            var domain = cookie.domain.lowercased()
            if domain.hasPrefix(".") { domain.removeFirst() }
            return cookie.isHTTPOnly && cookie.path == "/" && domain == host
        }
        return (ours.first { $0.name == session }?.value, ours.first { $0.name == renew }?.value)
    }
}

/// Q02 J01-1: the Back and Forward pages from before the last account change. None is shown again: a move to one
/// goes to Home instead, and swiping stays off while any is left. Pure logic, unit-tested (AppTests).
struct LastAccountPages<Item: AnyObject> {
    private(set) var items: [Item] = []
    private let address: (Item) -> [URL?]

    init(address: @escaping (Item) -> [URL?]) {
        self.address = address
    }

    mutating func record(_ pages: [Item]) {
        items = pages
    }

    func holds(_ item: Item?) -> Bool {
        guard let item else { return false }
        return items.contains { $0 === item }
    }

    /// A Back or Forward move to this address may be to one of them.
    func holds(url: URL?) -> Bool {
        guard let url else { return false }
        return items.contains { address($0).contains(url) }
    }

    func anyIn(_ pages: [Item]) -> Bool {
        pages.contains { holds($0) }
    }
}

/// Q02 J01-1: holds each KeepWise main-frame response until the sign-in cookies have been read, so a page from a newly
/// signed-in account is never shown while the last account's unlock still holds. Everything else goes straight to
/// Capacitor's own delegate.
final class SignInResponseWatch: NSObject, WKNavigationDelegate {
    weak var inner: WKNavigationDelegate?
    /// Reads the cookies, acts on a change, then answers whether this response may be shown.
    var check: ((WKWebView, URL, @escaping (Bool) -> Void) -> Void)?

    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (inner?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        inner?.responds(to: aSelector) == true ? inner : nil
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let pass = { [weak self] in
            // Capacitor's delegate doesn't decide responses today; if it ever does, it decides.
            if self?.inner?.webView?(webView, decidePolicyFor: navigationResponse, decisionHandler: decisionHandler) == nil {
                decisionHandler(.allow)
            }
        }
        guard navigationResponse.isForMainFrame, let url = navigationResponse.response.url,
              let host = url.host?.lowercased(), url.scheme == "https", StoreRules.keepwiseHosts.contains(host),
              let check else { return pass() }
        check(webView, url) { allowed in
            if allowed { pass() } else { decisionHandler(.cancel) }
        }
    }
}

/// Q02 J01-1: the app only reads the sign-in cookies here; it never sets, changes or extends one.
extension StoreRulesPlugin: WKHTTPCookieStoreObserver {
    /// Q02 J01-1: reads the sign-in cookies for the KeepWise hosts and acts if the account has changed.
    func readSignIn(_ store: WKHTTPCookieStore, then: (() -> Void)? = nil) {
        let site = (Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String).flatMap { URL(string: $0)?.host }
        store.getAllCookies { [weak self] cookies in
            let (session, renew) = SignInWatch.pick(cookies, host: site)
            DispatchQueue.main.async {
                if let self, self.signIn.changed(session: session, renew: renew) { self.accountChanged() }
                then?()
            }
        }
    }

    /// The sign-in cookies may have changed (any cookie change in the store is a reason to look).
    func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
        readSignIn(cookieStore)
    }
}
