import UIKit
import WebKit
import Network
import Capacitor

/// The app's web view controller. Adds swipe-back between pages, keeps buying out of the app,
/// and opens text shared from other apps in the scam checker.
final class KeepWiseBridgeViewController: CAPBridgeViewController {
    static weak var current: KeepWiseBridgeViewController?
    private let pathMonitor = NWPathMonitor()
    private var online = true
    private var ready = false
    /// A screenshot waiting for the checker page to finish loading, in memory only (ShareDelivery, unit-tested).
    private var delivery = ShareDelivery()
    /// The newest share request the app has already acted on (ShareRequest).
    private var lastShareRequest = Date.distantPast
    private var loadingObserver: NSKeyValueObservation?
    private var site: String? { Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String }
    /// Written by scripts/configure.mjs: true only once /library/check is live on the release site.
    private var checkerLive: Bool { (Bundle.main.object(forInfoDictionaryKey: "KWCheckerLive") as? Bool) ?? false }

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(StoreRulesPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        KeepWiseBridgeViewController.current = self
        SharedInbox.dropIfStale()
        SharedImageInbox.dropIfStale()
        pathMonitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async { self?.online = path.status == .satisfied }
        }
        pathMonitor.start(queue: DispatchQueue.global(qos: .utility))
        online = pathMonitor.currentPath.status != .unsatisfied
        webView?.allowsBackForwardNavigationGestures = true
        // No prices or buy buttons inside the app: www/store-guard.js, before the page draws.
        if let guardURL = Bundle.main.url(forResource: "store-guard", withExtension: "js", subdirectory: "public"),
           let source = try? String(contentsOf: guardURL, encoding: .utf8) {
            let script = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            webView?.configuration.userContentController.addUserScript(script)
        }
        // Hand a shared screenshot over once the checker page has loaded. Whatever finished loading, the waiting
        // picture is used once or dropped: only the checker on our own site, opened with #share-image, gets it.
        loadingObserver = webView?.observe(\.isLoading, options: [.new]) { [weak self] webView, _ in
            guard let self, !webView.isLoading, let site = self.site else { return }
            switch self.delivery.pageFinished(url: webView.url, site: site, newestRequest: ShareRequest.current()?.id, now: Date()) {
            case .deliver(let script): webView.evaluateJavaScript(script, completionHandler: nil)
            // Too late: say the picture wasn't checked rather than dropping it silently.
            case .failed: self.loadHomeNote(webView, "share-failed")
            case .dropped, .nothing: break
            }
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        ready = webView != nil
        openPendingShare()
    }

    /// A picture or text waiting from the "Check with KeepWise" share extension, if any. Read once, then removed.
    /// Waits until the web view exists, so a share is never read and then lost. Called on every return to the
    /// app, so it only changes anything when a new share is actually waiting.
    func openPendingShare() {
        SharedInbox.dropIfStale()
        SharedImageInbox.dropIfStale()
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        guard ready, let webView, let site else { return }
        if delivery.resumed(now: Date()) == .failed { loadHomeNote(webView, "share-failed") }
        // A newer share request started (even one that failed): nothing older may be delivered.
        if let started = ShareRequest.startedAt(), started > lastShareRequest {
            lastShareRequest = started
            cancelWaitingHandOver(webView)
        }
        switch SharedImageInbox.take() {
        case .unusable?:
            cancelWaitingHandOver(webView)
            loadHomeNote(webView, "share-failed")
            return
        case .fresh(let jpeg, let request)?:
            cancelWaitingHandOver(webView)
            // Until the checker is live on the release site, say so instead of opening a page that isn't there.
            guard checkerLive else { loadHomeNote(webView, "checker-soon"); return }
            // Only the newest request's picture; the clock runs from when that request started, before the
            // extension read anything.
            guard let newest = ShareRequest.current(), newest.id == request else { return }
            guard online else { loadHomeNote(webView, "offline-share"); return }
            let expires = ShareDelivery.deadline(requestStarted: newest.at, now: Date())
            guard Date() < expires,
                  let script = CheckerPage.handOverScript(jpeg, site: site, deadline: expires),
                  let url = URL(string: site + "/library/check#share-image") else {
                loadHomeNote(webView, "share-failed")
                return
            }
            // Already on the checker: changing only the #fragment wouldn't reload the page, so hand it over directly.
            if !webView.isLoading, CheckerPage.matches(webView.url, site: site, needFragment: false) {
                webView.evaluateJavaScript(script, completionHandler: nil)
            } else {
                delivery.wait(script: script, expires: expires, request: request)
                webView.load(URLRequest(url: url))
            }
            return
        case nil:
            break
        }
        guard let shared = SharedInbox.take() else { return }
        cancelWaitingHandOver(webView)
        guard ShareRequest.current()?.id == shared.request else { return }
        guard checkerLive else { loadHomeNote(webView, "checker-soon"); return }
        guard let url = ShareLink.checkURL(site: site, text: shared.text, cut: shared.cut) else { return }
        if online {
            webView.load(URLRequest(url: url))
        } else {
            loadHomeNote(webView, "offline-share")
        }
    }

