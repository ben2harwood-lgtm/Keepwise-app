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

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(StoreRulesPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        KeepWiseBridgeViewController.current = self
        SharedInbox.dropIfStale()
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
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        ready = webView != nil
        openPendingShare()
    }

    /// Text waiting from the "Check with KeepWise" share extension, if any. Read once, then removed.
    /// Waits until the web view exists, so a share is never read and then lost.
    func openPendingShare() {
        guard ready, let webView else { return }
        guard let text = SharedInbox.take(),
              let site = Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String,
              let url = ShareLink.checkURL(site: site, text: text) else { return }
        if online {
            webView.load(URLRequest(url: url))
        } else if let home = bridge?.config.appStartServerURL {
            // Offline: show the home screen's offline note instead of an error page holding the text.
            var parts = URLComponents(url: home.appendingPathComponent("index.html"), resolvingAgainstBaseURL: false)
            parts?.fragment = "offline-share"
            if let target = parts?.url { webView.load(URLRequest(url: target)) }
        }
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
