import Foundation
import CryptoKit
import Security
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
        // H11 J01-7: Something's happened keeps records of what happened; its page needs the unlock too.
        return route == "/library" || route.hasPrefix("/library/household") || route == "/code-word"
            || route == "/library/x/something-happened" || route.hasPrefix("/library/x/something-happened/")
    }
}

/// Q02 J01-1: notices when the signed-in account changes (sign-in, sign-out or another adult), from the site's own
/// sign-in cookies, read natively (they are HttpOnly, so a page can't set them over the real ones). In memory, a SHA-256
/// of the account. The account is the session token's `sub`, so the hourly renewal (which replaces both
/// cookies with new values for the same adult) is not a change. With only the renewal cookie present nothing can be
/// told, and nothing changes. The first look is the starting point. Mirrors SignInWatch.java.
///
/// Brief D item 1: an account that changed while the app was closed. With a memory, the app also keeps, between runs,
/// a salted SHA-256 of the last signed-in account's `sub` (mark, with its random salt; never a cookie), in a file
/// excluded from backup (SignInMarkFile). The first look of a run compares with it:
///  - no salt yet (the first start ever, or the first with this version): the account is recorded, nothing is cleared;
///  - signed in as another account, or signed in with no mark left (the last run ended signed out): a change;
///  - signed out with a mark stored (the sign-in ran out or was ended while closed): a change, and the mark goes;
///  - the file is there but can't be read: before the phone's first unlock (file protection), nothing is looked at or
///    written, and the next look (a return to the app, a cookie change) tries again; still unreadable with the phone
///    unlocked (a damaged file), a change, and the file starts again.
/// With waitsForSite, a first look that finds nobody signed in counts only once the site has answered (siteResponded):
/// at a cold start WebKit may not have loaded its saved cookies yet, and that empty read isn't a sign-out. Every site
/// page's response reads the cookies again before it is shown, so a sign-out while closed is still acted on first.
/// A change is acted on first, and the mark updated after (commit()), so a stop in between means clearing again.
struct SignInWatch {
    /// The older site's fixed names, read only while no named sign-in cookie is present (pick).
    static let session = "kw_adult_session"
    static let renew = "kw_adult_renew"
    /// Which sign-in the site uses: the first 20 characters of its id. A sign-out leaves it behind.
    static let current = "kw_adult_current"
    /// The stored items (the privacy notice names them): a salted SHA-256 of the account's `sub`, and its salt.
    static let markKey = "signInMark"
    static let saltKey = "signInSalt"
    private var last: String?
    private let memory: SignInMemory?
    /// Whether the phone has been unlocked since it started (protected files can be read).
    private let deviceUnlocked: () -> Bool
    /// What commit() writes: a new mark, "" to remove it, or nil for nothing.
    private var pending: String?
    /// Whether a signed-out first look waits for the site's first answer.
    private let waitsForSite: Bool
    private var siteAnswered = false

    init(memory: SignInMemory? = nil, deviceUnlocked: @escaping () -> Bool = { true }, waitsForSite: Bool = false) {
        self.memory = memory
        self.deviceUnlocked = deviceUnlocked
        self.waitsForSite = waitsForSite
    }

    /// A main-frame response from the site has come in: WebKit's saved cookies are loaded by now.
    mutating func siteResponded() { siteAnswered = true }

    /// Whether this run's first look has happened (an account that changed while closed has been acted on).
    var looked: Bool { last != nil }

    /// True when the account in these cookie values differs from the one seen last time (or, on the first look of a
    /// run, from the stored mark). After acting on a change, call commit().
    mutating func changed(session: String?, renew: String?) -> Bool {
        guard let now = Self.account(session: session, renew: renew) else { return false }
        let signedOut = session?.isEmpty ?? true
        let sub = signedOut ? nil : session.flatMap(Self.subject)
        guard let last else {
            // Cold start: an empty cookie store may only mean WebKit hasn't loaded its cookies yet. Looked at again later.
            if signedOut, waitsForSite, !siteAnswered { return false }
            if let memory, !memory.readable {
                memory.reload()
                if !memory.readable {
                    // Before the phone's first unlock: no first look yet and nothing written; the next look tries again.
                    guard deviceUnlocked() else { return false }
                    // Still unreadable with the phone unlocked (damaged): a change, never a first start.
                    memory.reset()
                    self.last = now
                    pending = remembered(sub: sub, signedOut: signedOut)
                    return true
                }
            }
            self.last = now
            return firstLook(sub: sub, signedOut: signedOut)
        }
        guard last != now else { return false }
        self.last = now
        pending = remembered(sub: sub, signedOut: signedOut)
        return true
    }