    /// A new share replaces any picture still waiting, in the app or already in the page.
    private func cancelWaitingHandOver(_ webView: WKWebView) {
        delivery.cancel()
        webView.evaluateJavaScript(CheckerPage.cancelScript, completionHandler: nil)
    }

    /// The bundled home screen with one of its notes showing (#offline-share, #share-failed), instead of an error
    /// page holding what was shared.
    private func loadHomeNote(_ webView: WKWebView, _ note: String) {
        guard let home = bridge?.config.appStartServerURL else { return }
        var parts = URLComponents(url: home.appendingPathComponent("index.html"), resolvingAgainstBaseURL: false)
        parts?.fragment = note
        if let target = parts?.url { webView.load(URLRequest(url: target)) }
    }
}

/// A shared picture waiting for the checker page to load, in memory only. Pure logic, unit-tested (AppTests): the
/// picture is used once or dropped, only on the checker page opened for it, only while its share request is still
/// the newest, and never after its deadline.
struct ShareDelivery {
    enum Outcome: Equatable {
        case deliver(String)
        case failed
        case dropped
        case nothing
    }

    private(set) var script: String?
    private(set) var expires = Date.distantPast
    private(set) var request: String?

    var isWaiting: Bool { script != nil }

    /// 30 seconds from now, and never more than 2 minutes after the share request started (before the extension
    /// read anything).
    static func deadline(requestStarted: Date, now: Date) -> Date {
        min(now.addingTimeInterval(CheckerPage.deliveryWindow), requestStarted.addingTimeInterval(SharedImageInbox.maxAge))
    }

    mutating func wait(script: String, expires: Date, request: String) {
        self.script = script
        self.expires = expires
        self.request = request
    }

    mutating func cancel() {
        script = nil
        expires = .distantPast
        request = nil
    }

    /// A page finished loading. Whatever it was, nothing is left waiting afterwards.
    mutating func pageFinished(url: URL?, site: String, newestRequest: String?, now: Date) -> Outcome {
        guard let waiting = script else { return .nothing }
        let deadline = expires
        let owner = request
        cancel()
        if now > deadline { return .failed }
        // A newer share request started since (even one that failed): this picture is never delivered.
        guard let owner, owner == newestRequest else { return .dropped }
        guard CheckerPage.matches(url, site: site, needFragment: true) else { return .dropped }
        return .deliver(waiting)
    }

    /// Back in the foreground: a picture past its deadline is dropped and reported, never delivered late.
    mutating func resumed(now: Date) -> Outcome {
        guard script != nil, now > expires else { return .nothing }
        cancel()
        return .failed
    }
}

/// The scam checker on the app's own site, and the script that hands it a shared picture (www/share-handover.js).
/// Mirrors ShareImage.java (unit-tested there).
enum CheckerPage {
    static let path = "/library/check"
    /// A shared picture must reach the checker within this time of being taken from the extension, or it is dropped.
    static let deliveryWindow: TimeInterval = 30
    /// Stops a hand-over still waiting in the page (www/share-handover.js). Same as ShareImage.CANCEL_SCRIPT.
    static let cancelScript = "if(window.__kwShareImageTimer){clearTimeout(window.__kwShareImageTimer);window.__kwShareImageTimer=0;}"
        + "if(window.__kwShareImageCancel){window.__kwShareImageCancel();window.__kwShareImageCancel=null;}"

    /// "https://host" for the site the app was built for, or nil if it isn't a plain https origin.
    static func origin(_ site: String) -> String? {
        guard let url = URL(string: site), url.scheme?.lowercased() == "https", url.port == nil,
              let host = url.host?.lowercased(), !host.isEmpty,
              host.allSatisfy({ ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "." || $0 == "-" }) else { return nil }
        return "https://" + host
    }

