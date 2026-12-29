import UIKit
import UIKit.UIGestureRecognizerSubclass
import LocalAuthentication
import WebKit
import Network
import Capacitor
import WidgetKit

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
    private var lastShareRequest: String?
    /// Q02 J01-8: a share taken from the extension, in memory only, while the family is asked whether to show it.
    private var heldShare: (payload: ShareDelivery.Payload, request: String)?
    private weak var shareQuestion: UIAlertController?
    /// The ready poll, and (Q02 J01-11) the waiting share's own expiry, which ends it at its deadline even if no page
    /// callback, poll answer or return ever comes. Starting the poll never touches the expiry (ShareTimers).
    private var shareTimers = ShareTimers()
    /// Q03 J01-7 (second reading): a hand-over the page still has, watched until it is delivered or gives up
    /// (HandOverWatch). A main-frame load meanwhile means it can never arrive: the "couldn't check" note shows.
    private var handOverWatch = HandOverWatch()
    private var handOverTimer: Timer?
    /// Whether the newest share is text (typed or shared), for the right "couldn't check" note.
    private var shareIsText = false
    /// Q03: a share lost before the checker was ready (ShareDelivery.Outcome.lost), reported once on the next Home.
    /// Not private so AppTests can see an account change forget it.
    var lostShare = LostShare()
    /// A hand-over still under way when the last run ended (LostAfterRestart): its request and whether it was text,
    /// until reported. Not private so AppTests can see an account change, or a newer share, forget it.
    var leftOver: (request: String, text: Bool, at: Double)?
    private let restart = LostAfterRestart(defaults: .standard)
    let rules = StoreRulesPlugin()
    /// A7-1: StoreKit 2 subscriptions (AppleStore.swift). Unused until the website's KEEPWISE_APPLE_IAP flag is on.
    let appleStore = AppleStorePlugin()
    private var urlObserver: NSKeyValueObservation?
    /// N6: sits in front of Capacitor's navigation delegate to see failed or stalled loads of the site.
    private let siteLoads = SiteLoadWatch()
    private var siteWait = 0
    private var loadingObserver: NSKeyValueObservation?
    /// A picture was dropped because the app went into the background; say so when it comes back.
    private var failedWhileAway = false
    /// The share request of the picture dropped while away, for its note (holdAwayNote).
    private var awayRequest: String?
    /// Q02: sees every touch in the window, for the idle re-lock.
    private var touchWatcher: TouchWatcher?
    /// The web view keeps its navigation delegate weakly.
    private let signInResponses = SignInResponseWatch()
    private var site: String? { Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String }
    /// Written by scripts/configure.mjs: true only once /library/check is live on the release site.
    var checkerLive: Bool { (Bundle.main.object(forInfoDictionaryKey: "KWCheckerLive") as? Bool) ?? false }
    /// Q02 J01-8: a waiting share is shown only after the family says so, and that question's words need approval.
    private var sharesOpen: Bool { checkerLive && ShareConfirm.approved }

    /// The share extension's wake-up: only the exact link, and only while the checker is live (KeepWiseLink).
    func allowsWake(_ url: URL) -> Bool { KeepWiseLink.route(url, checkerLive: checkerLive) == .wake }

    override func capacitorDidLoad() {
        // A hand-over the last run didn't finish (it was closed meanwhile): reported once the sign-in has been read.
        leftOver = restart.takeLeftOver(newestRequest: ShareRequest.current()?.id)
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(rules)
        bridge?.registerPluginInstance(WidgetsPlugin())
        // A8 (J08-3): save and print only from the main frame on the KeepWise site.
        if let capacitor = bridge as? CapacitorBridge { FileCallGate.install(on: capacitor, site: site) }
        // A7-1: only builds configured with --apple-iap (KWAppleIAP in Info.plist) have the StoreKit plugin.
        if AppleStorePlugin.enabled { bridge?.registerPluginInstance(appleStore) }
    }

    /// N5: the page a Home Screen widget tap asked for (WidgetData.page), until the web view is ready to open it.
    private static var pendingWidgetPage: String?

    /// N5: a widget tap (keepwise://widget/<name>). True if it was one. Opens its fixed bundled page now, or as soon
    /// as the web view is ready (a tap can launch the app).
    static func openWidget(_ url: URL) -> Bool {
        guard case .widget(let widget)? = KeepWiseLink.route(url, checkerLive: false), let page = WidgetData.page(widget) else {
            return false
        }
        pendingWidgetPage = page
        current?.openPendingWidget()
        return true
    }

    /// Q02 J01-1: the account changed, so a code word or check-in widget tap still waiting for the web view is
    /// dropped. Emergency help is kept: an expiring session counts as a change, and the page holds no account data.
    static func dropWaitingWidget() {
        pendingWidgetPage = WidgetData.keptOnAccountChange(pendingWidgetPage)
    }

    private func openPendingWidget() {
        guard ready, let page = Self.pendingWidgetPage else { return }
        Self.pendingWidgetPage = nil
        rules.openBundledPage(page)
    }

    /// A6: sign-in that stays. The site's sign-in cookie lives in the persistent default store, so it survives the
    /// app closing. Its length is the site's own (at most one hour, never renewed); the app does not extend it.
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        configuration.websiteDataStore = .default()
        return configuration
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        KeepWiseBridgeViewController.current = self
        SharedInbox.dropIfStale()
        // A8: a file left behind by a share sheet open when the app was killed.
        FileSheets.shared.sweep()
        pathMonitor.pathUpdateHandler = { [weak self] path in
            DispatchQueue.main.async { self?.online = path.status == .satisfied }
        }
        pathMonitor.start(queue: DispatchQueue.global(qos: .utility))
        online = pathMonitor.currentPath.status != .unsatisfied
        rules.resume()
        // N6: a main-frame load of the site that fails, or draws nothing within 8 seconds, shows the bundled Home
        // with its offline note instead of a blank page.
        siteLoads.inner = webView?.navigationDelegate
        webView?.navigationDelegate = siteLoads
        siteLoads.started = { [weak self] view in self?.siteLoadStarted(view) }
        // roll-112 Q02 J01-4: a page that starts arriving and then stalls is covered too: after the first bytes the
        // load has a longer bound (loadTimeout) to finish; only a finished load ends the wait.
        siteLoads.committed = { [weak self] view in self?.siteLoadCommitted(view) }
        siteLoads.finished = { [weak self] _ in self?.siteWait += 1 }
        siteLoads.failed = { [weak self] view, error in
            guard let self else { return }
            self.siteWait += 1
            if SiteUnreachable.showsNote(error: error, url: SiteUnreachable.failingURL(error) ?? view.url) {
                self.loadHomeNote(view, SiteUnreachable.note)
            }
        }
        // Q02 J01-1: the site's sign-in cookies are watched natively; the first read is the starting point.
        if let cookies = webView?.configuration.websiteDataStore.httpCookieStore {
            cookies.add(rules)
            rules.readSignIn(cookies)
            // A site page is shown only once the cookies its response set have been read (a sign-in that redirects).
            signInResponses.inner = webView?.navigationDelegate
            webView?.navigationDelegate = signInResponses
            // Roll-122 store Q02 J01-2: a page the site answers with a server error (500 to 599) shows Home's
            // "can't reach KeepWise" note instead, as a failed load does.
            signInResponses.unavailable = { [weak self] view in
                guard let self else { return }
                self.siteWait += 1
                self.loadHomeNote(view, SiteUnreachable.note)
            }
            signInResponses.check = { [weak self] view, url, answer in
                guard let self else { return answer(true) }
                // The site has answered: the saved cookies are loaded, so an empty read now is a real sign-out.
                self.rules.signIn.siteResponded()
                self.rules.readSignIn(cookies) { answer(self.rules.mayShow(url)) }
            }
        }
        // Redirects and in-document history changes can bypass the action delegate.
        urlObserver = webView?.observe(\.url, options: [.new]) { [weak self] view, _ in
            self?.rules.checkVisiblePage(view)
            // J01-12: every address change, in the page (pushState, #fragment) or a new page, moves the generation.
            self?.rules.moved()
        }
        if let file = Bundle.main.url(forResource: "lock-navigation", withExtension: "js", subdirectory: "public"),
           let source = try? String(contentsOf: file, encoding: .utf8) {
            webView?.configuration.userContentController.addUserScript(
                WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        // No prices or buy buttons inside the app: www/store-guard.js, before the page draws.
        if let guardURL = Bundle.main.url(forResource: "store-guard", withExtension: "js", subdirectory: "public"),
           let source = try? String(contentsOf: guardURL, encoding: .utf8) {
            let script = WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
            webView?.configuration.userContentController.addUserScript(script)
        }
        #if DEBUG
        // AppUITests only (Debug builds): the accessibility audit opens Home as it looks offline, with no network change.
        if ProcessInfo.processInfo.arguments.contains("-KWUITestOffline") {
            webView?.configuration.userContentController.addUserScript(WKUserScript(
                source: "Object.defineProperty(Navigator.prototype, 'onLine', { get: function () { return false; } });",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        // Q02: hardware keyboard typing in the page counts for the idle re-lock (KeyActivity).
        KeyActivity.install(on: webView?.configuration.userContentController) { [weak self] in self?.rules.touched() }
        // Register for taps on subsequent pages too, including offline help and member pages.
        if let tapURL = Bundle.main.url(forResource: "reminder-tap", withExtension: "js", subdirectory: "public"),
           let source = try? String(contentsOf: tapURL, encoding: .utf8) {
            let tap = WKUserScript(source: source, injectionTime: .atDocumentEnd, forMainFrameOnly: true)
            webView?.configuration.userContentController.addUserScript(tap)
        }
        // Hand a shared screenshot over once the checker page has loaded. Whatever finished loading, the waiting
        // picture is used once or dropped: only the checker on our own site, opened with #share-image, gets it.
        loadingObserver = webView?.observe(\.isLoading, options: [.new]) { [weak self] webView, _ in
            // J01-12: a main-frame load starting moves the generation, a reload of the same address too.
            if webView.isLoading { self?.rules.moved() }
            // A new page while the old one still had a hand-over to take: it never will.
            if webView.isLoading, let self, self.handOverWatch.navigationStarted() == .note {
                self.stopWatching()
                self.shareFailed(webView)
            }
            guard let self, !webView.isLoading, let site = self.site else { return }
            self.rules.checkVisiblePage(webView, finished: true)
            self.act(on: self.delivery.pageFinished(url: webView.url, site: site, newestRequest: ShareRequest.current()?.id, now: ShareClock.now()), webView)
            // Q03: back on Home (with no note of its own) after leaving the checker before it was ready.
            if let home = self.bridge?.config.appStartServerURL, CheckerPage.isPlainHome(webView.url, start: home) {
                self.reportLostShare(webView)
                self.reportLeftOver(webView)
            }
        }
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        ready = webView != nil
        if touchWatcher == nil, let window = view.window {
            let watcher = TouchWatcher { [weak self] in self?.rules.touched() }
            window.addGestureRecognizer(watcher)
            touchWatcher = watcher
        }
        openPendingShare()
        openPendingWidget()
    }

    /// A picture or text waiting from the "Check with KeepWise" share extension, if any. Read once, then removed.
    /// Waits until the web view exists, so a share is never read and then lost. Called on every return to the
    /// app, so it only changes anything when a new share is actually waiting. Q02 J01-8: nothing is shown until the
    /// family answers "Check it" (askBeforeShowing); the share stays in memory meanwhile.
    func openPendingShare() {
        SharedInbox.dropIfStale()
        // Back from the background: a picture that missed its deadline is dropped, never delivered late.
        guard ready, let webView, site != nil else { return }
        if delivery.resumed(now: ShareClock.now()) == .failed { stopPolling(); shareFailed(webView) }
        if failedWhileAway {
            failedWhileAway = false
            cancelWaitingHandOver(webView)
            holdAwayNote(awayRequest)
            awayRequest = nil
        }
        // A lost share's note waits until the sign-in cookies have been read: if the account changed while away,
        // dropWaitingShare forgets it first, so it never reaches the next account.
        rules.readSignIn(webView.configuration.websiteDataStore.httpCookieStore) { [weak self, weak webView] in
            guard let self, let webView else { return }
            self.reportLostShare(webView)
        }
        // A hand-over the last run didn't finish: the same wait for the sign-in cookies (LostAfterRestart).
        if leftOver != nil {
            rules.readSignIn(webView.configuration.websiteDataStore.httpCookieStore) { [weak self, weak webView] in
                guard let self, let webView else { return }
                self.reportLeftOver(webView)
            }
        }
        // A newer share request started (even one that failed): nothing older may be delivered or asked about.
        let newest = ShareRequest.current()
        if let id = newest?.id, id != lastShareRequest {
            lastShareRequest = id
            cancelWaitingHandOver(webView)
        }
        // The newest request isn't this picture's (or couldn't be recorded at all): it is never delivered.
        if delivery.isWaiting, newest?.id != delivery.request { cancelWaitingHandOver(webView) }
        if let held = heldShare, newest?.id != held.request { cancelWaitingHandOver(webView) }
        // An old picture is reported (.unusable), never removed silently; afterwards only crash leftovers are swept.
        let image = SharedImageInbox.take()
        SharedImageInbox.dropIfStale()
        switch image {
        case .unusable?:
            cancelWaitingHandOver(webView)
            loadHomeNote(webView, "share-failed")
            return
        case .fresh(let jpeg, let request)?:
            cancelWaitingHandOver(webView)
            // Until the checker is live on the release site, say so instead of opening a page that isn't there.
            guard sharesOpen else { loadHomeNote(webView, "checker-soon"); return }
            // Only the newest request's picture.
            guard let newest = ShareRequest.current(), newest.id == request else { return }
            // J01-12: in time by elapsed time since its request started, not only by the file's date.
            guard newest.elapsed <= SharedImageInbox.maxAge else { loadHomeNote(webView, "share-failed"); return }
            askBeforeShowing(.image(jpeg), request: request)
            return
        case nil:
            break
        }
        guard let shared = SharedInbox.take() else { return }
        cancelWaitingHandOver(webView)
        guard ShareRequest.current()?.id == shared.request else { return }
        guard sharesOpen else { loadHomeNote(webView, "checker-soon"); return }
        askBeforeShowing(.text(shared.text, cut: shared.cut), request: shared.request)
    }

    /// Q02 J01-8: on a shared phone, whoever opens KeepWise next mustn't see the last person's message or screenshot
    /// straight away. The share waits in memory until "Check it"; "Not now", leaving the app, an account change or a
    /// newer share drops it.
    private func askBeforeShowing(_ payload: ShareDelivery.Payload, request: String) {
        heldShare = (payload, request)
        shareIsText = payload.isText
        let question = UIAlertController(title: ShareConfirm.title, message: nil, preferredStyle: .alert)
        question.addAction(UIAlertAction(title: ShareConfirm.notNow, style: .cancel) { [weak self] _ in
            self?.heldShare = nil
        })
        question.addAction(UIAlertAction(title: ShareConfirm.check, style: .default) { [weak self] _ in
            self?.showHeldShare()
        })
        var top: UIViewController = self
        while let presented = top.presentedViewController { top = presented }
        shareQuestion = question
        top.present(question, animated: true)
    }

    /// "Check it": the share goes to the checker, if it is still the newest request's and still in time.
    private func showHeldShare(confirmed: Bool = false) {
        guard let held = heldShare, let webView, let site else { return }
        heldShare = nil
        // A share now starts: one the last run didn't finish is never reported over it.
        leftOver = nil
        guard confirmed ? checkerLive : sharesOpen, let newest = ShareRequest.current(), newest.id == held.request else { return }
        guard online else { loadHomeNote(webView, "offline-share"); return }
        // J01-12: the clock runs from when the request started, by elapsed time, before the extension read anything.
        let now = ShareClock.now()
        let expires = ShareDelivery.deadline(requestStarted: now.addingTimeInterval(-newest.elapsed), now: now,
                                             maxAge: held.payload.maxAge)
        guard now < expires, let url = URL(string: site + CheckerPage.path + "#" + held.payload.marker) else {
            shareFailed(webView)
            return
        }
        // The share stays here, in memory, until the checker page says it is ready (ShareDelivery).
        delivery.wait(held.payload, expires: expires, request: held.request)
        startExpiry(expires, webView)
        restart.started(held.request, text: held.payload.isText)
        // Already on the checker: changing only the #fragment wouldn't reload the page, so start asking it now.
        if !webView.isLoading, CheckerPage.matches(webView.url, site: site, needFragment: false) {
            act(on: delivery.checkerAlreadyOpen(newestRequest: ShareRequest.current()?.id, now: ShareClock.now()), webView)
        } else {
            rules.supersedeQueuedLock()
            webView.load(URLRequest(url: url))
        }
    }

    /// Q03 J01-6: words typed into the bundled Home's check box go to the checker the same way as a share: a new share
    /// request (which replaces any older share), held in memory and handed over once by share-text-handover.js, never
    /// in the address. The family typed it themselves, so there is no "Check it" question. False if it can't go.
    func checkTypedText(_ text: String, cut: Bool) -> Bool {
        guard checkerLive, let webView, site != nil, let clean = SharedInbox.clean(text) else { return false }
        cancelWaitingHandOver(webView)
        let request = ShareRequest.begin()
        lastShareRequest = request
        leftOver = nil
        guard ShareRequest.current()?.id == request else { return false }
        shareIsText = true
        heldShare = (.text(clean, cut: cut || SharedInbox.isCut(text)), request)
        showHeldShare(confirmed: true)
        return true
    }

    /// Q02 J01-11: the waiting share ends at its deadline on its own timer, not only on page callbacks or a return.
    private func startExpiry(_ expires: Date, _ webView: WKWebView) {
        let wait = max(0, expires.timeIntervalSince(ShareClock.now())) + 0.05
        shareTimers.startExpiry(Timer.scheduledTimer(withTimeInterval: wait, repeats: false) { [weak self, weak webView] _ in
            guard let self, let webView else { return }
            self.act(on: self.delivery.resumed(now: ShareClock.now()), webView)
        })
    }

    /// Q02 J01-1 and J01-8: the account changed (or someone signed out). Every share goes: one waiting in the
    /// extension's folder, one held for the question (and the question), one waiting for the checker (here or in the
    /// page), and a checker page on screen that may be showing one.
    func dropWaitingShare() {
        SharedInbox.discard()
        SharedImageInbox.discard()
        // A lost share's "couldn't check" note goes too: the next Home is the new account's.
        lostShare = LostShare()
        leftOver = nil
        restart.ended()
        guard let webView else { return }
        cancelWaitingHandOver(webView)
        if let site, CheckerPage.matches(webView.url, site: site, needFragment: false),
           let home = bridge?.config.appStartServerURL {
            rules.supersedeQueuedLock()
            webView.load(URLRequest(url: home.appendingPathComponent("index.html")))
        }
    }

    /// A new share replaces any picture still waiting, in the app or already in the page.
    private func cancelWaitingHandOver(_ webView: WKWebView) {
        delivery.cancel()
        heldShare = nil
        shareQuestion?.dismiss(animated: false)
        shareQuestion = nil
        restart.ended()
        stopPolling()
        stopWatching()
        webView.evaluateJavaScript(CheckerPage.cancelScript, completionHandler: nil)
    }

    private func act(on outcome: ShareDelivery.Outcome, _ webView: WKWebView, request: String? = nil) {
        switch outcome {
        case .poll: startPolling(webView)
        case .deliver(let jpeg, let cutoff): handOver(jpeg, cutoff: cutoff, request: request, webView)
        case .deliverText(let text, let cut, let cutoff): handOver(text: text, cut: cut, cutoff: cutoff, request: request, webView)
        // Too late: say the picture wasn't checked rather than dropping it silently.
        case .failed: stopPolling(); shareFailed(webView)
        case .dropped: stopPolling(); restart.ended()
        // Left the checker before it was ready: said on the next Home or return, not over the page they went to.
        case .lost:
            stopPolling()
            if let id = request ?? ShareRequest.current()?.id { lostShare.lost(id, text: shareIsText) }
            restart.ended()
        case .nothing: break
        }
    }

    /// Asks the checker page four times a second whether it is ready. Every answer goes through ShareDelivery.tick,
    /// which re-checks the request, the page and the deadline before the picture leaves the app.
    /// Q02 J01-11: restarting the poll leaves the share's own expiry running, so a web process that never answers
    /// still ends in the "couldn't check" note at the deadline.
    private func startPolling(_ webView: WKWebView) {
        shareTimers.startPoll(Timer.scheduledTimer(withTimeInterval: 0.25, repeats: true) { [weak self, weak webView] _ in
            guard let self, let webView, let request = self.delivery.request else { return }
            webView.evaluateJavaScript(CheckerPage.readyProbe) { [weak self, weak webView] result, _ in
                guard let self, let webView, let site = self.site, self.delivery.request == request else { return }
                self.act(on: self.delivery.tick(pageReady: (result as? Bool) == true, url: webView.url, site: site,
                                                newestRequest: ShareRequest.current()?.id, now: ShareClock.now()), webView, request: request)
            }
        })
    }

    /// The share is over (delivered, failed, dropped or replaced): both its timers stop.
    private func stopPolling() {
        shareTimers.stopAll()
    }

    /// The page said it was ready a moment ago and every check passed: hand the picture over now. The script's own
    /// deadline is a quarter of a second away, so if the page stopped being ready in between, it gives up (with the
    /// in-page "couldn't check" note) instead of holding the picture.
    private func handOver(_ jpeg: Data, cutoff: Date, request: String?, _ webView: WKWebView) {
        stopPolling()
        let now = ShareClock.now()
        let deadline = ShareDelivery.scriptDeadline(cutoff: cutoff, now: now)
        // J01-12: the page's own give-up time, moved from the elapsed-time clock onto the page's clock.
        guard deadline > now, let site,
              let script = CheckerPage.handOverScript(jpeg, site: site, deadline: Date().addingTimeInterval(deadline.timeIntervalSince(now))) else {
            shareFailed(webView)
            return
        }
        // The extension can replace the request while we encode the picture.
        guard let request, ShareRequest.isCurrent(request) else { return }
        runHandOver(script, request: request, webView)
    }

    /// Q02 J01-8: the same hand-over for shared text (www/share-text-handover.js), never in the address.
    private func handOver(text: String, cut: Bool, cutoff: Date, request: String?, _ webView: WKWebView) {
        stopPolling()
        let now = ShareClock.now()
        let deadline = ShareDelivery.scriptDeadline(cutoff: cutoff, now: now)
        guard deadline > now, let site,
              let script = CheckerPage.textHandOverScript(text, cut: cut, site: site,
                                                          deadline: Date().addingTimeInterval(deadline.timeIntervalSince(now))) else {
            shareFailed(webView)
            return
        }
        guard let request, ShareRequest.isCurrent(request) else { return }
        runHandOver(script, request: request, webView)
    }

    /// Q03 J01-7 (second reading): runs a filled-in hand-over script. The script answers "failed" when the page is not
    /// the checker on the app's own site (an unexpected path); then the share was not checked, so the home screen's
    /// "couldn't check" note shows, as long as this share is still the current one. Otherwise the app keeps asking
    /// the page (CheckerPage.stateProbe) until the share is delivered or the page gives up: a page that stops being
    /// the checker, or a main-frame load meanwhile (the observer above), ends it with the same note.
    private func runHandOver(_ script: String, request: String, _ webView: WKWebView) {
        stopWatching()
        handOverWatch.start(request, until: ShareClock.now().addingTimeInterval(CheckerPage.watchFor))
        webView.evaluateJavaScript(script) { [weak self, weak webView] result, _ in
            guard let self, let webView, ShareRequest.isCurrent(request) else { return }
            guard CheckerPage.handOverFailed(result) else { return self.watchHandOver(request, webView) }
            self.stopWatching()
            self.shareFailed(webView)
        }
    }

    private func watchHandOver(_ request: String, _ webView: WKWebView) {
        guard handOverWatch.request == request else { return }
        handOverTimer?.invalidate()
        handOverTimer = Timer.scheduledTimer(withTimeInterval: CheckerPage.watchEvery, repeats: true) { [weak self, weak webView] _ in
            guard let self, let webView else { return }
            guard self.handOverWatch.request == request, ShareRequest.isCurrent(request) else { return self.stopWatching() }
            webView.evaluateJavaScript(CheckerPage.stateProbe) { [weak self, weak webView] result, _ in
                guard let self, let webView, self.handOverWatch.request == request else { return }
                switch self.handOverWatch.answer(result, now: ShareClock.now()) {
                case .keep: break
                case .stop: self.stopWatching()
                case .note: self.stopWatching(); self.shareFailed(webView)
                }
                if self.handOverWatch.request == nil { self.restart.ended() }
            }
        }
    }

    /// The picture dropped because the app went into the background: its note goes the lost share's way. It shows
    /// after the sign-in cookies are read, never to an account that changed while away (dropWaitingShare forgets it),
    /// and only while its request is still the newest, so a share started since is never replaced by it.
    func holdAwayNote(_ request: String?) {
        if let request { lostShare.lost(request, text: shareIsText) }
    }

    /// Q03: a share lost before the checker was ready is reported once, only while it is still the newest request.
    private func reportLostShare(_ webView: WKWebView) {
        guard let text = lostShare.take(newestRequest: ShareRequest.current()?.id) else { return }
        shareIsText = text
        shareFailed(webView)
    }

    private func stopWatching() {
        handOverWatch.stop()
        handOverTimer?.invalidate()
        handOverTimer = nil
    }

    /// The share wasn't checked: the home screen's "couldn't check" note. Q03: text has its own line
    /// (#share-text-failed, CLM-418-007), only while shares are open; the picture line is unchanged.
    private func shareFailed(_ webView: WKWebView) {
        loadHomeNote(webView, CheckerPage.failureNote(text: shareIsText, sharesOpen: sharesOpen))
        restart.ended()
    }

    /// A hand-over the last run didn't finish, reported once after this run's first look at the sign-in cookies (an
    /// account that changed while closed has dropped it by then). Its note's words await approval: until then, nothing.
    /// Only on the plain Home, never over a page just opened (a widget's, a reminder's, emergency help): otherwise it
    /// waits for the next plain Home, as reportLostShare does. Only while nothing newer is under way: a newer share
    /// request drops it, and one being asked about or handed over keeps it waiting.
    func reportLeftOver(_ webView: WKWebView) {
        guard let left = leftOver else { return }
        let plainHome = (bridge?.config.appStartServerURL).map { CheckerPage.isPlainHome(webView.url, start: $0) } ?? false
        let busy = heldShare != nil || delivery.isWaiting || handOverWatch.request != nil
        switch LeftOverNow.decide(looked: rules.signIn.looked, plainHome: plainHome, request: left.request,
                                  newest: ShareRequest.current()?.id, busy: busy, started: left.at, now: ShareClock.seconds()) {
        case .wait:
            return
        case .drop:
            leftOver = nil
        case .report:
            leftOver = nil
            guard ShareLostNote.approved, sharesOpen else { return }
            shareIsText = left.text
            loadHomeNote(webView, ShareLostNote.note)
        }
    }

    /// The app is going into the background (App.swift). A waiting picture is dropped; the note shows on return.
    func appLeft() {
        rules.leave()
        // J01-8: a share still waiting for "Check it" goes too; it is never asked about again.
        if heldShare != nil, let webView { cancelWaitingHandOver(webView) }
        let request = delivery.request
        guard delivery.leftApp() == .failed else { return }
        stopPolling()
        failedWhileAway = true
        awayRequest = request
    }

    /// N6: a new main-frame load. If it is the site and nothing is drawn (committed) within 8 seconds, show the note.
    private func siteLoadStarted(_ view: WKWebView) {
        siteWait += 1
        guard SiteUnreachable.isSite(view.url) else { return }
        let wait = siteWait
        DispatchQueue.main.asyncAfter(deadline: .now() + SiteUnreachable.firstPaintTimeout) { [weak self, weak view] in
            guard let self, let view, self.siteWait == wait else { return }
            self.siteWait += 1
            view.stopLoading()
            self.loadHomeNote(view, SiteUnreachable.note)
        }
    }

    /// roll-112 Q02 J01-4: the site's page has started arriving. It must finish within loadTimeout, or the note shows.
    private func siteLoadCommitted(_ view: WKWebView) {
        siteWait += 1
        guard SiteUnreachable.isSite(view.url) else { return }
        let wait = siteWait
        DispatchQueue.main.asyncAfter(deadline: .now() + SiteUnreachable.loadTimeout) { [weak self, weak view] in
            guard let self, let view, self.siteWait == wait else { return }
            // Only a page that is certainly blank is replaced: its HTML still arriving, no text drawn and no field,
            // button or editable part on it. The answer must be exactly "blank"; anything else, an error included,
            // leaves the page alone, so nobody loses what they typed (roll-115 Q01 J01-4, roll-122 Q02 J01-2).
            let blank = "(document.readyState === 'loading' && !(document.body && document.body.innerText.trim())"
                + " && !document.querySelector('input, textarea, select, button, [contenteditable]')) ? 'blank' : 'shown'"
            view.evaluateJavaScript(blank) { [weak self, weak view] result, _ in
                guard let self, let view, self.siteWait == wait else { return }
                guard (result as? String) == "blank" else { return }
                self.siteWait += 1
                view.stopLoading()
                self.loadHomeNote(view, SiteUnreachable.note)
            }
        }
    }

    /// The bundled home screen with one of its notes showing (#offline-share, #share-failed), instead of an error
    /// page holding what was shared.
    private func loadHomeNote(_ webView: WKWebView, _ note: String) {
        // Home replaces the page: whatever a hand-over was still waiting for is over (and isn't reported twice).
        stopWatching()
        // A note replaces whatever the share was doing: it ended here, so the next start never says KeepWise closed.
        restart.ended()
        guard let home = bridge?.config.appStartServerURL else { return }
        var parts = URLComponents(url: home.appendingPathComponent("index.html"), resolvingAgainstBaseURL: false)
        parts?.fragment = note
        guard let target = parts?.url else { return }
        rules.homeNoteRequested(note)
        // A lock screen queued on return (App.swift resumes before this) must not overwrite the note.
        rules.supersedeQueuedLock()
        webView.load(URLRequest(url: target))
    }
}

/// What a keepwise:// link may do. The scheme is registered in every build because Home Screen widget taps use it:
/// those open one of three fixed bundled pages (contact, checkin, codeword). The share extension's wake-up works only
/// while the checker is live. Every other keepwise:// link is ignored. Not a keepwise:// link: nil. Unit-tested.
enum KeepWiseLink: Equatable {
    case widget(String)
    case wake
    case ignore

    static func route(_ url: URL, checkerLive: Bool) -> KeepWiseLink? {
        guard url.scheme?.lowercased() == "keepwise" else { return nil }
        if let widget = WidgetData.widget(from: url) { return .widget(widget) }
        switch SharedInbox.isWakeURL(url) {
        case true where checkerLive: return .wake
        default: return .ignore
        }
    }
}

/// N6: when the site can't be reached. Pure logic, unit-tested (AppTests).
enum SiteUnreachable {
    static let note = "site-unreachable"
    static let firstPaintTimeout: TimeInterval = 8
    /// After the first bytes arrive, how long the page may take to finish loading (roll-112 Q02 J01-4).
    static let loadTimeout: TimeInterval = 20

    /// A KeepWise site address (not the app's own bundled pages, nor another site).
    static func isSite(_ url: URL?) -> Bool {
        guard let url, url.scheme == "https", var host = url.host?.lowercased() else { return false }
        if host.hasSuffix(".") { host.removeLast() }
        return StoreRules.keepwiseHosts.contains(host)
    }

    /// A page, not an answer from the site's own /api/ or /auth/ routes (as Android's StoreRules.isPagePath).
    static func isPagePath(_ path: String) -> Bool {
        !(path == "/api" || path.hasPrefix("/api/") || path == "/auth" || path.hasPrefix("/auth/"))
    }

    static func failingURL(_ error: Error) -> URL? {
        (error as NSError).userInfo[NSURLErrorFailingURLErrorKey] as? URL
    }

    /// A failed main-frame load of the site, other than one the app or the page cancelled (the household lock and the
    /// buying rules cancel loads; a new navigation interrupts the old one).
    static func showsNote(error: Error, url: URL?) -> Bool {
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return false }
        // WebKitErrorFrameLoadInterruptedByPolicyChange (102) and a load handled by a plug-in (204).
        if e.domain == "WebKitErrorDomain" && (e.code == 102 || e.code == 204) { return false }
        return isSite(url)
    }
}

/// N6: passes every navigation call on to Capacitor's own delegate, and reports main-frame starts, commits and
/// failures. Anything it doesn't implement goes straight to Capacitor's delegate.
final class SiteLoadWatch: NSObject, WKNavigationDelegate {
    weak var inner: WKNavigationDelegate?
    var started: ((WKWebView) -> Void)?
    var committed: ((WKWebView) -> Void)?
    var finished: ((WKWebView) -> Void)?
    var failed: ((WKWebView, Error) -> Void)?

    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (inner?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        inner?.responds(to: aSelector) == true ? inner : nil
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        inner?.webView?(webView, didStartProvisionalNavigation: navigation)
        started?(webView)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        inner?.webView?(webView, didCommit: navigation)
        committed?(webView)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        inner?.webView?(webView, didFinish: navigation)
        finished?(webView)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        inner?.webView?(webView, didFail: navigation, withError: error)
        failed?(webView, error)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        inner?.webView?(webView, didFailProvisionalNavigation: navigation, withError: error)
        failed?(webView, error)
    }
}

/// Q02: sees every touch in the window (for the idle re-lock) without taking part in it or delaying it.
final class TouchWatcher: UIGestureRecognizer, UIGestureRecognizerDelegate {
    private let onTouch: () -> Void

    init(onTouch: @escaping () -> Void) {
        self.onTouch = onTouch
        super.init(target: nil, action: nil)
        cancelsTouchesInView = false
        delaysTouchesBegan = false
        delaysTouchesEnded = false
        delegate = self
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        onTouch()
        state = .failed
    }

    /// A hardware keyboard press on a native control. Presses typed into the page go to WebKit and never reach a
    /// window gesture recognizer (checked on the simulator), so KeyActivity below counts those.
    override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent) {
        onTouch()
        state = .failed
    }

    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer,
                           shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }
}