    /// Writes the stored mark for the account now signed in, once its change has been acted on.
    mutating func commit() {
        guard let memory, let pending else { return }
        if pending.isEmpty { memory.remove(Self.markKey) } else { memory.set(pending, for: Self.markKey) }
        self.pending = nil
    }

    private mutating func firstLook(sub: String?, signedOut: Bool) -> Bool {
        guard let memory else { return false }
        let firstEver = (memory.get(Self.saltKey) ?? "").isEmpty
        if firstEver { memory.set(Self.newSalt(), for: Self.saltKey) }
        let stored = memory.get(Self.markKey)
        if signedOut {
            guard stored != nil else { return false }
            pending = ""
            return true
        }
        // A session that names no account: nothing to compare.
        guard let sub, let salt = memory.get(Self.saltKey) else { return false }
        let mine = Self.mark(salt: salt, sub: sub)
        guard mine != stored else { return false }
        pending = mine
        if !firstEver { return true }
        commit() // The first start ever: recorded, nothing cleared.
        return false
    }

    /// The mark to keep for who is signed in now: "" when signed out, nil when it can't be told (leave it).
    private func remembered(sub: String?, signedOut: Bool) -> String? {
        guard let memory else { return nil }
        if signedOut { return "" }
        var salt = memory.get(Self.saltKey) ?? ""
        if salt.isEmpty {
            salt = Self.newSalt()
            memory.set(salt, for: Self.saltKey)
        }
        return sub.map { Self.mark(salt: salt, sub: $0) }
    }

    /// The salted SHA-256 of an account's `sub`, as kept between runs.
    static func mark(salt: String, sub: String) -> String {
        SHA256.hash(data: Data((salt + "\n" + "account:" + sub).utf8)).map { String(format: "%02x", $0) }.joined()
    }

    private static func newSalt() -> String {
        var bytes = [UInt8](repeating: 0, count: 16)
        if SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) != errSecSuccess {
            var generator = SystemRandomNumberGenerator()
            bytes = bytes.map { _ in UInt8.random(in: 0...255, using: &generator) }
        }
        return bytes.map { String(format: "%02x", $0) }.joined()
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
    /// page script could write (not HttpOnly), or one for another host or path, is ignored. Of those, the session and
    /// renewal values of the sign-in the site uses now (choose).
    static func pick(_ cookies: [HTTPCookie], host: String?) -> (session: String?, renew: String?) {
        guard let host = host?.lowercased() else { return (nil, nil) }
        let ours = cookies.filter { cookie in
            var domain = cookie.domain.lowercased()
            if domain.hasPrefix(".") { domain.removeFirst() }
            return cookie.isHTTPOnly && cookie.path == "/" && domain == host
        }
        return choose(ours.map { (name: $0.name, value: $0.value) })
    }

    /// The website's own rule (lib/auth/renewal.ts, signInHere). Each sign-in has its own cookies,
    /// kw_adult_{session,renew,kept}-<36 hex id>. The one in use is the newest id with a session or renewal cookie
    /// that kw_adult_current names (its first 20 characters) and that hasn't signed out since. None: signed out
    /// (kw_adult_current alone never means signed in). Only while no named cookie and no kw_adult_current is here
    /// (today's preview site), the older fixed names count instead: the joined site never clears them, so after its
    /// sign-out a leftover one must not hide it. A repeated name: the last one counts, as on the site. Values are used
    /// as they are, never URL-decoded, which is right for hex ids, marks, JWTs and renewal tokens.
    /// Mirrors SignInWatch.choose in SignInWatch.java.
    static func choose(_ cookies: [(name: String, value: String)]) -> (session: String?, renew: String?) {
        var found: [String: [String: String]] = [:]
        for cookie in cookies where !cookie.value.isEmpty {
            guard let (part, id) = named(cookie.name) else { continue }
            found[id, default: [:]][part] = cookie.value
        }
        let inUse = cookies.last { $0.name == current }?.value
        if found.isEmpty && inUse == nil {
            return (cookies.last { $0.name == session }?.value, cookies.last { $0.name == renew }?.value)
        }
        for id in found.keys.sorted(by: >) {
            let signIn = found[id] ?? [:]
            guard signIn["session"] != nil || signIn["renew"] != nil, inUse == currentMark(id),
                  !signedOutSince(renew: signIn["renew"], kept: signIn["kept"]) else { continue }
            return (signIn["session"], signIn["renew"])
        }
        return (nil, nil)
    }

