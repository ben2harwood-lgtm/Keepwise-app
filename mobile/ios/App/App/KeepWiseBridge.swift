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
    /// A screenshot waiting for the checker page to finish loading, in memory only.
    private var pendingImageScript: String?
    private var loadingObserver: NSKeyValueObservation?
    private var site: String? { Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String }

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
            guard let self, !webView.isLoading, let script = self.pendingImageScript else { return }
            self.pendingImageScript = nil
            guard let site = self.site, CheckerPage.matches(webView.url, site: site, needFragment: true) else { return }
            webView.evaluateJavaScript(script, completionHandler: nil)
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
        guard ready, let webView, let site else { return }
        if let jpeg = SharedImageInbox.take() {
            cancelWaitingHandOver(webView)
            guard online else { loadHomeNote(webView, "offline-share"); return }
            guard let script = CheckerPage.handOverScript(jpeg, site: site),
                  let url = URL(string: site + "/library/check#share-image") else {
                loadHomeNote(webView, "share-failed")
                return
            }
            // Already on the checker: changing only the #fragment wouldn't reload the page, so hand it over directly.
            if !webView.isLoading, CheckerPage.matches(webView.url, site: site, needFragment: false) {
                webView.evaluateJavaScript(script, completionHandler: nil)
            } else {
                pendingImageScript = script
                webView.load(URLRequest(url: url))
            }
            return
        }
        guard let text = SharedInbox.take() else { return }
        cancelWaitingHandOver(webView)
        guard let url = ShareLink.checkURL(site: site, text: text) else { return }
        if online {
            webView.load(URLRequest(url: url))
        } else {
            loadHomeNote(webView, "offline-share")
        }
    }

    /// A new share replaces any picture still waiting, in the app or already in the page.
    private func cancelWaitingHandOver(_ webView: WKWebView) {
        pendingImageScript = nil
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

/// The scam checker on the app's own site, and the script that hands it a shared picture (www/share-handover.js).
/// Mirrors ShareImage.java (unit-tested there).
enum CheckerPage {
    static let path = "/library/check"
    /// Stops a hand-over still waiting in the page (www/share-handover.js). Same as ShareImage.CANCEL_SCRIPT.
    static let cancelScript = "if(window.__kwShareImageTimer){clearTimeout(window.__kwShareImageTimer);window.__kwShareImageTimer=0;}"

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

    static func handOverScript(_ jpeg: Data, site: String) -> String? {
        guard !jpeg.isEmpty, jpeg.count <= SharedImageInbox.maxBytes, let origin = origin(site),
              let file = Bundle.main.url(forResource: "share-handover", withExtension: "js", subdirectory: "public"),
              let template = try? String(contentsOf: file, encoding: .utf8),
              template.contains("__KW_ORIGIN__"), template.contains("__KW_JPEG__") else { return nil }
        // Base64 is only [A-Za-z0-9+/=] and the origin only [a-z0-9.:/-], so neither can break out of the quotes.
        return template.replacingOccurrences(of: "__KW_ORIGIN__", with: origin)
            .replacingOccurrences(of: "__KW_JPEG__", with: jpeg.base64EncodedString())
    }
}

/// Builds the scam checker link for shared text. Mirrors www/logic.js checkUrl().
enum ShareLink {
    static func checkURL(site: String, text: String) -> URL? {
        guard let clean = SharedInbox.clean(text) else { return nil }
        // Same characters left alone as JavaScript's encodeURIComponent.
        var allowed = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789")
        allowed.insert(charactersIn: "-_.!~*'()")
        guard let encoded = clean.addingPercentEncoding(withAllowedCharacters: allowed) else { return nil }
        return URL(string: site + "/library/check#share=" + encoded)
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