/// Q02: typing on an iPhone or iPad hardware keyboard counts as activity for the idle re-lock, like a touch. Keys
/// typed into the page go to WebKit, never to UIKit (TouchWatcher's pressesBegan does not fire while the page has
/// focus, checked on the simulator), so a capturing keydown listener tells the app, at most once every five seconds.
/// The listener and its message handler live only in their own content world: the page and anything it injects
/// cannot see or call the handler, and only events the browser itself made (isTrusted) count. All a message can do
/// is restart the five-minute idle count; it never unlocks anything. Main frame only.
final class KeyActivity: NSObject, WKScriptMessageHandler {
    static let name = "kwKeyActivity"
    static let world = WKContentWorld.world(name: "kwKeyActivity")
    static let script = """
    (function () {
      if (window.__kwKeyActivity) return;
      window.__kwKeyActivity = true;
      var last = 0;
      document.addEventListener("keydown", function (event) {
        if (!event || event.isTrusted !== true) return;
        var now = Date.now();
        if (now - last < 5000) return;
        last = now;
        try { window.webkit.messageHandlers.kwKeyActivity.postMessage(1); } catch (e) {}
      }, true);
    })();
    """
    private let onKey: () -> Void

    init(onKey: @escaping () -> Void) {
        self.onKey = onKey
    }