    /// kw_adult_(session|renew|kept)-([a-f0-9]{36}): its part and id, or nil.
    static func named(_ name: String) -> (part: String, id: String)? {
        for part in ["session", "renew", "kept"] {
            let prefix = "kw_adult_\(part)-"
            guard name.hasPrefix(prefix) else { continue }
            let id = String(name.dropFirst(prefix.count))
            guard id.utf8.count == 36, isLowerHex(id) else { return nil }
            return (part, id)
        }
        return nil
    }

    /// Only 0-9 and a-f, byte by byte.
    private static func isLowerHex(_ text: String) -> Bool {
        text.utf8.allSatisfy { (0x30...0x39).contains($0) || (0x61...0x66).contains($0) }
    }

    /// What kw_adult_current holds for a sign-in: its id without whose it is.
    static func currentMark(_ id: String) -> String { String(id.prefix(20)) }

    /// A renewal cookie here without the mark it came with (32 hex, then "."): this browser signed out since.
    static func signedOutSince(renew: String?, kept: String?) -> Bool {
        guard let renew else { return false }
        let bytes = Array(renew.utf8)
        guard bytes.count > 32, bytes[32] == UInt8(ascii: "."),
              let mark = String(bytes: bytes[0..<32], encoding: .utf8), isLowerHex(mark) else { return true }
        return mark != (kept ?? "")
    }
}

/// Where SignInWatch keeps its mark between runs.
protocol SignInMemory: AnyObject {
    func get(_ key: String) -> String?
    func set(_ value: String, for key: String)
    func remove(_ key: String)
    /// False when the stored items are there but can't be read (before the phone's first unlock, or damaged).
    var readable: Bool { get }
    /// Reads them again.
    func reload()
    /// Starts again with nothing stored, after a damaged file, so it can be written.
    func reset()
}

extension SignInMemory {
    var readable: Bool { true }
    func reload() {}
    func reset() {}
}

/// Brief D item 1: the mark's own small file, Library/Application Support/KeepWise/sign-in-mark.json, excluded from
/// iCloud and computer backups (app preferences can't be). Holds only signInMark and signInSalt.
final class SignInMarkFile: SignInMemory {
    private let url: URL
    private var values: [String: String] = [:]
    /// False when the file is there but can't be read or decoded. Never written over meanwhile.
    private(set) var readable = true

    init(url: URL) {
        self.url = url
        reload()
    }

    /// No file: nothing stored yet. A file that can't be read (file protection before the phone's first unlock, or
    /// damaged) is not the same: it is left as it is.
    func reload() {
        guard FileManager.default.fileExists(atPath: url.path) else {
            values = [:]
            readable = true
            return
        }
        if let data = try? Data(contentsOf: url), let decoded = try? JSONDecoder().decode([String: String].self, from: data) {
            values = decoded
            readable = true
        } else {
            values = [:]
            readable = false
        }
    }

    func reset() {
        values = [:]
        readable = true
    }

    static func standard() -> SignInMarkFile? {
        guard let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first else { return nil }
        return SignInMarkFile(url: support.appendingPathComponent("KeepWise", isDirectory: true).appendingPathComponent("sign-in-mark.json"))
    }

    func get(_ key: String) -> String? { values[key] }
    func set(_ value: String, for key: String) { values[key] = value; save() }
    func remove(_ key: String) { values.removeValue(forKey: key); save() }

    private func save() {
        guard readable else { return }
        let folder = url.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        guard let data = try? JSONEncoder().encode(values) else { return }
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        var excluded = URLResourceValues()
        excluded.isExcludedFromBackup = true
        var marked = url
        try? marked.setResourceValues(excluded)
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
    /// Roll-122 store Q02 J01-2: a KeepWise page answered with a server error (500 to 599).
    var unavailable: ((WKWebView) -> Void)?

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
        if let status = (navigationResponse.response as? HTTPURLResponse)?.statusCode, (500...599).contains(status),
           SiteUnreachable.isPagePath(url.path), let unavailable {
            decisionHandler(.cancel)
            unavailable(webView)
            return
        }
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
        let started = returnTurn
        store.getAllCookies { [weak self] cookies in
            let (session, renew) = SignInWatch.pick(cookies, host: site)
            DispatchQueue.main.async {
                if let self, self.signIn.changed(session: session, renew: renew) {
                    self.accountChanged()
                    self.signIn.commit()
                }
                // Roll-106 Q08 J01-2: any read started since the last return settles who is signed in.
                if let self, started == self.returnTurn { self.accountUnchecked = false; self.accountKnownTurn = started }
                then?()
            }
        }
    }

    /// The sign-in cookies may have changed (any cookie change in the store is a reason to look).
    func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
        readSignIn(cookieStore)
    }
}