    static func matches(_ url: URL?, site: String, needFragment: Bool) -> Bool {
        guard let url, let expected = origin(site), url.scheme?.lowercased() == "https", url.port == nil,
              let host = url.host?.lowercased(), "https://" + host == expected,
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.percentEncodedPath == path else { return false }
        return !needFragment || parts.percentEncodedFragment == "share-image"
    }

    static func handOverScript(_ jpeg: Data, site: String, deadline: Date) -> String? {
        let deadlineMs = Int64((deadline.timeIntervalSince1970 * 1000).rounded())
        guard !jpeg.isEmpty, jpeg.count <= SharedImageInbox.maxBytes, deadlineMs > 0, let origin = origin(site),
              let file = Bundle.main.url(forResource: "share-handover", withExtension: "js", subdirectory: "public"),
              let template = try? String(contentsOf: file, encoding: .utf8),
              template.contains("__KW_ORIGIN__"), template.contains("__KW_JPEG__"), template.contains("__KW_DEADLINE__"),
              template.contains("__KW_ID__") else { return nil }
        // A one-use id for this share (the checker offers each id once); a UUID is [A-F0-9-] only.
        let shareId = UUID().uuidString
        // Base64 is only [A-Za-z0-9+/=], the origin only [a-z0-9.:/-] and the deadline only digits, so none can break
        // out of its place in the script.
        return template.replacingOccurrences(of: "__KW_ORIGIN__", with: origin)
            .replacingOccurrences(of: "__KW_DEADLINE__", with: String(deadlineMs))
            .replacingOccurrences(of: "__KW_ID__", with: shareId)
            .replacingOccurrences(of: "__KW_JPEG__", with: jpeg.base64EncodedString())
    }
}

/// Builds the scam checker link for shared text. Mirrors www/logic.js checkUrl().
enum ShareLink {
    /// A share longer than 4,000 units is cut (in the extension, before it is saved), and the link says so
    /// ("&cut=1", agreed with Team 5) so the checker never reads a cut message as "nothing matched".
    static func checkURL(site: String, text: String, cut: Bool = false) -> URL? {
        let cut = cut || SharedInbox.isCut(text)
        guard let clean = SharedInbox.clean(text) else { return nil }
        // Same characters left alone as JavaScript's encodeURIComponent.
        var allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")
        allowed.insert(charactersIn: "-_.!~*'()")
        guard let encoded = clean.addingPercentEncoding(withAllowedCharacters: allowed) else { return nil }
        return URL(string: site + "/library/check#share=" + encoded + (cut ? "&cut=1" : ""))
    }
}

/// No buying inside the app (App Store rule 3.1.1; Apple doesn't yet allow UK apps to link to web payment).
/// Fails closed: Stripe anywhere, and the buying paths on KeepWise however they're written.
/// Mirrors StoreRules.java (unit-tested there) and tests/store-rules.test.mjs.
enum StoreRules {
    static let blockedPaths = ["/checkout", "/pricing", "/api/billing"]
    static let keepwiseHosts: Set<String> = ["keepwise.uk", "www.keepwise.uk", "keepwise-preview.ben2harwood.workers.dev"]

    static func isBlocked(_ url: URL?) -> Bool {
        guard let url else { return false }
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return true }
        var host = (parts.host ?? "").lowercased()
        if host.hasSuffix(".") { host.removeLast() }
        if host == "stripe.com" || host.hasSuffix(".stripe.com") { return true }
        guard keepwiseHosts.contains(host) else { return false }
        return isBlockedPath(parts.percentEncodedPath)
    }

    static func isBlockedPath(_ rawPath: String) -> Bool {
        guard let decoded = rawPath.removingPercentEncoding else { return true }
        var segments: [String] = []
        for segment in decoded.lowercased().replacingOccurrences(of: "\\", with: "/").split(separator: "/") {
            if segment == "." { continue }
            if segment == ".." { _ = segments.popLast(); continue }
            segments.append(String(segment))
        }
        let path = "/" + segments.joined(separator: "/")
        return blockedPaths.contains { path == $0 || path.hasPrefix($0 + "/") }
    }
}

@objc(StoreRulesPlugin)
final class StoreRulesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "StoreRulesPlugin"
    let jsName = "StoreRules"
    let pluginMethods: [CAPPluginMethod] = []

    override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        StoreRules.isBlocked(navigationAction.request.url) ? true : nil
    }
}
