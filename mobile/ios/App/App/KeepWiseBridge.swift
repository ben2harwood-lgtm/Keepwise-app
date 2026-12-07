import UIKit
import WebKit
import Capacitor

/// The app's web view controller. Adds swipe-back between pages, and opens text shared from other apps
/// in the scam checker.
final class KeepWiseBridgeViewController: CAPBridgeViewController {
    static weak var current: KeepWiseBridgeViewController?

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(StoreRulesPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        KeepWiseBridgeViewController.current = self
        webView?.allowsBackForwardNavigationGestures = true
        let hide = WKUserScript(source: StoreRules.hideScript, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
        webView?.configuration.userContentController.addUserScript(hide)
        openPendingShare()
    }

    /// Text waiting from the "Check with KeepWise" share extension, if any. Read once, then removed.
    func openPendingShare() {
        guard let text = SharedInbox.take(),
              let site = Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String,
              let url = ShareLink.checkURL(site: site, text: text) else { return }
        webView?.load(URLRequest(url: url))
    }
}

/// Builds the scam checker link for shared text. Mirrors www/logic.js checkUrl().
enum ShareLink {
    static let maxShare = 4000

    static func checkURL(site: String, text: String) -> URL? {
        var clean = text.replacingOccurrences(of: "\u{0}", with: "").trimmingCharacters(in: .whitespacesAndNewlines)
        if clean.isEmpty { return nil }
        if clean.utf16.count > maxShare {
            var units = Array(clean.utf16.prefix(maxShare))
            if let last = units.last, UTF16.isLeadSurrogate(last) { units.removeLast() }
            clean = String(decoding: units, as: UTF16.self)
        }
        // Same characters left alone as JavaScript's encodeURIComponent.
        var allowed = CharacterSet.alphanumerics.intersection(CharacterSet(charactersIn: Unicode.Scalar(0)...Unicode.Scalar(127)))
        allowed.insert(charactersIn: "-_.!~*'()")
        guard let encoded = clean.addingPercentEncoding(withAllowedCharacters: allowed) else { return nil }
        return URL(string: site + "/library/check#share=" + encoded)
    }
}

/// No buying inside the app (App Store rule 3.1.1; Apple doesn't yet allow UK apps to link to web payment).
/// Members buy on the website. Mirrors StoreRules.java and the tests in tests/store-rules.test.mjs.
enum StoreRules {
    static let blockedPaths = ["/checkout", "/pricing", "/api/billing"]
    /// The website marks every price and buy button with data-kw-buy; the app hides them.
    static let hideScript = "(function(){var s=document.createElement('style');s.textContent='[data-kw-buy]{display:none!important}';document.documentElement.appendChild(s);document.documentElement.classList.add('kw-store-app');})();"

    static func isBlocked(_ url: URL?) -> Bool {
        guard let url, let host = url.host, host.hasSuffix("keepwise.uk") || host.hasSuffix("workers.dev") else { return false }
        let path = url.path.lowercased()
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