    static func install(on controller: WKUserContentController?, onKey: @escaping () -> Void) {
        guard let controller else { return }
        controller.removeScriptMessageHandler(forName: name, contentWorld: world)
        controller.add(KeyActivity(onKey: onKey), contentWorld: world, name: name)
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true, in: world))
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == Self.name, message.world == Self.world, message.frameInfo.isMainFrame else { return }
        onKey()
    }
}

/// Dry run 28 Dec: the lock screen's mark follows the device (www/lock.js draws it): Face ID, Touch ID or Optic ID,
/// or a plain lock when there's no biometry, or none set up (the passcode unlocks then). Glyph only. Unit-tested.
enum LockGlyph {
    static func kind(_ type: LABiometryType, usable: Bool) -> String {
        guard usable else { return "lock" }
        switch type {
        case .faceID: return "face"
        case .touchID: return "touch"
        case .opticID: return "optic"
        default: return "lock"
        }
    }
}

/// Dry run 28 Dec: a share handed to the checker, then KeepWise closed (swiped away, or stopped by the system) before
/// the checker had it, was lost without a word. Between runs the app keeps only that a hand-over was under way: its
/// request id, whether it was text, and when (UserDefaults). Never what was shared, and nothing about the account.
/// At the next start it is taken once, and only while no newer share has started and within an hour, by elapsed time
/// from the same boot (ShareClock, J01-12: moving the phone's clock can't revive it). Unit-tested.
struct LostAfterRestart {
    static let key = "kw.shareUnderWay"
    static let maxAge: TimeInterval = 3600
    let defaults: UserDefaults

    func started(_ request: String, text: Bool, boot: String? = ShareClock.boot, at: Double = ShareClock.seconds()) {
        defaults.set("\(request)|\(text ? 1 : 0)|\(boot ?? "-")|\(at)", forKey: Self.key)
    }

    func ended() {
        defaults.removeObject(forKey: Self.key)
    }

    /// Within the hour (monotonic seconds, this boot): checked when taken, and again when finally reported.
    static func fresh(_ started: Double, at: Double) -> Bool {
        let age = at - started
        return age >= 0 && age <= maxAge
    }

    /// What the last run left: its request, whether it was text and when it started, or nil (nothing, damaged, from
    /// another boot, too old, or a newer share started since). Once.
    func takeLeftOver(newestRequest: String?, boot: String? = ShareClock.boot, at: Double = ShareClock.seconds()) -> (request: String, text: Bool, at: Double)? {
        guard let value = defaults.string(forKey: Self.key) else { return nil }
        ended()
        let parts = value.split(separator: "|", omittingEmptySubsequences: false).map(String.init)
        guard parts.count == 4, !parts[0].isEmpty, parts[1] == "0" || parts[1] == "1", let boot, parts[2] == boot,
              let stamped = Double(parts[3]) else { return nil }
        guard Self.fresh(stamped, at: at) else { return nil }
        if let newestRequest, newestRequest != parts[0] { return nil }
        return (parts[0], parts[1] == "1", stamped)
    }
}

/// What to do with a left-over hand-over now (KeepWiseBridgeViewController.reportLeftOver). Unit-tested.
enum LeftOverNow: Equatable {
    case wait, drop, report

    /// Waits until this run's first look at the sign-in cookies and the plain Home (never over a page just opened: a
    /// widget's, a reminder's, emergency help). A newer share request, or the hour running out while it waited, drops
    /// it; a share being asked about or handed over keeps it waiting.
    static func decide(looked: Bool, plainHome: Bool, request: String, newest: String?, busy: Bool, started: Double,
                       now: Double) -> LeftOverNow {
        guard looked, plainHome else { return .wait }
        if let newest, newest != request { return .drop }
        guard LostAfterRestart.fresh(started, at: now) else { return .drop }
        return busy ? .wait : .report
    }
}

/// The note for a share lost because KeepWise was closed (CLM-9322, www/app.js #share-lost). Its words await
/// approval: until then the app shows nothing.
enum ShareLostNote {
    static let approved = false
    static let note = "share-lost"
}

/// Q03: a share that was lost before the checker said it was ready (the person went to another page, or a new load
/// started). Dropped at once; reported once, with the "couldn't check" note, on their next Home or return to the
/// app, and only while its request is still the newest (a newer share replaces it). Unit-tested.
struct LostShare {
    private var request: String?
    private var text = false

    mutating func lost(_ request: String, text: Bool) {
        self.request = request
        self.text = text
    }

    /// Whether it was text, if a lost share is waiting to be reported and is still the newest; once.
    mutating func take(newestRequest: String?) -> Bool? {
        guard let lost = request else { return nil }
        request = nil
        return lost == newestRequest ? text : nil
    }
}

/// Q03 J01-7 (second reading): a hand-over the checker page still has. Ends when the page says it was delivered,
/// gave up (and showed its own note) or was cancelled, or after `until`. A page that stopped being the checker
/// ("failed"), or a main-frame load while it is watched, ends it with the "couldn't check" note. Unit-tested.
struct HandOverWatch {
    enum Step: Equatable { case keep, stop, note }
    private(set) var request: String?
    private var until = Date.distantPast

    mutating func start(_ request: String, until: Date) {
        self.request = request
        self.until = until
    }

    mutating func stop() { request = nil }

    /// The page's answer to CheckerPage.stateProbe.
    mutating func answer(_ result: Any?, now: Date) -> Step {
        guard request != nil else { return .stop }
        switch result as? String {
        case "failed"?:
            request = nil
            return .note
        case "delivered"?, "gave-up"?, "cancelled"?, "reported"?:
            request = nil
            return .stop
        default:
            if now > until { request = nil; return .stop }
            return .keep
        }
    }

    /// A main-frame load started: a hand-over the old page still had can never arrive.
    mutating func navigationStarted() -> Step {
        guard request != nil else { return .stop }
        request = nil
        return .note
    }
}

/// Q02 J01-11: the two timers of a waiting share. The ready poll is restarted on every page answer; the share's own
/// expiry is not touched by that, only by a new expiry or by the share ending. Unit-tested (AppTests).
struct ShareTimers {
    private(set) var readyPoll: Timer?
    private(set) var expiry: Timer?

    mutating func startPoll(_ timer: Timer) {
        stopReadyPoll()
        readyPoll = timer
    }

    mutating func startExpiry(_ timer: Timer) {
        expiry?.invalidate()
        expiry = timer
    }

    mutating func stopReadyPoll() {
        readyPoll?.invalidate()
        readyPoll = nil
    }

    mutating func stopAll() {
        stopReadyPoll()
        expiry?.invalidate()
        expiry = nil
    }
}

/// A shared picture waiting to be handed to the checker, in memory only. Pure logic, unit-tested (AppTests).
/// The picture stays in the app (never in the page) until the checker on our own site, opened with #share-image, says
/// it is ready; at that moment the app checks once more that the picture's share request is still the newest and
/// that the deadline hasn't passed, and only then hands it over. Used once or dropped.
struct ShareDelivery {
    /// Q02 J01-8: a picture, or text, both handed over in memory, never in the address.
    enum Payload: Equatable {
        case image(Data)
        case text(String, cut: Bool)

        /// The checker page's marker: /library/check#share-image or #share-text (no content in it).
        var marker: String {
            switch self {
            case .image: return "share-image"
            case .text: return "share-text"
            }
        }

        var isText: Bool {
            if case .text = self { return true }
            return false
        }

        /// How long after its share request started it may still be handed over.
        var maxAge: TimeInterval {
            switch self {
            case .image: return SharedImageInbox.maxAge
            case .text: return SharedInbox.maxAge
            }
        }
    }

    enum Outcome: Equatable {
        /// Hand this picture over now (it is no longer waiting), and never after this cutoff.
        case deliver(Data, cutoff: Date)
        /// Hand this text over now (it is no longer waiting), and never after this cutoff.
        case deliverText(String, cut: Bool, cutoff: Date)
        /// The checker page is open: ask it whether it is ready, again and again, calling tick() with the answer.
        case poll
        /// It missed its deadline: tell the person it wasn't checked.
        case failed
        /// A newer share took over: drop it quietly.
        case dropped
        /// Q03: the person left the checker (another page, or a new load) before it said it was ready. Dropped now;
        /// they are told it wasn't checked on their next Home or return to the app (LostShare).
        case lost
        case nothing
    }

    /// How long the checker page may take to get ready once it has loaded.
    static let readyWindow: TimeInterval = 10

    private(set) var payload: Payload?
    var jpeg: Data? {
        if case .image(let data)? = payload { return data }
        return nil
    }
    private(set) var expires = Date.distantPast
    private(set) var request: String?
    /// Set once the checker page has loaded: the picture is waiting for the page to say it is ready.
    private(set) var onPageUntil: Date?

    var isWaiting: Bool { payload != nil }

    /// 30 seconds from now, and never more than 2 minutes (a picture) or 10 minutes (text) after the share request
    /// started (before the extension read anything). Both dates are on the elapsed-time clock (ShareClock, J01-12).
    static func deadline(requestStarted: Date, now: Date, maxAge: TimeInterval = SharedImageInbox.maxAge) -> Date {
        min(now.addingTimeInterval(CheckerPage.deliveryWindow), requestStarted.addingTimeInterval(maxAge))
    }

    mutating func wait(jpeg: Data, expires: Date, request: String) {
        wait(.image(jpeg), expires: expires, request: request)
    }

    mutating func wait(_ payload: Payload, expires: Date, request: String) {
        self.payload = payload
        self.expires = expires
        self.request = request
        onPageUntil = nil
    }

    mutating func cancel() {
        payload = nil
        expires = .distantPast
        request = nil
        onPageUntil = nil
    }

    /// A page finished loading (or the app found the checker already open). Anything other than the checker page,
    /// opened for this picture while its request is still the newest and before its deadline, ends the wait.
    mutating func pageFinished(url: URL?, site: String, newestRequest: String?, now: Date) -> Outcome {
        guard let waiting = payload else { return .nothing }
        if onPageUntil != nil {
            // Navigated again after the checker had loaded: the picture never follows.
            cancel()
            return .lost
        }
        if now > expires { cancel(); return .failed }
        guard let owner = request, owner == newestRequest else { cancel(); return .dropped }
        guard CheckerPage.matches(url, site: site, needFragment: true),
              url.flatMap({ URLComponents(url: $0, resolvingAgainstBaseURL: false)?.percentEncodedFragment }) == waiting.marker else {
            cancel()
            return .lost
        }
        onPageUntil = min(expires, now.addingTimeInterval(Self.readyWindow))
        return .poll
    }

    /// The page's answer to "are you ready for the picture?". Delivers only if, right now, the page is ready, it is
    /// still the checker on our site, the picture's request is still the newest (a newer request, even one that
    /// failed, drops it) and the deadline hasn't passed.
    /// The checker was already open when the picture arrived (changing only the #fragment wouldn't reload it).
    mutating func checkerAlreadyOpen(newestRequest: String?, now: Date) -> Outcome {
        guard payload != nil, onPageUntil == nil else { return .nothing }
        if now > expires { cancel(); return .failed }
        guard let owner = request, owner == newestRequest else { cancel(); return .dropped }
        onPageUntil = min(expires, now.addingTimeInterval(Self.readyWindow))
        return .poll
    }

    mutating func tick(pageReady: Bool, url: URL?, site: String, newestRequest: String?, now: Date) -> Outcome {
        guard let waiting = payload, let until = onPageUntil else { return .nothing }
        guard let owner = request, owner == newestRequest else { cancel(); return .dropped }
        guard CheckerPage.matches(url, site: site, needFragment: false) else { cancel(); return .lost }
        if now > until { cancel(); return .failed }
        guard pageReady else { return .poll }
        cancel()
        switch waiting {
        case .image(let jpeg): return .deliver(jpeg, cutoff: until)
        case .text(let text, let cut): return .deliverText(text, cut: cut, cutoff: until)
        }
    }

    /// Backgrounding drops the waiting picture independently of the foreground request checks.
    mutating func leftApp() -> Outcome {
        guard payload != nil else { return .nothing }
        cancel()
        return .failed
    }

    /// The script's own give-up time: a quarter of a second from now, and never past the picture's cutoff.
    static func scriptDeadline(cutoff: Date, now: Date) -> Date {
        min(cutoff, now.addingTimeInterval(0.25))
    }

    /// Back in the foreground: a picture past its deadline is dropped and reported, never delivered late.
    mutating func resumed(now: Date) -> Outcome {
        guard payload != nil, now > (onPageUntil ?? expires) else { return .nothing }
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
    /// Q03 J01-7 (second reading): the hand-over scripts answer "failed" when run on an unexpected page.
    static func handOverFailed(_ result: Any?) -> Bool {
        (result as? String) == "failed"
    }
    /// Q03 J01-7 (second reading): where the page's hand-over is (www/share-handover.js): "failed" once if the page
    /// stopped being the checker while it waited, otherwise its state. Same as ShareImage.STATE_PROBE.
    static let stateProbe = "(function(){var s=window.__kwShareState;if(s==='lost'){window.__kwShareState='reported';return 'failed';}return typeof s==='string'?s:null;})()"
    /// Asked this often, for this long: past the script's last try (its give-up time here is at most a quarter of a
    /// second, tried every 500 ms).
    static let watchEvery: TimeInterval = 0.25
    static let watchFor: TimeInterval = 1.5

    /// Q03: the bundled Home with no #note of its own (index.html or the start page itself).
    static func isPlainHome(_ url: URL?, start: URL) -> Bool {
        guard let url, url.scheme == start.scheme, url.host == start.host, url.port == start.port,
              url.fragment == nil || url.fragment == "" else { return false }
        return url.path == "/index.html" || url.path == "/" || url.path.isEmpty
    }

    /// Q03: Home's note for a share that wasn't checked. Text has its own line, only while shares are open.
    static func failureNote(text: Bool, sharesOpen: Bool) -> String {
        text && sharesOpen ? "share-text-failed" : "share-failed"
    }

    /// Stops a hand-over still waiting in the page (www/share-handover.js). Same as ShareImage.CANCEL_SCRIPT.
    /// True only when the checker on our site has said it is ready for a picture (contract with Team 5).
    static let readyProbe = "window.__kwShareImageReady === true && location.pathname === '/library/check'"
    static let cancelScript = "if(window.__kwShareImageTimer){clearTimeout(window.__kwShareImageTimer);window.__kwShareImageTimer=0;}"
        + "if(window.__kwShareImageCancel){window.__kwShareImageCancel();window.__kwShareImageCancel=null;}"

    /// "https://host" for the site the app was built for, or nil if it isn't a plain https origin.
    static func origin(_ site: String) -> String? {
        guard let url = URL(string: site), url.scheme?.lowercased() == "https", url.port == nil, url.user == nil, url.password == nil,
              let host = url.host?.lowercased(), !host.isEmpty,
              host.allSatisfy({ ("a"..."z").contains($0) || ("0"..."9").contains($0) || $0 == "." || $0 == "-" }) else { return nil }
        return "https://" + host
    }

    static func matches(_ url: URL?, site: String, needFragment: Bool) -> Bool {
        guard let url, let expected = origin(site), url.scheme?.lowercased() == "https", url.port == nil,
              url.user == nil, url.password == nil,
              let host = url.host?.lowercased(), "https://" + host == expected,
              let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.percentEncodedPath == path else { return false }
        return !needFragment || parts.percentEncodedFragment == "share-image" || parts.percentEncodedFragment == "share-text"
    }

    /// Q02 J01-8: the script that hands shared text to the checker (www/share-text-handover.js): in memory, once,
    /// only to the checker on our own site and before the deadline, never in the address. Nil if anything is off.
    static func textHandOverScript(_ text: String, cut: Bool, site: String, deadline: Date) -> String? {
        let deadlineMs = Int64((deadline.timeIntervalSince1970 * 1000).rounded())
        guard let clean = SharedInbox.clean(text), deadlineMs > 0, let origin = origin(site),
              let file = Bundle.main.url(forResource: "share-text-handover", withExtension: "js", subdirectory: "public"),
              let template = try? String(contentsOf: file, encoding: .utf8),
              template.contains("__KW_ORIGIN__"), template.contains("__KW_TEXT__"), template.contains("__KW_DEADLINE__"),
              template.contains("__KW_ID__"), template.contains("__KW_CUT__"),
              // A JSON string is a safe JavaScript string literal (quotes, backslashes and line breaks escaped).
              let encoded = try? JSONSerialization.data(withJSONObject: [clean], options: [.withoutEscapingSlashes]),
              let array = String(data: encoded, encoding: .utf8), array.hasPrefix("["), array.hasSuffix("]") else { return nil }
        let literal = String(array.dropFirst().dropLast())
        // Filled last, so nothing in the shared text can be mistaken for another placeholder.
        return template.replacingOccurrences(of: "__KW_ORIGIN__", with: origin)
            .replacingOccurrences(of: "__KW_DEADLINE__", with: String(deadlineMs))
            .replacingOccurrences(of: "__KW_ID__", with: UUID().uuidString)
            .replacingOccurrences(of: "__KW_CUT__", with: cut || SharedInbox.isCut(text) ? "true" : "false")
            .replacingOccurrences(of: "\"__KW_TEXT__\"", with: literal)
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

/// Q02 J01-8: the words of the step before a waiting share is shown (new wording, pending approval: CLM-418-003 to
/// CLM-418-005). Until approved, a waiting share is never shown: the app says checking opens soon, as with the
/// checker off.
enum ShareConfirm {
    static let approved = false
    static let title = "Check what was shared with KeepWise?"
    static let check = "Check it"
    static let notNow = "Not now"
}

/// No buying inside the app (App Store rule 3.1.1; Apple doesn't yet allow UK apps to link to web payment).
/// Fails closed: Stripe anywhere, and the buying paths on KeepWise however they're written.
/// Mirrors StoreRules.java (unit-tested there) and tests/store-rules.test.mjs.
enum StoreRules {
    static let blockedPaths = ["/checkout", "/pricing", "/gift", "/api/billing"]
    /// The KeepWise hosts, plus the preview site's host in a test build pointed at it (scripts/configure.mjs writes
    /// KWSite from the git-ignored preview-site.local, so the preview name is never committed).
    static let keepwiseHosts: Set<String> = hosts(site: Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String)

    static func hosts(site: String?) -> Set<String> {
        var hosts: Set<String> = ["keepwise.uk", "www.keepwise.uk"]
        if let site, let url = URL(string: site), url.scheme == "https", let host = url.host?.lowercased(), !host.isEmpty {
            hosts.insert(host)
        }
        return hosts
    }

    static func isBlocked(_ url: URL?) -> Bool {
        guard let url else { return false }
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return true }
        let host = normalHost(parts)
        if host == "stripe.com" || host.hasSuffix(".stripe.com") { return true }
        guard keepwiseHosts.contains(host) else { return false }
        return isBlockedPath(parts.percentEncodedPath)
    }

    /// A7 (roll-46 J01-5): the one exception. With KWAppleIAP on, the iPhone app may POST to exactly the two Apple
    /// routes on a KeepWise host, written plainly (no encoding, no query, no trailing slash). Every other method, path
    /// and spelling under /api/billing stays blocked. Mirrors lib/apple-iap/paths.ts and middleware.ts.
    /// This sees navigations only. The purchase screen's fetch() POSTs never reach decidePolicyFor, so this exception
    /// changes almost nothing in practice: it only keeps a navigated POST to those two routes from being stopped. What
    /// actually lets the POSTs through is the server's middleware (isAppleAppRequest).
    static let appleAppPosts: Set<String> = ["/api/billing/apple/start", "/api/billing/apple/transaction"]

    /// The host as both checks compare it: lower case, without a trailing dot ("keepwise.uk." is keepwise.uk).
    static func normalHost(_ parts: URLComponents) -> String {
        var host = (parts.host ?? "").lowercased()
        if host.hasSuffix(".") { host.removeLast() }
        return host
    }

    static func isBlocked(_ url: URL?, method: String?) -> Bool {
        if method?.uppercased() == "POST", AppleStorePlugin.enabled, let url,
           let parts = URLComponents(url: url, resolvingAgainstBaseURL: false), parts.scheme == "https",
           keepwiseHosts.contains(normalHost(parts)), parts.port == nil, parts.query == nil,
           parts.fragment == nil, appleAppPosts.contains(parts.percentEncodedPath) {
            return false
        }
        return isBlocked(url)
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
        // The whole deletion journey stays open (Apple 5.1.1(v)): /account/delete, /auth/delete-account and any
        // child route they use for confirmation, cancel or done. Only buying is refused.
        return blockedPaths.contains { path == $0 || path.hasPrefix($0 + "/") }
    }
}

/// A6: the one course number the bundled home shows ("Continue where you left off"). 0 to 10 only, 0 = none.
/// The website sets it when its Home tab opens the bundled home, and clears it when progress is forgotten.
enum CourseResume {
    static let key = "kw.course"
    static var saved: Int {
        let value = UserDefaults.standard.integer(forKey: key)
        return (0...10).contains(value) ? value : 0
    }
    static func save(_ value: Int) {
        if value >= 1 && value <= 10 { UserDefaults.standard.set(value, forKey: key) }
        else { UserDefaults.standard.removeObject(forKey: key) }
    }
}

@objc(StoreRulesPlugin)
final class StoreRulesPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "StoreRulesPlugin"
    let jsName = "StoreRules"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "openHome", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openCheckIn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lockStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "householdUnlocked", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "changeLock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lockGlyph", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openEmergency", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setPlanSaved", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "planSaved", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "courseResume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "forgetCourse", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkText", returnType: CAPPluginReturnPromise),
        // A8: save, share and print, for the KeepWise site only (FileSave.swift).
        CAPPluginMethod(name: "fileSupport", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "fileTicket", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "saveFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "print", returnType: CAPPluginReturnPromise)
    ]

    @objc func openHome(_ call: CAPPluginCall) {
        // A6: only a session number from 0 to 10 is kept, for the home's resume card. Never a URL.
        if let course = call.getInt("course"), (0...10).contains(course) { CourseResume.save(course) }
        DispatchQueue.main.async { [weak self] in
            guard let self, let bridge = self.bridge, let webView = bridge.webView else {
                call.reject("Web view unavailable")
                return
            }
            call.resolve()
            // Home replaces the page: a queued lock screen must not overwrite Home or keep it hidden.
            self.supersedeQueuedLock()
            webView.load(URLRequest(url: bridge.config.appStartServerURL.appendingPathComponent("index.html")))
        }
    }

    @objc func openCheckIn(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self, let bridge = self.bridge, let webView = bridge.webView else {
                call.reject("Web view unavailable")
                return
            }
            let target = bridge.config.appStartServerURL.appendingPathComponent("check-in.html")
            call.resolve()
            // A reminder tap replaces the page: a queued lock screen must not overwrite check-in or keep it hidden.
            self.supersedeQueuedLock()
            webView.load(URLRequest(url: target))
        }
    }

    /// Help from any website page opens the bundled contacts, which work with no connection.
    /// H10 J01-3, H11 J01-2: the offline emergency page's sections a website link may open (the ids in
    /// mobile/held/emergency.html). Same list as EMERGENCY_SECTIONS in components/StoreTabs.tsx and Android's
    /// EmergencyCalls.EMERGENCY_SECTIONS. Anything else opens the top of the page.
    static let emergencySections: Set<String> = ["no-voice", "child-threatened", "missing", "hurt", "image-shared", "bullying",
        "grooming", "scam", "another-adult", "platform", "distress", "school", "worried", "when-you-call", "support-options"]

    @objc func openEmergency(_ call: CAPPluginCall) {
        let asked = call.getString("section")
        let section = asked.flatMap { Self.emergencySections.contains($0) ? $0 : nil }
        DispatchQueue.main.async { [weak self] in
            guard let self, let bridge = self.bridge, let webView = bridge.webView else {
                call.reject("Web view unavailable")
                return
            }
            call.resolve()
            // Help replaces the page: a queued lock screen must not overwrite emergency help or keep it hidden.
            self.supersedeQueuedLock()
            var target = URLComponents(url: bridge.config.appStartServerURL.appendingPathComponent("emergency.html"), resolvingAgainstBaseURL: false)
            target?.fragment = section
            guard let url = target?.url else { return }
            webView.load(URLRequest(url: url))
        }
    }

    /// N5: a widget's fixed bundled page (WidgetData.page): emergency help, the check-in, or the lock page's code word
    /// card (shown only after the device unlock). Like Help, it replaces the page and drops a queued lock screen.
    func openBundledPage(_ page: String) {
        guard let bridge, let webView = bridge.webView else { return }
        let parts = page.split(separator: "#", maxSplits: 1).map(String.init)
        var target = URLComponents(url: bridge.config.appStartServerURL.appendingPathComponent(parts[0]), resolvingAgainstBaseURL: false)
        target?.fragment = parts.count > 1 ? parts[1] : nil
        guard let url = target?.url else { return }
        // J01-12: a widget tap replaces the page, so the file generation moves at once.
        moved()
        supersedeQueuedLock()
        webView.load(URLRequest(url: url))
    }

    /// A4: whether the website has a saved household plan for offline use. Only a yes or no, never a URL or data.
    @objc func setPlanSaved(_ call: CAPPluginCall) {
        UserDefaults.standard.set(call.getBool("saved") == true, forKey: "kw.planSaved")
        call.resolve()
    }

    @objc func planSaved(_ call: CAPPluginCall) {
        call.resolve(["saved": UserDefaults.standard.bool(forKey: "kw.planSaved")])
    }

    @objc func courseResume(_ call: CAPPluginCall) {
        call.resolve(["course": CourseResume.saved])
    }

    @objc func forgetCourse(_ call: CAPPluginCall) {
        CourseResume.save(0)
        call.resolve()
    }

    private let preference = "kw.lockDisabled"
    private var session = HouseholdLock()
    private var pending: URL?
    private var prompt: LAContext?
    private var covered = false
    private var awaitingLockPage = false
    // Bumped whenever a queued lock-screen load must not run (a newer, unprotected destination took over).
    private var lockLoad = 0
    // The page shown when the last load finished: tells Back from Forward when arriving on a spent lock screen.
    private weak var lastPage: WKBackForwardListItem?
    /// J01-12, J01-13: one ticket per tap for save and print (FileTickets).
    var tickets = FileTickets()
    /// J01-4: covers an open share sheet or print preview (they sit above the hidden web view) while the app is away.
    private var sheetCover: UIView?
    /// Roll-86 Q02 J01-1: which return to the app is being finished. A later return (or leaving again) makes an earlier
    /// cookie answer stale, so it never takes the cover off.
    private(set) var returnTurn = 0
    /// Roll-106 Q08 J01-2: the cookie read timed out on a return, so who is signed in isn't known yet.
    var accountUnchecked = false
    /// The last return in which a cookie read answered (so the account is known for it).
    var accountKnownTurn = -1
    /// Q02 J01-1: who is signed in (a SHA-256 in memory). Between runs only a salted SHA-256 of the account's `sub` is
    /// kept (SignInMarkFile, excluded from backup), so an account that changed while the app was closed is noticed.
    /// A mark file that can't be read before the phone's first unlock is left and looked at again on the next look.
    /// A signed-out first look waits for the site's first answer (cold start: WebKit's cookies may not be loaded yet).
    var signIn = SignInWatch(memory: SignInMarkFile.standard(), deviceUnlocked: { UIApplication.shared.isProtectedDataAvailable },
                             waitsForSite: true)
    /// Q02 J01-1: Back and Forward pages from before the last account change.
    private var lastAccountPages = LastAccountPages<WKBackForwardListItem> { [$0.url, $0.initialURL] }
    /// Q02: checks every 30 seconds, while unlocked, for five minutes in front with no touch.
    private var idleTimer: Timer?
    // PR 418 review: Home opened with the site-unreachable or offline note is a fresh start. WKWebView can't forget
    // history, so on that Home entry swipe-back is off: it would return to the page that failed, then the note again.
    private var homeNoteLoading = false
    private weak var freshHome: WKBackForwardListItem?

    func homeNoteRequested(_ note: String) {
        homeNoteLoading = note == SiteUnreachable.note || note == "offline-share"
    }

    private var available: Bool {
        var error: NSError?
        if LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) { return true }
        // A temporary failure or biometric lockout must not silently turn the lock off.
        return error?.code != LAError.passcodeNotSet.rawValue
    }

    private var enabled: Bool { !UserDefaults.standard.bool(forKey: preference) && available }

    private func bundled(_ url: URL?, _ page: String) -> Bool {
        guard let home = bridge?.config.appStartServerURL, let url,
              url.scheme == home.scheme, url.host == home.host, url.port == home.port else { return false }
        return url.path == "/" + page || (page == "index.html" && (url.path == "/" || url.path.isEmpty))
    }

    /// A share, Home note or check-in is going to an unprotected page: drop a lock-screen load still queued for
    /// the old page. A locked page still on screen stays hidden until the new page's load shows the view.
    func supersedeQueuedLock() {
        lockLoad += 1
        guard awaitingLockPage else { return }
        awaitingLockPage = false
        pending = nil
        guard let view = bridge?.webView else { return }
        view.isHidden = covered || (HouseholdLock.requiresUnlock(view.url) && !session.unlocked && enabled)
    }

    /// A8 (J08-3): no save or print while the app is covered, the lock screen is up or on its way, an unlock
    /// prompt is open, or a locked page is on screen.
    var filesBlocked: Bool {
        guard let view = bridge?.webView else { return true }
        return covered || awaitingLockPage || prompt != nil || view.isHidden ||
            (HouseholdLock.requiresUnlock(view.url) && !session.unlocked && enabled)
    }

    /// J01-12, J01-13: the generation moves on. Every file ticket is dropped and an open print preview is closed.
    func moved() {
        tickets.bump()
        FileSheets.shared.closeOnMove?()
    }

    func cover() {
        // Review of roll-86 Q02 J01-1: any cover (going inactive too, not only leaving) makes an earlier return's cookie
        // answer stale, so it can't take the cover off while the app switcher is taking its picture.
        returnTurn += 1
        covered = true
        moved()
        bridge?.webView?.isHidden = true
        if FileSheets.shared.isOpen, sheetCover == nil, let window = bridge?.viewController?.view.window {
            let shield = UIView(frame: window.bounds)
            shield.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            shield.backgroundColor = .systemBackground
            window.addSubview(shield)
            sheetCover = shield
        }
    }

    func leave() {
        cover()
        session.leave(.now)
        prompt?.invalidate()
        prompt = nil
    }

    func resume() {
        let wasUnlocked = session.unlocked
        session.resume(.now)
        watchIdle()
        if wasUnlocked && !session.unlocked {
            // J01-4: re-locked. Close any open share sheet or print preview before the cover comes off.
            moved()
            FileSheets.shared.closeForLock?()
        }
        // Q02 J01-1, roll-86 Q02 J01-1: the cookies may have changed while away (a sign-in or sign-out elsewhere, or
        // expiry). The page and any file sheet stay covered until this return's cookie read has answered and any
        // change of account has been handled; an answer from an earlier return is ignored.
        returnTurn += 1
        let turn = returnTurn
        guard let store = bridge?.webView?.configuration.websiteDataStore.httpCookieStore else { return uncover() }
        readSignIn(store) { [weak self] in
            // Roll-106 Q08 J01-2: readSignIn itself clears accountUnchecked for any read of this return.
            guard let self, turn == self.returnTurn, self.covered else { return }
            self.uncover()
        }
        // If the cookie store never answers, the app must not stay blank (emergency help is in this same view): after
        // three seconds the household re-locks, as if the account might have changed, and the cover comes off.
        DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [weak self] in
            guard let self, turn == self.returnTurn, self.covered else { return }
            self.session.unlocked = false
            self.prompt?.invalidate()
            self.prompt = nil
            self.moved()
            FileSheets.shared.closeForLock?()
            // Roll-106 Q08 J01-2: until the cookie read answers, no protected page shows, whether or not the lock is on
            // (it may be the last adult's choice): bundled Home instead (checkVisiblePage).
            if self.accountKnownTurn != turn { self.accountUnchecked = true }
            self.uncover()
        }
    }

    /// The end of a return to the app: the cover comes off and the page on screen is checked.
    private func uncover() {
        sheetCover?.removeFromSuperview()
        sheetCover = nil
        covered = false
        guard let view = bridge?.webView else { return }
        checkVisiblePage(view)
    }

    /// Q02 J01-1: someone signed in, signed out or another adult signed in. Everything that belonged to the last one
    /// stops at once: the household re-locks, a Face ID or passcode prompt is cancelled, file tickets are dropped and
    /// an open share sheet or print preview is closed, a picture waiting for the checker is dropped, the account's
    /// preferences are cleared (plan saved, course resume, and the lock-off choice goes back to on), and a protected
    /// page on screen is covered and replaced by a new load of Home. Back onto a protected page then meets the lock.
    func accountChanged() {
        session.unlocked = false
        prompt?.invalidate()
        prompt = nil
        moved()
        FileSheets.shared.closeForLock?()
        KeepWiseBridgeViewController.current?.dropWaitingShare()
        KeepWiseBridgeViewController.dropWaitingWidget()
        UserDefaults.standard.removeObject(forKey: "kw.planSaved")
        CourseResume.save(0)
        UserDefaults.standard.removeObject(forKey: preference)
        guard let bridge, let view = bridge.webView else { return }
        // WKWebView history can't be cleared: every page in Back and Forward is recorded instead and never shown
        // again (shouldOverrideLoad, checkVisiblePage), and swiping stays off while any is left.
        let history = view.backForwardList
        // The page on screen too: on the usual sign-out (A on /account, a POST, a redirect to /) this runs while it is
        // still the current entry, and it then sits in Back.
        // Roll-86 Q02 J01-15: the bundled emergency page holds nothing of anyone's, so it is never one of them: someone
        // reading it (or coming back to it from a call) when the session ends stays on it.
        lastAccountPages.record((history.backList + [history.currentItem].compactMap { $0 } + history.forwardList)
            .filter { !bundled($0.url, "emergency.html") && !bundled($0.initialURL, "emergency.html") })
        view.allowsBackForwardNavigationGestures = false
        if HouseholdLock.requiresUnlock(view.url) {
            supersedeQueuedLock()
            view.isHidden = true
            view.load(URLRequest(url: bridge.config.appStartServerURL.appendingPathComponent("index.html")))
        }
    }

    /// Q02 J01-1: a site page may be shown now that the sign-in cookies are read: not a protected page once the account
    /// change has re-locked (its own lock screen is opened instead).
    func mayShow(_ url: URL) -> Bool {
        guard HouseholdLock.requiresUnlock(url), !session.unlocked, enabled else { return true }
        DispatchQueue.main.async { [weak self] in _ = self?.intercept(url) }
        return false
    }

    /// Q02 J01-1: a page from before the account change was reached (Back, Forward, a back-forward cache restore, or
    /// the site's own Back link): Home instead.
    private func leaveLastAccountPage(_ view: WKWebView) {
        guard let home = bridge?.config.appStartServerURL else { return }
        supersedeQueuedLock()
        view.isHidden = true
        view.load(URLRequest(url: home.appendingPathComponent("index.html")))
    }

    /// Q02: a touch anywhere in the window while the app is in front.
    func touched() {
        session.touched(.now)
    }

    private func watchIdle() {
        idleTimer?.invalidate()
        idleTimer = nil
        guard session.unlocked else { return }
        idleTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: true) { [weak self] _ in self?.checkIdle() }
    }

    /// Q02: five minutes in front with no touch while unlocked re-locks, as five minutes away does.
    private func checkIdle() {
        guard session.unlocked else { return watchIdle() }
        guard !covered, session.idle(.now) else { return }
        watchIdle()
        moved()
        FileSheets.shared.closeForLock?()
        if let view = bridge?.webView { checkVisiblePage(view) }
    }

    func checkVisiblePage(_ view: WKWebView, finished: Bool = false) {
        // J01-7: a buying page reached without a load (pushState, say) never stays: hidden, and back (or Home).
        // Going back changes the address again, which comes here and shows the page before it.
        if StoreRules.isBlocked(view.url) {
            view.isHidden = true
            if view.canGoBack {
                view.goBack()
            } else if let home = bridge?.config.appStartServerURL {
                view.load(URLRequest(url: home.appendingPathComponent("index.html")))
            }
            return
        }
        // Roll-106 Q08 J01-2: after a cookie timeout, no protected page until a read answers, lock on or off.
        if accountUnchecked, HouseholdLock.requiresUnlock(view.url) { return leaveLastAccountPage(view) }
        if awaitingLockPage {
            guard finished, bundled(view.url, "lock.html") else { return }
            awaitingLockPage = false
        }
        if lastAccountPages.holds(view.backForwardList.currentItem) { return leaveLastAccountPage(view) }
        if intercept(view.url) { return }
        // Back, Forward (or a swipe) onto a lock screen whose unlock already happened: its destination is spent, so
        // Unlock could only fail. Keep going the way the family was going: on Back, past it to the page before (or
        // Home); on Forward, on to where they were going (or Home). Never bounce a Back forward again.
        if finished, bundled(view.url, "lock.html"), view.url?.fragment != "card", pending == nil {
            let history = view.backForwardList
            let cameBack = lastPage.map { left in history.forwardList.contains { $0 === left } } ?? false
            if cameBack, let earlier = history.backList.last(where: { !bundled($0.url, "lock.html") }) {
                view.go(to: earlier)
            } else if !cameBack, view.canGoForward {
                view.goForward()
            } else if let home = bridge?.config.appStartServerURL {
                view.load(URLRequest(url: home.appendingPathComponent("index.html")))
            }
            return
        }
        if finished { lastPage = view.backForwardList.currentItem }
        if finished, homeNoteLoading, bundled(view.url, "index.html") {
            homeNoteLoading = false
            freshHome = view.backForwardList.currentItem
        }
        // A swipe can show a cached snapshot before its navigation is checked.
        let history = view.backForwardList
        let around = history.backList + history.forwardList
        let onFreshHome = freshHome != nil && history.currentItem === freshHome
        view.allowsBackForwardNavigationGestures = !onFreshHome && !lastAccountPages.anyIn(around) && (session.unlocked ||
            !around.contains { HouseholdLock.requiresUnlock($0.url) } || !enabled)
        view.isHidden = covered
    }

    private func intercept(_ url: URL?) -> Bool {
        guard let url, HouseholdLock.requiresUnlock(url), !session.unlocked, enabled else { return false }
        guard let bridge, let view = bridge.webView else { return true }
        if awaitingLockPage { return true }
        // Never replay an external URL, another site's URL or a purchase route from the bridge.
        guard let site = Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String,
              url.absoluteString.hasPrefix(site + "/"), !StoreRules.isBlocked(url) else { return true }
        pending = url
        awaitingLockPage = true
        moved()
        view.isHidden = true
        let target = bridge.config.appStartServerURL.appendingPathComponent("lock.html")
        lockLoad += 1
        let token = lockLoad
        DispatchQueue.main.async { [weak self] in
            guard let self, self.lockLoad == token, self.awaitingLockPage else { return }
            view.load(URLRequest(url: target))
        }
        return true
    }

    override func shouldOverrideLoad(_ navigationAction: WKNavigationAction) -> NSNumber? {
        let url = navigationAction.request.url
        if StoreRules.isBlocked(url, method: navigationAction.request.httpMethod) { return true }
        if navigationAction.navigationType == .backForward, navigationAction.targetFrame?.isMainFrame != false,
           lastAccountPages.holds(url: url), let view = bridge?.webView {
            DispatchQueue.main.async { [weak self] in self?.leaveLastAccountPage(view) }
            return true
        }
        // J01-6: a sub-frame (or a new window) never drives the main page. A protected address is cancelled there,
        // without changing the main page and without queuing it.
        guard navigationAction.targetFrame?.isMainFrame == true else {
            if HouseholdLock.requiresUnlock(url), !session.unlocked, enabled { return true }
            return nil
        }
        // Roll-86 Q02 J01-6: nor does a sub-frame that is allowed to navigate the top page: a protected address it asks
        // for is cancelled, never queued behind the lock. (sourceFrame can be nil for a load the app itself starts.)
        let source: WKFrameInfo? = navigationAction.sourceFrame
        if let source, !source.isMainFrame, HouseholdLock.requiresUnlock(url), !session.unlocked, enabled { return true }
        if intercept(url) { return true }
        if !bundled(url, "lock.html") {
            pending = nil
            prompt?.invalidate()
            prompt = nil
        }
        return nil
    }

    /// Q03 J01-6: the bundled Home's check box. Only from the bundled Home page; the words never go in an address.
    @objc func checkText(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let cut = call.getBool("cut") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self, let page = self.bridge?.webView?.url, let home = self.bridge?.config.appStartServerURL,
                  page.scheme == home.scheme, page.host == home.host, page.port == home.port,
                  page.path == "/" || page.path == "/index.html" || page.path.isEmpty,
                  let controller = self.bridge?.viewController as? KeepWiseBridgeViewController else {
                return call.reject("Not available here")
            }
            guard controller.checkTypedText(text, cut: cut) else { return call.reject("unavailable") }
            call.resolve()
        }
    }

    @objc func lockStatus(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.bundled(self.bridge?.webView?.url, "index.html") else { return call.reject("Home only") }
            call.resolve(["available": self.available, "enabled": self.enabled])
        }
    }

    /// A4: true only while the lock is in force and has been passed in this session. Off, unavailable or locked:
    /// false, so a switched-off lock never opens the plan offline. Only the boolean, and only to the bundled pages
    /// or the KeepWise site.
    @objc func householdUnlocked(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let page = self.bridge?.webView?.url, let home = self.bridge?.config.appStartServerURL else {
                return call.reject("Not available here")
            }
            let site = Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String
            let bundledPage = page.scheme == home.scheme && page.host == home.host && page.port == home.port
            guard bundledPage || (site.map { page.absoluteString.hasPrefix($0 + "/") } ?? false) else {
                return call.reject("Not available here")
            }
            call.resolve(["unlocked": self.session.unlocked && self.enabled])
        }
    }

    /// The lock screen's mark: how this device unlocks (LockGlyph). Only the kind, and only to the bundled lock screen.
    @objc func lockGlyph(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.bundled(self.bridge?.webView?.url, "lock.html") else { return call.reject("Lock screen only") }
            let context = LAContext()
            var error: NSError?
            let usable = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error)
            call.resolve(["glyph": LockGlyph.kind(context.biometryType, usable: usable)])
        }
    }

    @objc func unlock(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.authenticate(call, changing: false) }
    }

    @objc func changeLock(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.authenticate(call, changing: true) }
    }

    private func authenticate(_ call: CAPPluginCall, changing: Bool) {
        guard prompt == nil, let view = bridge?.webView, let page = view.url,
              bundled(page, changing ? "index.html" : "lock.html"), available else {
            return call.reject("Authentication unavailable")
        }
        let context = LAContext()
        prompt = context
        let reason = changing ? "Change the household lock setting." : "Unlock your household plan or code word card."
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, _ in
            DispatchQueue.main.async {
                guard self.prompt === context else { return call.resolve(["success": false]) }
                self.prompt = nil
                guard success, view.url == page else { return call.resolve(["success": false]) }
                if changing {
                    UserDefaults.standard.set(self.enabled, forKey: self.preference)
                    if self.session.unlocked { self.moved() }
                    self.session.unlocked = false
                    view.allowsBackForwardNavigationGestures = !self.enabled
                } else if page.fragment != "card" {
                    guard let destination = self.pending else { return call.resolve(["success": false]) }
                    self.pending = nil
                    self.session.unlock()
                    self.session.touched(.now)
                    self.watchIdle()
                    view.allowsBackForwardNavigationGestures = true
                    view.load(URLRequest(url: destination))
                }
                call.resolve(["success": true])
            }
        }
    }
}

/// N5: the app home hands the iPhone widgets its check-in reminder choice and when the last scheduled reminder is due:
/// Widgets.update({ checkIn: "monthly", until }) or ({ checkIn: "off" }), as on Android. Only from the bundled pages
/// (Capacitor takes messages from the main frame only), and only those checked values (WidgetData.checkIn).
@objc(WidgetsPlugin)
final class WidgetsPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "WidgetsPlugin"
    let jsName = "Widgets"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)
    ]

    @objc func update(_ call: CAPPluginCall) {
        guard let checked = WidgetData.checkIn((call.options as? [String: Any]) ?? [:]) else {
            call.reject("Invalid widget data")
            return
        }
        DispatchQueue.main.async { [weak self] in
            let home = self?.bridge?.config.appStartServerURL
            guard let url = self?.bridge?.webView?.url, let home,
                  url.scheme == home.scheme, url.host == home.host, url.port == home.port else {
                call.reject("Not available here")
                return
            }
            WidgetData.save(checked.choice, until: checked.until, to: WidgetData.shared)
            WidgetCenter.shared.reloadTimelines(ofKind: WidgetData.checkInKind)
            call.resolve()
        }
    }
}
