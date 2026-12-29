import XCTest
import WebKit
import LocalAuthentication
@testable import App

/// S3/B3: a shared picture stays in the app until the checker on our site, opened for it, says it is ready; it is
/// handed over once, in time, and only while its share request is still the newest.
final class ShareDeliveryTests: XCTestCase {
    let site = "https://keepwise.uk"
    let checker = URL(string: "https://keepwise.uk/library/check#share-image")
    let checkerNoHash = URL(string: "https://keepwise.uk/library/check")
    let picture = Data([0xFF, 0xD8, 0xFF, 0xD9])
    let start = Date(timeIntervalSince1970: 1_800_000_000)

    func at(_ seconds: TimeInterval) -> Date { start.addingTimeInterval(seconds) }

    func waiting(request: String = "r1", expires: TimeInterval = 30) -> ShareDelivery {
        var d = ShareDelivery()
        d.wait(jpeg: picture, expires: at(expires), request: request)
        return d
    }

    func onPage(request: String = "r1") -> ShareDelivery {
        var d = waiting(request: request)
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: request, now: at(1)), .poll)
        return d
    }

    func testDeliversOnceWhenThePageIsReady() {
        var d = onPage()
        XCTAssertEqual(d.tick(pageReady: false, url: checkerNoHash, site: site, newestRequest: "r1", now: at(2)), .poll)
        XCTAssertTrue(d.isWaiting)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(3)), .deliver(picture, cutoff: at(11)))
        XCTAssertFalse(d.isWaiting)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(4)), .nothing)
    }

    /// Astra B3: picture A is waiting on the checker, share B starts (and fails in the extension). The next answer
    /// from the page, ready or not, drops A.
    func testANewerRequestDropsItEvenAfterThePageLoaded() {
        var d = onPage(request: "A")
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "B", now: at(2)), .dropped)
        XCTAssertFalse(d.isWaiting)
        var gone = onPage(request: "A")
        XCTAssertEqual(gone.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: nil, now: at(2)), .dropped,
                       "a request marker that couldn't be written (removed) also drops it")
    }

    func testANewerRequestDropsItBeforeThePageLoads() {
        var d = waiting(request: "A")
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "B", now: at(1)), .dropped)
        var gone = waiting(request: "A")
        XCTAssertEqual(gone.pageFinished(url: checker, site: site, newestRequest: nil, now: at(1)), .dropped)
    }

    func testAnyOtherPageDropsIt() {
        for other in ["https://keepwise.uk/library/check", "https://keepwise.uk/", "https://evil.example/library/check#share-image",
                      "http://keepwise.uk/library/check#share-image", "https://keepwise.uk:8443/library/check#share-image",
                      "https://keepwise.uk/library/check/x#share-image", "https://user@keepwise.uk/library/check#share-image"] {
            var d = waiting()
            XCTAssertEqual(d.pageFinished(url: URL(string: other), site: site, newestRequest: "r1", now: at(1)), .lost, other)
            XCTAssertFalse(d.isWaiting)
        }
        var d = waiting()
        XCTAssertEqual(d.pageFinished(url: nil, site: site, newestRequest: "r1", now: at(1)), .lost)
    }

    func testLeavingTheCheckerDropsIt() {
        var moved = onPage()
        XCTAssertEqual(moved.tick(pageReady: true, url: URL(string: "https://keepwise.uk/guides"), site: site, newestRequest: "r1", now: at(2)), .lost)
        var reloaded = onPage()
        XCTAssertEqual(reloaded.pageFinished(url: checker, site: site, newestRequest: "r1", now: at(2)), .lost)
    }

    func testLateIsReportedNotDelivered() {
        var d = waiting()
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: at(31)), .failed)
        XCTAssertFalse(d.isWaiting)
    }

    func testThePageGetsTenSecondsToBeReady() {
        var d = onPage()  // loaded at 1 s
        XCTAssertEqual(d.tick(pageReady: false, url: checkerNoHash, site: site, newestRequest: "r1", now: at(11)), .poll)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(11.5)), .failed)
        XCTAssertFalse(d.isWaiting)
    }

    func testNeverPastTheShareDeadline() {
        var d = ShareDelivery()
        d.wait(jpeg: picture, expires: at(5), request: "r1")
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: at(1)), .poll)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(6)), .failed)
    }

    func testResumeAfterTheDeadlineFails() {
        var d = waiting()
        XCTAssertEqual(d.resumed(now: at(10)), .nothing)
        XCTAssertTrue(d.isWaiting)
        XCTAssertEqual(d.resumed(now: at(31)), .failed)
        XCTAssertFalse(d.isWaiting)
        XCTAssertEqual(d.resumed(now: at(32)), .nothing)
        var paused = onPage()
        XCTAssertEqual(paused.resumed(now: at(11.5)), .failed, "a paused page past its ready window")
    }

    func testCheckerAlreadyOpen() {
        var d = waiting(request: "r1")
        XCTAssertEqual(d.checkerAlreadyOpen(newestRequest: "r1", now: at(1)), .poll)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(2)), .deliver(picture, cutoff: at(11)))
        var newer = waiting(request: "r1")
        XCTAssertEqual(newer.checkerAlreadyOpen(newestRequest: "r2", now: at(1)), .dropped)
    }

    /// Astra round 5, B1: ready just before the cutoff keeps that cutoff; the script never gets extra time.
    func testReadyJustBeforeTheCutoffKeepsTheCutoff() {
        var d = ShareDelivery()
        d.wait(jpeg: picture, expires: at(5), request: "r1")
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: at(1)), .poll)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(4.99)),
                       .deliver(picture, cutoff: at(5)))
        XCTAssertEqual(ShareDelivery.scriptDeadline(cutoff: at(5), now: at(4.99)), at(5))
        XCTAssertEqual(ShareDelivery.scriptDeadline(cutoff: at(5), now: at(2)), at(2.25))
    }

    /// Astra round 5, B3/S5: share B could neither write its marker nor remove A's, so A still looks newest. Sharing
    /// B meant leaving the app, and leaving the app drops A, so A is never delivered.
    func testLeavingTheAppDropsItEvenIfItsMarkerSurvives() {
        var d = onPage(request: "A")
        XCTAssertEqual(d.leftApp(), .failed)
        XCTAssertFalse(d.isWaiting)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "A", now: at(2)), .nothing)
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "A", now: at(2)), .nothing)
        var before = waiting(request: "A")
        XCTAssertEqual(before.leftApp(), .failed, "also while the checker is still loading")
        var idle = ShareDelivery()
        XCTAssertEqual(idle.leftApp(), .nothing)
    }

    func testCancel() {
        var d = onPage()
        d.cancel()
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(2)), .nothing)
    }

    func testDeadlineIs30SecondsButNeverPastTwoMinutesFromTheRequest() {
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: start, now: at(10)), at(40))
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: start, now: at(100)), at(120))
    }
}

final class CheckerPageTests: XCTestCase {
    func testOrigin() {
        XCTAssertEqual(CheckerPage.origin("https://KeepWise.uk"), "https://keepwise.uk")
        XCTAssertNil(CheckerPage.origin("http://keepwise.uk"))
        XCTAssertNil(CheckerPage.origin("https://keepwise.uk:444"))
        XCTAssertNil(CheckerPage.origin("https://user@keepwise.uk"))
        XCTAssertNil(CheckerPage.origin("not a url"))
    }

    func testHandOverScriptFillsEveryPlaceholder() throws {
        let jpeg = Data([0xFF, 0xD8, 0xFF, 0xD9])
        let deadline = Date(timeIntervalSince1970: 1_800_000_030)
        let script = try XCTUnwrap(CheckerPage.handOverScript(jpeg, site: "https://keepwise.uk", deadline: deadline))
        XCTAssertFalse(script.contains("__KW_"))
        XCTAssertTrue(script.contains("\"https://keepwise.uk\""))
        XCTAssertTrue(script.contains("1800000030000"))
        XCTAssertTrue(script.contains(jpeg.base64EncodedString()))
        let other = try XCTUnwrap(CheckerPage.handOverScript(jpeg, site: "https://keepwise.uk", deadline: deadline))
        XCTAssertNotEqual(script, other, "each share gets a fresh id")
    }

    func testHandOverScriptRefusesOddInput() {
        let deadline = Date(timeIntervalSince1970: 1_800_000_030)
        XCTAssertNil(CheckerPage.handOverScript(Data(), site: "https://keepwise.uk", deadline: deadline))
        XCTAssertNil(CheckerPage.handOverScript(Data(count: SharedImageInbox.maxBytes + 1), site: "https://keepwise.uk", deadline: deadline))
        XCTAssertNil(CheckerPage.handOverScript(Data([1]), site: "javascript:alert(1)", deadline: deadline))
    }

    /// The text is a JSON string literal in the script: quotes, line breaks, script tags and placeholder names stay
    /// text. Cut to 4,000 and marked cut.
    func testTextHandOverScriptKeepsTheTextInert() throws {
        let deadline = Date(timeIntervalSince1970: 1_800_000_030)
        let text = "He said \"pay\"\n</script><script>alert(1)</script> __KW_ID__ \\"
        let script = try XCTUnwrap(CheckerPage.textHandOverScript(text, cut: false, site: "https://keepwise.uk", deadline: deadline))
        let encoded = try XCTUnwrap(String(data: JSONSerialization.data(withJSONObject: [text], options: [.withoutEscapingSlashes]), encoding: .utf8))
        XCTAssertTrue(script.contains("{ text: " + encoded.dropFirst().dropLast() + ", cut: false, id: \""))
        XCTAssertTrue(script.contains("\"https://keepwise.uk\", 1800000030000,"))
        XCTAssertTrue(script.contains("kw:share-text"))
        XCTAssertFalse(script.contains("#share="))
        let long = try XCTUnwrap(CheckerPage.textHandOverScript(String(repeating: "a", count: 4001), cut: false,
                                                                site: "https://keepwise.uk", deadline: deadline))
        XCTAssertTrue(long.contains("cut: true"))
        XCTAssertFalse(long.contains(String(repeating: "a", count: 4001)))
        XCTAssertNil(CheckerPage.textHandOverScript("  \n ", cut: false, site: "https://keepwise.uk", deadline: deadline))
        XCTAssertNil(CheckerPage.textHandOverScript("x", cut: false, site: "javascript:alert(1)", deadline: deadline))
    }

    /// Q02 J01-8: until its words are approved, the question is never asked, so no waiting share is ever shown.
    func testTheQuestionStaysOffUntilApproved() {
        XCTAssertFalse(ShareConfirm.approved)
    }

    func testDeletionInApp() {
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/account/delete")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/auth/delete-account")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/auth/%64elete-account/")))
        // J01-2: every step of the deletion journey opens (confirmation, cancel, done, the POST's children).
        for path in ["/account/delete/confirm", "/account/delete/cancel", "/account/delete/done", "/Account/Delete/Done/",
                     "/auth/delete-account/confirm", "/auth/delete-account/cancel", "/auth/%64elete-account/done"] {
            XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk" + path)), path)
        }
        // A deletion address never becomes a way round the buying block.
        for path in ["/account/delete/../../pricing", "/auth/delete-account/../../checkout/system", "/account/delete/%2e%2e/%2e%2e/gift"] {
            XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk" + path)), path)
        }
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/gift")))
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/api/billing/checkout")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/account")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "capacitor://localhost/account-deletion.html")))
    }

    /// Both buying checks read a host the same way, so "keepwise.uk." is keepwise.uk for the Apple routes too.
    func testStoreRulesHostDropsATrailingDot() {
        for (address, host) in [("https://KeepWise.uk./api/billing/apple/start", "keepwise.uk"),
                                ("https://keepwise.uk/x", "keepwise.uk"), ("https://checkout.stripe.com./", "checkout.stripe.com")] {
            XCTAssertEqual(StoreRules.normalHost(URLComponents(string: address)!), host, address)
        }
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk./pricing")))
        // With KWAppleIAP off (the default build), even a plain POST to an Apple route stays blocked.
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk./api/billing/apple/start"), method: "POST"))
    }

    func testStoreRulesBlockBuying() {
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/checkout")))
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/library/../Pricing/")))
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://checkout.stripe.com/x")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/library/check")))
    }

    /// N6: only a real failure to reach the KeepWise site shows the note; cancelled loads and other sites don't.
    func testSiteUnreachable() {
        let site = URL(string: "https://keepwise.uk/library")
        let offline = NSError(domain: NSURLErrorDomain, code: NSURLErrorNotConnectedToInternet)
        XCTAssertTrue(SiteUnreachable.showsNote(error: offline, url: site))
        XCTAssertTrue(SiteUnreachable.showsNote(error: NSError(domain: NSURLErrorDomain, code: NSURLErrorTimedOut),
                                                url: URL(string: "https://www.keepwise.uk./guides")))
        XCTAssertFalse(SiteUnreachable.showsNote(error: NSError(domain: NSURLErrorDomain, code: NSURLErrorCancelled), url: site))
        XCTAssertFalse(SiteUnreachable.showsNote(error: NSError(domain: "WebKitErrorDomain", code: 102), url: site))
        XCTAssertFalse(SiteUnreachable.showsNote(error: offline, url: URL(string: "https://example.com/")))
        XCTAssertFalse(SiteUnreachable.showsNote(error: offline, url: URL(string: "capacitor://localhost/index.html")))
        XCTAssertFalse(SiteUnreachable.showsNote(error: offline, url: nil))
        let failing = NSError(domain: NSURLErrorDomain, code: NSURLErrorCannotFindHost,
                              userInfo: [NSURLErrorFailingURLErrorKey: site!])
        XCTAssertEqual(SiteUnreachable.failingURL(failing), site)
        XCTAssertEqual(SiteUnreachable.firstPaintTimeout, 8)
    }

    /// J01-7: the addresses history.pushState can show without a load, as the address observer sees them.
    func testPushStateToPricingIsBlocked() {
        for address in ["https://keepwise.uk/pricing", "https://keepwise.uk/pricing?plan=family#top",
                        "https://www.keepwise.uk/PRICING/", "https://keepwise.uk/library/../pricing"] {
            XCTAssertTrue(StoreRules.isBlocked(URL(string: address)), address)
        }
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/library?from=pricing")))
    }
}

final class HouseholdLockTests: XCTestCase {
    func testPaths() {
        for path in ["/library", "/LiBrArY/?next=x", "//LIBRARY//household#x", "/%6cibrary/%68ousehold/child",
                     "/guides/../library/household-new", "/../library%5chousehold", "/library%252fhousehold",
                     "/library/other/%2e%2e/household", "/code-word", "/library/x/something-happened",
                     "/Library/X/Something-Happened/?open=1", "/library/x/something-happened/record"] {
            XCTAssertTrue(HouseholdLock.requiresUnlock(URL(string: "https://keepwise.uk" + path)), path)
        }
        for path in ["/", "/emergency", "/library/../emergency", "/library/household/../../emergency",
                     "/library/guides", "/library/check", "/library-other", "/guides?next=/library",
                     "/library/x/something-happened-other", "/library/x/other"] {
            XCTAssertFalse(HouseholdLock.requiresUnlock(URL(string: "https://keepwise.uk" + path)), path)
        }
        XCTAssertFalse(HouseholdLock.requiresUnlock(URL(string: "capacitor://localhost/emergency.html")))
        XCTAssertFalse(HouseholdLock.requiresUnlock(URL(string: "https://example.org/library")))
    }

    func testColdStartAndBackground() {
        var lock = HouseholdLock()
        XCTAssertFalse(lock.unlocked)
        let now = ContinuousClock.now
        lock.unlocked = true
        lock.leave(now)
        lock.resume(now.advanced(by: .seconds(299)))
        XCTAssertTrue(lock.unlocked)
        lock.leave(now)
        lock.resume(now.advanced(by: .seconds(300)))
        XCTAssertFalse(lock.unlocked)
    }

    func testFiveMinutesInFrontWithNoTouchReLocks() {
        var lock = HouseholdLock()
        let now = ContinuousClock.now
        XCTAssertFalse(lock.idle(now.advanced(by: .seconds(1000))), "locked: nothing to re-lock")
        lock.unlock()
        lock.touched(now)
        XCTAssertFalse(lock.idle(now.advanced(by: .seconds(299))))
        lock.touched(now.advanced(by: .seconds(200)))
        XCTAssertFalse(lock.idle(now.advanced(by: .seconds(499))), "a touch starts the five minutes again")
        XCTAssertTrue(lock.idle(now.advanced(by: .seconds(500))))
        XCTAssertFalse(lock.unlocked)
        // Time away is not idle time in front: it starts again on return.
        var away = HouseholdLock()
        away.unlock()
        away.touched(now)
        away.leave(now.advanced(by: .seconds(200)))
        away.resume(now.advanced(by: .seconds(400)))
        XCTAssertTrue(away.unlocked)
        XCTAssertFalse(away.idle(now.advanced(by: .seconds(699))))
        XCTAssertTrue(away.idle(now.advanced(by: .seconds(700))))
    }

    /// Q02: hardware keyboard typing counts for the idle re-lock through KeyActivity, which lives in its own content
    /// world. The page cannot reach its handler, and keydown events the page makes up (isTrusted false) never count,
    /// so a page cannot keep the household unlocked. Typed keys (trusted) were checked on the simulator.
    @MainActor
    func testThePageCannotFakeKeyboardActivity() async throws {
        var lock = HouseholdLock()
        let start = ContinuousClock.now
        lock.unlock()
        lock.touched(start)
        var keys = 0
        let webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 320, height: 480))
        KeyActivity.install(on: webView.configuration.userContentController) {
            keys += 1
            lock.touched(start.advanced(by: .seconds(200)))
        }
        let loaded = expectation(description: "page loaded")
        let waiter = LoadWaiter { loaded.fulfill() }
        webView.navigationDelegate = waiter
        webView.loadHTMLString("<!doctype html><input id=f>", baseURL: URL(string: "https://keepwise.uk/"))
        await fulfillment(of: [loaded], timeout: 10)

        // From the page world: the handler isn't there, posting to it does nothing, made-up key events are ignored.
        let seen = try await webView.evaluateJavaScript(
            "typeof (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kwKeyActivity)")
        XCTAssertEqual(seen as? String, "undefined")
        _ = try await webView.evaluateJavaScript("""
            try { window.webkit.messageHandlers.kwKeyActivity.postMessage(1); } catch (e) {}
            document.getElementById('f').dispatchEvent(new KeyboardEvent('keydown', {key: 'a', bubbles: true}));
            document.dispatchEvent(new KeyboardEvent('keydown', {key: 'b'}));
            1
            """)
        // Made up in KeyActivity's own world too: still not trusted, still ignored.
        _ = try await webView.evaluateJavaScript("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'c'})); 1",
                                                 in: nil, contentWorld: KeyActivity.world)
        try await Task.sleep(nanoseconds: 700_000_000)
        XCTAssertEqual(keys, 0, "nothing the page does counts as activity")
        XCTAssertTrue(lock.idle(start.advanced(by: .seconds(300))), "the idle re-lock still happens on time")

        // The handler is wired, but only in KeyActivity's world.
        var relock = HouseholdLock()
        relock.unlock()
        relock.touched(start)
        lock = relock
        _ = try await webView.evaluateJavaScript("window.webkit.messageHandlers.kwKeyActivity.postMessage(1); 1",
                                                 in: nil, contentWorld: KeyActivity.world)
        for _ in 0..<50 where keys == 0 { try await Task.sleep(nanoseconds: 100_000_000) }
        XCTAssertEqual(keys, 1)
        XCTAssertFalse(lock.idle(start.advanced(by: .seconds(300))), "a counted key restarts the five minutes")
        withExtendedLifetime(waiter) {}
    }

    private final class LoadWaiter: NSObject, WKNavigationDelegate {
        let done: () -> Void
        init(done: @escaping () -> Void) { self.done = done }
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { done() }
    }

    private func token(_ sub: String, _ iat: Int) -> String {
        func url(_ text: String) -> String {
            Data(text.utf8).base64EncodedString().replacingOccurrences(of: "+", with: "-")
                .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
        }
        return url("{}") + "." + url("{\"sub\":\"\(sub)\",\"iat\":\(iat)}") + ".sig\(iat)"
    }

    func testAccountChangesAreNoticedAndRenewalsAreNot() {
        var watch = SignInWatch()
        XCTAssertFalse(watch.changed(session: nil, renew: nil), "the first look is the starting point")
        XCTAssertTrue(watch.changed(session: token("adult-a", 1), renew: nil), "signed in")
        XCTAssertFalse(watch.changed(session: token("adult-a", 3601), renew: "renew-2"), "an hourly renewal")
        XCTAssertFalse(watch.changed(session: nil, renew: "renew-2"), "only the renewal cookie: nothing can be told")
        XCTAssertTrue(watch.changed(session: token("adult-b", 2), renew: nil), "another adult")
        XCTAssertTrue(watch.changed(session: nil, renew: nil), "signed out")
        let hash = SignInWatch.account(session: token("adult-a", 1), renew: nil)
        XCTAssertEqual(hash?.count, 64)
        XCTAssertFalse(hash?.contains("adult-a") ?? true)
        XCTAssertEqual(SignInWatch.subject(token("adult-a", 1)), "adult-a")
        XCTAssertNil(SignInWatch.subject("not-a-token"))
    }

    func testNoSessionToSessionAndSessionToNoSessionAreBothChanges() {
        var watch = SignInWatch()
        _ = watch.changed(session: nil, renew: nil)
        XCTAssertTrue(watch.changed(session: token("adult-a", 1), renew: nil), "sign-in: no session to session")
        XCTAssertTrue(watch.changed(session: nil, renew: nil), "sign-out or expiry: session to no session")
        XCTAssertTrue(watch.changed(session: token("adult-a", 2), renew: "renew-1"), "signed in again")
        XCTAssertTrue(watch.changed(session: nil, renew: nil), "a kept sign-in signed out (both cookies cleared)")
        var fromSignedIn = SignInWatch()
        _ = fromSignedIn.changed(session: token("adult-a", 1), renew: nil)
        XCTAssertTrue(fromSignedIn.changed(session: nil, renew: nil))
        var cleared = SignInWatch()
        _ = cleared.changed(session: token("adult-a", 1), renew: "renew-1")
        XCTAssertTrue(cleared.changed(session: "", renew: ""), "empty values count as no session")
    }

    /// The app's mark between runs, as SignInWatch sees it.
    private final class Marks: SignInMemory {
        var values: [String: String] = [:]
        func get(_ key: String) -> String? { values[key] }
        func set(_ value: String, for key: String) { values[key] = value }
        func remove(_ key: String) { values.removeValue(forKey: key) }
    }

    /// One run of the app: a fresh watch over the same mark, its first look, and the commit after a change.
    private func start(_ marks: Marks, _ session: String?, _ renew: String? = nil) -> Bool {
        var watch = SignInWatch(memory: marks)
        let changed = watch.changed(session: session, renew: renew)
        if changed { watch.commit() }
        return changed
    }

    func testTheFirstStartEverRecordsTheAccountAndClearsNothing() throws {
        let marks = Marks()
        XCTAssertFalse(start(marks, token("adult-a", 1)))
        let mark = try XCTUnwrap(marks.values[SignInWatch.markKey])
        let salt = try XCTUnwrap(marks.values[SignInWatch.saltKey])
        XCTAssertEqual(mark.count, 64)
        XCTAssertEqual(salt.count, 32)
        XCTAssertEqual(mark, SignInWatch.mark(salt: salt, sub: "adult-a"))
        XCTAssertNotEqual(mark, SignInWatch.account(session: token("adult-a", 1), renew: nil), "salted, unlike the in-memory hash")
        for value in marks.values.values { XCTAssertFalse(value.contains("adult-a") || value.contains("sig1")) }
        XCTAssertFalse(start(marks, token("adult-a", 3601), "r"), "the same adult next time, after a renewal")
        let signedOut = Marks()
        XCTAssertFalse(start(signedOut, nil))
        XCTAssertNil(signedOut.values[SignInWatch.markKey])
    }

    func testAnAccountChangeWhileClosedIsNoticedAtStart() {
        let marks = Marks()
        _ = start(marks, token("adult-a", 1))
        XCTAssertTrue(start(marks, token("adult-b", 2)), "another adult")
        XCTAssertFalse(start(marks, token("adult-b", 9)))
        // Signed out while closed: a change, and the mark goes only after the clearing.
        var watch = SignInWatch(memory: marks)
        XCTAssertTrue(watch.changed(session: nil, renew: nil))
        XCTAssertNotNil(marks.values[SignInWatch.markKey])
        watch.commit()
        XCTAssertNil(marks.values[SignInWatch.markKey])
        XCTAssertFalse(start(marks, nil), "signed out again: nothing to clear")
        XCTAssertTrue(start(marks, token("adult-a", 5)), "signed in with no mark left: the last account is unknown")
        let before = marks.values[SignInWatch.markKey]
        XCTAssertFalse(start(marks, nil, "renew-1"), "only the renewal cookie: nothing can be told")
        XCTAssertEqual(marks.values[SignInWatch.markKey], before)
        // Changes while running keep the mark up to date.
        var running = SignInWatch(memory: marks)
        _ = running.changed(session: token("adult-a", 6), renew: nil)
        XCTAssertTrue(running.changed(session: token("adult-c", 7), renew: nil))
        running.commit()
        XCTAssertEqual(marks.values[SignInWatch.markKey], SignInWatch.mark(salt: marks.values[SignInWatch.saltKey]!, sub: "adult-c"))
    }

    func testTheMarkFileIsKeptOutOfBackups() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let url = folder.appendingPathComponent("sign-in-mark.json")
        let file = SignInMarkFile(url: url)
        file.set("abc", for: SignInWatch.markKey)
        XCTAssertEqual(SignInMarkFile(url: url).get(SignInWatch.markKey), "abc", "kept between runs")
        XCTAssertEqual(try url.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup, true)
        file.remove(SignInWatch.markKey)
        XCTAssertNil(SignInMarkFile(url: url).get(SignInWatch.markKey))
    }

    /// Review of 1ff5cc40f: at a cold start WebKit may answer with no cookies before it has loaded its saved ones. That
    /// empty read is not a sign-out: the lock-off choice and the mark stay. A delayed store, then the cookies arrive.
    func testAColdStartsEmptyCookieReadIsNotASignOut() {
        let marks = Marks()
        _ = start(marks, token("adult-a", 1))
        let stored = marks.values[SignInWatch.markKey]
        var watch = SignInWatch(memory: marks, waitsForSite: true)
        XCTAssertFalse(watch.changed(session: nil, renew: nil), "nothing loaded yet: not a sign-out")
        XCTAssertEqual(marks.values[SignInWatch.markKey], stored)
        XCTAssertFalse(watch.changed(session: token("adult-a", 2), renew: nil), "the saved cookies arrive: the same adult")
        XCTAssertTrue(watch.changed(session: nil, renew: nil), "a real sign-out later is still a change")
        // Another adult's saved cookies arriving late is still a change against the stored mark.
        let again = Marks()
        _ = start(again, token("adult-a", 3))
        var late = SignInWatch(memory: again, waitsForSite: true)
        XCTAssertFalse(late.changed(session: nil, renew: nil))
        XCTAssertTrue(late.changed(session: token("adult-b", 4), renew: nil))
    }

    /// Signed out while the app was closed: acted on once the site has answered (every site page's response reads
    /// the cookies again before it is shown, SignInResponseWatch).
    func testASignOutWhileClosedIsActedOnOnceTheSiteHasAnswered() {
        let marks = Marks()
        _ = start(marks, token("adult-a", 1))
        var watch = SignInWatch(memory: marks, waitsForSite: true)
        XCTAssertFalse(watch.changed(session: nil, renew: nil))
        watch.siteResponded()
        XCTAssertTrue(watch.changed(session: nil, renew: nil), "the site has answered: signed out is real")
        watch.commit()
        XCTAssertNil(marks.values[SignInWatch.markKey])
    }

    /// Review of 1ff5cc40f: a mark file that is there but can't be decoded (damaged), with the phone unlocked, is a
    /// change of account, never a first start that records the account and clears nothing.
    func testADamagedMarkFileIsAChangeNotAFirstStart() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appendingPathComponent("sign-in-mark.json")
        try Data("{not json".utf8).write(to: url)
        var watch = SignInWatch(memory: SignInMarkFile(url: url))
        XCTAssertTrue(watch.changed(session: token("adult-a", 1), renew: nil))
        watch.commit()
        // Started again, now holding this account.
        let file = SignInMarkFile(url: url)
        XCTAssertTrue(file.readable)
        let salt = try XCTUnwrap(file.get(SignInWatch.saltKey))
        XCTAssertEqual(file.get(SignInWatch.markKey), SignInWatch.mark(salt: salt, sub: "adult-a"))
        // No file at all is still the first start ever.
        var first = SignInWatch(memory: SignInMarkFile(url: folder.appendingPathComponent("none.json")))
        XCTAssertFalse(first.changed(session: token("adult-a", 1), renew: nil))
    }

    /// Review of 1ff5cc40f: before the phone's first unlock the mark file can't be read. Nothing is looked at or
    /// written; the next look tries again, and compares once it can read the file.
    func testAMarkFileUnreadableBeforeTheFirstUnlockIsLeftAndReadAgainLater() throws {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let url = folder.appendingPathComponent("sign-in-mark.json")
        var earlier = SignInWatch(memory: SignInMarkFile(url: url))
        XCTAssertFalse(earlier.changed(session: token("adult-a", 1), renew: nil), "the first start ever")
        let before = try Data(contentsOf: url)
        // File protection: the file is there, but reading it fails.
        try FileManager.default.setAttributes([.posixPermissions: 0o000], ofItemAtPath: url.path)
        defer { try? FileManager.default.setAttributes([.posixPermissions: 0o644], ofItemAtPath: url.path) }
        let file = SignInMarkFile(url: url)
        XCTAssertFalse(file.readable)
        var unlocked = false
        var watch = SignInWatch(memory: file, deviceUnlocked: { unlocked })
        XCTAssertFalse(watch.changed(session: token("adult-b", 2), renew: nil), "not looked at yet")
        XCTAssertFalse(watch.changed(session: nil, renew: nil), "still not")
        file.set("x", for: SignInWatch.markKey)
        try FileManager.default.setAttributes([.posixPermissions: 0o644], ofItemAtPath: url.path)
        XCTAssertEqual(try Data(contentsOf: url), before, "never written over")
        // Readable again (the phone was unlocked): the next look compares with what was stored.
        XCTAssertTrue(watch.changed(session: token("adult-b", 3), renew: nil), "another adult than the stored one")
        // Still unreadable after the unlock: a change.
        try FileManager.default.setAttributes([.posixPermissions: 0o000], ofItemAtPath: url.path)
        unlocked = true
        var damaged = SignInWatch(memory: SignInMarkFile(url: url), deviceUnlocked: { unlocked })
        XCTAssertTrue(damaged.changed(session: token("adult-a", 4), renew: nil))
    }

    private func cookie(_ name: String, _ value: String, domain: String = "keepwise.uk", path: String = "/",
                        httpOnly: Bool = true) -> HTTPCookie {
        var properties: [HTTPCookiePropertyKey: Any] = [.name: name, .value: value, .domain: domain, .path: path]
        if httpOnly { properties[HTTPCookiePropertyKey("HttpOnly")] = "TRUE" }
        return HTTPCookie(properties: properties)!
    }

    func testOnlyTheSitesOwnSignInCookiesCount() {
        let real = cookie(SignInWatch.session, "real")
        XCTAssertTrue(real.isHTTPOnly)
        XCTAssertEqual(SignInWatch.pick([real], host: "keepwise.uk").session, "real")
        // A cookie a page script wrote (not HttpOnly) can't hide a sign-out, nor one for another host or path.
        let forged = cookie(SignInWatch.session, "forged", httpOnly: false)
        XCTAssertNil(SignInWatch.pick([forged], host: "keepwise.uk").session)
        XCTAssertEqual(SignInWatch.pick([forged, real], host: "keepwise.uk").session, "real")
        XCTAssertNil(SignInWatch.pick([cookie(SignInWatch.session, "x", domain: "www.keepwise.uk")], host: "keepwise.uk").session)
        XCTAssertNil(SignInWatch.pick([cookie(SignInWatch.session, "x", path: "/library")], host: "keepwise.uk").session)
        XCTAssertEqual(SignInWatch.pick([cookie(SignInWatch.renew, "r", domain: ".keepwise.uk")], host: "keepwise.uk").renew, "r")
        XCTAssertNil(SignInWatch.pick([real], host: nil).session)
    }

    // The joined website's cookies (lib/auth/renewal.ts): one set per sign-in, named by its 36-hex id (12 hex of time,
    // 8 random, 16 of whose it is), and kw_adult_current with the id's first 20. Made-up values.
    private let older = "018bcfe56800a1b2c3d40123456789abcdef"
    private let newer = "018bcfe9a2f0e5f60718fedcba9876543210"
    private let kept = String(repeating: "7", count: 32)

    private func signIn(_ id: String, session: String? = nil, renewToken: String? = nil, renewMark: String? = nil,
                        kept: String?) -> [HTTPCookie] {
        var cookies: [HTTPCookie] = []
        if let session { cookies.append(cookie("kw_adult_session-\(id)", session)) }
        if let renewToken { cookies.append(cookie("kw_adult_renew-\(id)", "\(renewMark ?? self.kept).\(renewToken)")) }
        if let kept { cookies.append(cookie("kw_adult_kept-\(id)", kept)) }
        return cookies
    }

    private func current(_ id: String) -> HTTPCookie { cookie(SignInWatch.current, String(id.prefix(20))) }

    private func picked(_ cookies: [HTTPCookie]) -> (session: String?, renew: String?) {
        SignInWatch.pick(cookies, host: "keepwise.uk")
    }

    func testTheJoinedSitesSignInIsTheOneItsCurrentCookieNames() {
        let a = token("adult-a", 1), b = token("adult-b", 2)
        // One sign-in, kept.
        let one = picked(signIn(older, session: a, renewToken: "r1", kept: kept) + [current(older)])
        XCTAssertEqual(one.session, a)
        XCTAssertEqual(one.renew, "\(kept).r1")
        // Two sign-ins after answers crossed: kw_adult_current picks one, even the older id.
        let both = signIn(older, session: a, kept: nil) + signIn(newer, session: b, kept: nil)
        XCTAssertEqual(picked(both + [current(older)]).session, a)
        XCTAssertEqual(picked(both + [current(newer)]).session, b)
        // It names the id's first 20 characters, no more and no fewer.
        XCTAssertNil(picked(both + [cookie(SignInWatch.current, older)]).session)
        XCTAssertNil(picked(both + [cookie(SignInWatch.current, String(older.prefix(19)))]).session)
        XCTAssertNil(picked(both).session, "with no kw_adult_current, no sign-in is in use")
        // Signed out: the sign-in's cookies went, kw_adult_current stayed. On its own it never means signed in.
        let out = picked([current(older)])
        XCTAssertNil(out.session)
        XCTAssertNil(out.renew)
        XCTAssertNotNil(SignInWatch.account(session: out.session, renew: out.renew), "told: signed out")
        // Only the HttpOnly cookies the site set count, for the named ones too.
        XCTAssertNil(picked([cookie("kw_adult_session-\(older)", a, httpOnly: false), current(older)]).session)
        // Ids are 36 lowercase hex: anything else isn't a sign-in.
        XCTAssertNil(picked([cookie("kw_adult_session-\(older.uppercased())", a), cookie(SignInWatch.current, String(older.uppercased().prefix(20)))]).session)
    }

    func testARenewalCookieCountsOnlyWithTheMarkItCameWith() {
        // Renewal only, with its kept mark: the session ran out and the next page renews it. Nothing can be told.
        let waiting = picked(signIn(older, renewToken: "r1", kept: kept) + [current(older)])
        XCTAssertNil(waiting.session)
        XCTAssertEqual(waiting.renew, "\(kept).r1")
        XCTAssertNil(SignInWatch.account(session: waiting.session, renew: waiting.renew))
        // Kept missing or different: signed out since (a late renewal put it back). Signed out, session or not.
        for stale in [signIn(older, renewToken: "r1", kept: nil), signIn(older, renewToken: "r1", kept: String(repeating: "8", count: 32)),
                      signIn(older, session: token("adult-a", 1), renewToken: "r1", kept: nil),
                      signIn(older, renewToken: "r1", renewMark: "not-a-mark", kept: "not-a-mark")] {
            let out = picked(stale + [current(older)])
            XCTAssertNil(out.session)
            XCTAssertNil(out.renew)
        }
        // A session alone (not kept) is signed in.
        XCTAssertEqual(picked(signIn(older, session: token("adult-a", 1), kept: nil) + [current(older)]).session, token("adult-a", 1))
    }

    func testTheJoinedSitesRenewalAndSignInsAreSeenByTheWatch() {
        var watch = SignInWatch()
        func look(_ cookies: [HTTPCookie]) -> Bool {
            let (session, renew) = picked(cookies)
            return watch.changed(session: session, renew: renew)
        }
        XCTAssertFalse(look([current(older)]), "the first look, signed out, is the starting point")
        XCTAssertTrue(look(signIn(older, session: token("adult-a", 1), renewToken: "r1", kept: kept) + [current(older)]), "signed in")
        // The hourly renewal rewrites the same id's cookies with new values: not a change.
        XCTAssertFalse(look(signIn(older, session: token("adult-a", 3601), renewToken: "r2", kept: kept) + [current(older)]))
        XCTAssertFalse(look(signIn(older, renewToken: "r2", kept: kept) + [current(older)]), "renewal only: can't tell")
        // Another adult signs in: a new id, and kw_adult_current moves to it.
        XCTAssertTrue(look(signIn(older, session: token("adult-a", 3601), kept: nil) + signIn(newer, session: token("adult-b", 9), kept: nil) + [current(newer)]))
        XCTAssertTrue(look([current(newer)]), "signed out")
    }

    func testTheOlderFixedNamesCountOnlyWithNoNamedCookie() {
        let a = token("adult-a", 1)
        XCTAssertEqual(picked([cookie(SignInWatch.session, a), cookie(SignInWatch.renew, "r")]).session, a, "today's preview site")
        // Any named sign-in cookie here: the website's rule alone decides, and the old names are ignored.
        XCTAssertNil(picked([cookie(SignInWatch.session, a), cookie("kw_adult_kept-\(older)", kept)]).session)
        XCTAssertNil(picked([cookie(SignInWatch.session, a), cookie("kw_adult_session-\(older)", token("adult-b", 2))]).session,
                     "not named by kw_adult_current")
        XCTAssertEqual(picked([cookie(SignInWatch.session, a), cookie("kw_adult_session-\(older)", token("adult-b", 2)), current(older)]).session,
                       token("adult-b", 2))
        // The joined site never clears the old names: once kw_adult_current is here they never count.
        XCTAssertNil(picked([cookie(SignInWatch.session, a), current(older)]).session)
        XCTAssertNil(picked([cookie(SignInWatch.renew, "r"), current(older)]).renew)
    }

    func testALeftoverOldRenewalCookieNeverHidesASignOut() {
        var watch = SignInWatch()
        func look(_ cookies: [HTTPCookie]) -> Bool {
            let (session, renew) = picked(cookies)
            return watch.changed(session: session, renew: renew)
        }
        let leftover = cookie(SignInWatch.renew, "old-renewal")
        XCTAssertFalse(look([current(older)]))
        XCTAssertTrue(look(signIn(older, session: token("adult-a", 1), renewToken: "r1", kept: kept) + [current(older), leftover]), "signed in by name")
        XCTAssertTrue(look([leftover, current(older)]), "signed out: only the old renewal and kw_adult_current are left")
    }

    func testRepeatedNamesEmptyValuesAndANewerSignInThatSignedOut() {
        let a = token("adult-a", 1), b = token("adult-b", 2)
        // A repeated name: the last one counts, as on the site.
        XCTAssertEqual(picked(signIn(older, session: a, kept: nil) + [cookie(SignInWatch.current, "x"), current(older)]).session, a)
        XCTAssertNil(picked(signIn(older, session: a, kept: nil) + [current(older), cookie(SignInWatch.current, "x")]).session)
        XCTAssertEqual(picked([cookie("kw_adult_session-\(older)", a), cookie("kw_adult_session-\(older)", b), current(older)]).session, b)
        // An empty value is no cookie.
        let mark = String(older.prefix(20))
        XCTAssertNil(SignInWatch.choose([("kw_adult_session-\(older)", ""), (SignInWatch.current, mark)]).session)
        XCTAssertEqual(SignInWatch.choose([("kw_adult_session-\(older)", ""), ("kw_adult_renew-\(older)", "\(kept).r1"),
                                           ("kw_adult_kept-\(older)", kept), (SignInWatch.current, mark)]).renew, "\(kept).r1")
        // The newer id signed out since, though kw_adult_current names it: no sign-in, not the older one.
        let crossed = signIn(older, session: a, kept: nil) + signIn(newer, session: b, renewToken: "r2", kept: nil) + [current(newer)]
        XCTAssertNil(picked(crossed).session)
        // An id of 36 characters that aren't all single bytes is not an id.
        XCTAssertNil(SignInWatch.named("kw_adult_session-" + String(repeating: "é", count: 36)))
        XCTAssertNil(SignInWatch.named("kw_adult_session-" + String(older.dropLast()) + "e\u{301}"))
    }

    private final class Page {
        let url: URL
        init(_ address: String) { url = URL(string: address)! }
    }

    func testPagesFromBeforeAnAccountChangeAreNeverShownAgain() {
        var pages = LastAccountPages<Page> { [$0.url] }
        let account = Page("https://keepwise.uk/account")
        let plan = Page("https://keepwise.uk/plan")
        let later = Page("https://keepwise.uk/library")
        XCTAssertFalse(pages.holds(account))
        pages.record([account, plan])
        XCTAssertTrue(pages.holds(account))
        XCTAssertTrue(pages.holds(plan))
        XCTAssertFalse(pages.holds(later), "a page opened after the change is the new adult's")
        XCTAssertFalse(pages.holds(nil))
        XCTAssertTrue(pages.holds(url: URL(string: "https://keepwise.uk/plan")))
        XCTAssertFalse(pages.holds(url: URL(string: "https://keepwise.uk/library")))
        XCTAssertTrue(pages.anyIn([later, plan]), "swiping stays off while any is left")
        XCTAssertFalse(pages.anyIn([later]))
        pages.record([])
        XCTAssertFalse(pages.holds(account))
    }

    func testSigningOutFromAProtectedPageRecordsItSoBackGoesHome() {
        // Adult A on /account signs out: a POST, then a redirect to Home. The account change runs while /account is
        // still the current entry; Home then pushes it into Back. accountChanged records back + current + forward.
        var pages = LastAccountPages<Page> { [$0.url] }
        let home = Page("https://keepwise.uk/")
        let account = Page("https://keepwise.uk/account")
        let back: [Page] = [home]
        let current: Page? = account
        pages.record(back + [current].compactMap { $0 } + [])
        // Back from the new Home lands on /account's entry: it is held, so the app goes to Home instead.
        XCTAssertTrue(pages.holds(account))
        XCTAssertTrue(pages.holds(url: URL(string: "https://keepwise.uk/account")))
    }

    func testThePreviewHostComesOnlyFromTheBuildsSite() {
        XCTAssertEqual(StoreRules.hosts(site: "https://keepwise.uk"), ["keepwise.uk", "www.keepwise.uk"])
        XCTAssertEqual(StoreRules.hosts(site: nil), ["keepwise.uk", "www.keepwise.uk"])
        XCTAssertEqual(StoreRules.hosts(site: "http://preview.example"), ["keepwise.uk", "www.keepwise.uk"])
        XCTAssertEqual(StoreRules.hosts(site: "https://Preview.Example"), ["keepwise.uk", "www.keepwise.uk", "preview.example"])
        // The cookie pick reads the production host (apex keepwise.uk), as the committed Info.plist says.
        XCTAssertEqual(URL(string: Bundle.main.object(forInfoDictionaryKey: "KWSite") as? String ?? "")?.host, "keepwise.uk")
    }
}

/// Q02 J01-8: shared text in ShareDelivery.
extension ShareDeliveryTests {
    /// Q02 J01-8: shared text goes the same way as a picture, to the checker opened with #share-text, never in the
    /// address; a page opened for a picture never gets it.
    func testTextIsDeliveredOnlyToTheCheckerOpenedForText() {
        let textPage = URL(string: "https://keepwise.uk/library/check#share-text")
        var d = ShareDelivery()
        d.wait(.text("Pay now", cut: true), expires: at(30), request: "r1")
        XCTAssertNil(d.jpeg)
        XCTAssertEqual(d.pageFinished(url: textPage, site: site, newestRequest: "r1", now: at(1)), .poll)
        XCTAssertEqual(d.tick(pageReady: true, url: checkerNoHash, site: site, newestRequest: "r1", now: at(2)),
                       .deliverText("Pay now", cut: true, cutoff: at(11)))
        XCTAssertFalse(d.isWaiting)

        var other = ShareDelivery()
        other.wait(.text("Pay now", cut: false), expires: at(30), request: "r1")
        XCTAssertEqual(other.pageFinished(url: checker, site: site, newestRequest: "r1", now: at(1)), .lost)
        var picture = waiting()
        XCTAssertEqual(picture.pageFinished(url: textPage, site: site, newestRequest: "r1", now: at(1)), .lost)
    }

    func testTextWaitsUpToTenMinutesFromItsRequestAndAPictureTwo() {
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: at(0), now: at(590), maxAge: ShareDelivery.Payload.text("x", cut: false).maxAge), at(600))
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: at(0), now: at(110), maxAge: ShareDelivery.Payload.image(picture).maxAge), at(120))
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: at(0), now: at(110)), at(120))
    }
}

/// Q02 J01-11: restarting the ready poll never cancels the waiting share's own expiry.
final class ShareTimersTests: XCTestCase {
    func timer() -> Timer { Timer(timeInterval: 60, repeats: false) { _ in } }

    func testPollingKeepsTheExpiry() throws {
        var timers = ShareTimers()
        let expiry = timer()
        timers.startExpiry(expiry)
        let first = timer()
        timers.startPoll(first)
        let second = timer()
        timers.startPoll(second)
        XCTAssertTrue(expiry.isValid, "the share's own expiry survives the poll starting and restarting")
        XCTAssertTrue(timers.expiry === expiry)
        XCTAssertFalse(first.isValid)
        XCTAssertTrue(second.isValid)
        timers.stopReadyPoll()
        XCTAssertTrue(expiry.isValid)
        XCTAssertNil(timers.readyPoll)
    }

    func testEndingTheShareStopsBothAndANewExpiryReplacesTheOld() {
        var timers = ShareTimers()
        let old = timer()
        timers.startExpiry(old)
        let new = timer()
        timers.startExpiry(new)
        XCTAssertFalse(old.isValid)
        let poll = timer()
        timers.startPoll(poll)
        timers.stopAll()
        XCTAssertFalse(new.isValid)
        XCTAssertFalse(poll.isValid)
        XCTAssertNil(timers.expiry)
        XCTAssertNil(timers.readyPoll)
    }
}

/// Q03 J01-7 (second reading): only the hand-over scripts' own "failed" answer shows the "couldn't check" note.
extension ShareDeliveryTests {
    func testOnlyAFailedAnswerReportsALostHandOver() {
        XCTAssertTrue(CheckerPage.handOverFailed("failed"))
        XCTAssertFalse(CheckerPage.handOverFailed("started"))
        XCTAssertFalse(CheckerPage.handOverFailed(nil))
        XCTAssertFalse(CheckerPage.handOverFailed(true))
        XCTAssertFalse(CheckerPage.handOverFailed(NSNull()))
        XCTAssertTrue(CheckerPage.stateProbe.contains("window.__kwShareState='reported'"))
        XCTAssertGreaterThan(CheckerPage.watchFor, 0.25 + 0.5)
    }

    /// Q03 J01-7 (second reading): a full page load while the page still has the hand-over is a failure.
    func testAPageLoadWhileTheHandOverWaitsEndsItWithTheNote() {
        let start = Date(timeIntervalSince1970: 1_800_000_000)
        var watch = HandOverWatch()
        XCTAssertEqual(watch.navigationStarted(), .stop, "nothing watched: a load is just a load")
        watch.start("A", until: start.addingTimeInterval(1.5))
        XCTAssertEqual(watch.answer("waiting", now: start), .keep)
        XCTAssertEqual(watch.answer(nil, now: start), .keep)
        XCTAssertEqual(watch.navigationStarted(), .note)
        XCTAssertNil(watch.request)
        XCTAssertEqual(watch.navigationStarted(), .stop, "reported once")
    }

    func testTheWatchEndsWhenThePageAnswers() {
        let start = Date(timeIntervalSince1970: 1_800_000_000)
        var watch = HandOverWatch()
        watch.start("A", until: start.addingTimeInterval(1.5))
        XCTAssertEqual(watch.answer("failed", now: start), .note)
        XCTAssertEqual(watch.answer("failed", now: start), .stop, "reported once")
        for done in ["delivered", "gave-up", "cancelled", "reported"] {
            watch.start("A", until: start.addingTimeInterval(1.5))
            XCTAssertEqual(watch.answer(done, now: start), .stop, done)
            XCTAssertEqual(watch.navigationStarted(), .stop, "a load after \(done) is not a failure")
        }
        watch.start("A", until: start.addingTimeInterval(1.5))
        XCTAssertEqual(watch.answer("waiting", now: start.addingTimeInterval(1.6)), .stop)
        watch.start("A", until: start.addingTimeInterval(1.5))
        watch.stop()
        XCTAssertEqual(watch.navigationStarted(), .stop, "stopped by a newer share or Home's own note")
    }

    /// Q03: text has its own "couldn't check" line, only while shares are open; pictures keep theirs.
    func testTheTextFailureNoteOnlyWhileSharesAreOpen() {
        XCTAssertEqual(CheckerPage.failureNote(text: true, sharesOpen: true), "share-text-failed")
        XCTAssertEqual(CheckerPage.failureNote(text: true, sharesOpen: false), "share-failed")
        XCTAssertEqual(CheckerPage.failureNote(text: false, sharesOpen: true), "share-failed")
        XCTAssertEqual(CheckerPage.failureNote(text: false, sharesOpen: false), "share-failed")
        XCTAssertTrue(ShareDelivery.Payload.text("hi", cut: false).isText)
        XCTAssertFalse(ShareDelivery.Payload.image(Data([1])).isText)
    }
}

/// Q03: leaving the checker before it is ready loses the share (dropped at once), and it is reported once, on the
/// next Home or return, only while it is still the newest request.
extension ShareDeliveryTests {
    func testANewerRequestStillDropsQuietlyButLeavingIsLost() {
        var newer = waiting(request: "A")
        XCTAssertEqual(newer.pageFinished(url: URL(string: "https://keepwise.uk/guides"), site: site, newestRequest: "B", now: at(1)), .dropped)
        var left = onPage(request: "A")
        XCTAssertEqual(left.tick(pageReady: false, url: URL(string: "https://keepwise.uk/guides"), site: site, newestRequest: "B", now: at(2)), .dropped)
        var gone = onPage(request: "A")
        XCTAssertEqual(gone.tick(pageReady: false, url: URL(string: "https://keepwise.uk/guides"), site: site, newestRequest: "A", now: at(2)), .lost)
        XCTAssertFalse(gone.isWaiting)
    }

    func testALostShareIsReportedOnceAndOnlyWhileNewest() {
        var lost = LostShare()
        XCTAssertNil(lost.take(newestRequest: "A"))
        lost.lost("A", text: true)
        XCTAssertEqual(lost.take(newestRequest: "A"), true)
        XCTAssertNil(lost.take(newestRequest: "A"), "once")
        lost.lost("A", text: false)
        XCTAssertNil(lost.take(newestRequest: "B"), "a newer share replaced it")
        XCTAssertNil(lost.take(newestRequest: "A"))
        lost.lost("A", text: false)
        XCTAssertEqual(lost.take(newestRequest: "A"), false)
    }

    /// Review of 1ff5cc40f (blocker): a share lost, then the account changes (StoreRulesPlugin.accountChanged calls
    /// dropWaitingShare). The lost share's "couldn't check" note must not show on the next account's Home.
    func testAnAccountChangeForgetsALostShareSoItsNoteNeverReachesTheNextAccount() {
        let bridge = KeepWiseBridgeViewController()
        bridge.lostShare.lost("A", text: false)
        bridge.dropWaitingShare()
        XCTAssertNil(bridge.lostShare.take(newestRequest: "A"), "no note for the next account, though A is still the newest request")
    }

    /// A picture dropped because the app went into the background: its note on the return never reaches an account
    /// that changed while away, and never replaces a share started since.
    func testThePictureDroppedWhileAwayIsNotedOnlyForTheSameAccountAndNewestShare() {
        let bridge = KeepWiseBridgeViewController()
        bridge.holdAwayNote("A")
        bridge.dropWaitingShare()
        XCTAssertNil(bridge.lostShare.take(newestRequest: "A"), "the account changed while away: no note")
        bridge.holdAwayNote("A")
        XCTAssertNil(bridge.lostShare.take(newestRequest: "B"), "a newer share started: it isn't replaced by the note")
        bridge.holdAwayNote("A")
        XCTAssertEqual(bridge.lostShare.take(newestRequest: "A"), false, "the same account, nothing newer: the note shows once")
        XCTAssertNil(bridge.lostShare.take(newestRequest: "A"))
        bridge.holdAwayNote(nil)
        XCTAssertNil(bridge.lostShare.take(newestRequest: nil))
    }

    func testOnlyThePlainHomeReportsIt() {
        let start = URL(string: "capacitor://localhost")!
        XCTAssertTrue(CheckerPage.isPlainHome(URL(string: "capacitor://localhost/index.html"), start: start))
        XCTAssertTrue(CheckerPage.isPlainHome(URL(string: "capacitor://localhost/"), start: start))
        XCTAssertFalse(CheckerPage.isPlainHome(URL(string: "capacitor://localhost/index.html#share-failed"), start: start))
        XCTAssertFalse(CheckerPage.isPlainHome(URL(string: "capacitor://localhost/check-in.html"), start: start))
        XCTAssertFalse(CheckerPage.isPlainHome(URL(string: "https://keepwise.uk/index.html"), start: start))
        XCTAssertFalse(CheckerPage.isPlainHome(nil, start: start))
    }
}

/// Dry run 28 Dec: the lock screen drew a Face ID face on every device, Touch ID iPhones and iPads included. The mark
/// now follows the device: Face ID, Touch ID or Optic ID, or a plain lock when there's no biometry set up.
final class LockGlyphTests: XCTestCase {
    func testEachBiometryHasItsOwnGlyph() {
        XCTAssertEqual(LockGlyph.kind(.faceID, usable: true), "face")
        XCTAssertEqual(LockGlyph.kind(.touchID, usable: true), "touch")
        XCTAssertEqual(LockGlyph.kind(.opticID, usable: true), "optic")
    }

    func testNoBiometryShowsThePlainLock() {
        XCTAssertEqual(LockGlyph.kind(.none, usable: true), "lock")
        XCTAssertEqual(LockGlyph.kind(.none, usable: false), "lock")
    }

    func testBiometryNotSetUpShowsThePlainLock() {
        // The passcode unlocks then, so no face or finger is drawn.
        for type in [LABiometryType.faceID, .touchID, .opticID] { XCTAssertEqual(LockGlyph.kind(type, usable: false), "lock") }
    }
}

/// Dry run 28 Dec: a share handed to the checker, then KeepWise closed (swiped away) before the checker had it, was
/// lost without a word. Between runs the app keeps only that a hand-over was under way: its request, whether it was
/// text, and when. Never what was shared, and nothing about the account.
final class LostAfterRestartTests: XCTestCase {
    private var defaults: UserDefaults!
    private var suite = ""

    override func setUp() {
        suite = "LostAfterRestartTests-" + UUID().uuidString
        defaults = UserDefaults(suiteName: suite)
    }

    override func tearDown() {
        defaults.removePersistentDomain(forName: suite)
    }

    func testAHandOverStillUnderWayAtTheNextStartIsReportedOnce() {
        let restart = LostAfterRestart(defaults: defaults)
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertEqual(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 160)?.text, true)
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertEqual(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 160)?.request, "A")
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 161), "once")
        restart.started("A", text: false, boot: "B1", at: 100)
        XCTAssertEqual(restart.takeLeftOver(newestRequest: nil, boot: "B1", at: 160)?.text, false)
    }

    func testAHandOverThatEndedLeavesNothing() {
        let restart = LostAfterRestart(defaults: defaults)
        restart.started("A", text: true, boot: "B1", at: 100)
        restart.ended()
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 100))
    }

    func testANewerShareAnotherBootOrAnHourLaterDropsIt() {
        let restart = LostAfterRestart(defaults: defaults)
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertNil(restart.takeLeftOver(newestRequest: "B", boot: "B1", at: 100), "a newer share started")
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 3701), "too old")
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: "B2", at: 101), "the phone restarted")
        restart.started("A", text: true, boot: nil, at: 100)
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: nil, at: 101), "no boot to compare")
        restart.started("A", text: true, boot: "B1", at: 100)
        XCTAssertNil(restart.takeLeftOver(newestRequest: "A", boot: "B1", at: 99), "earlier than it started")
    }

    func testOnlyTheRequestTheKindAndTheTimeAreKept() {
        LostAfterRestart(defaults: defaults).started("A", text: true, boot: "B1", at: 100)
        XCTAssertEqual(defaults.dictionaryRepresentation().keys.filter { $0.hasPrefix("kw.") }, [LostAfterRestart.key])
        XCTAssertEqual(defaults.string(forKey: LostAfterRestart.key), "A|1|B1|100.0")
        defaults.set("damaged", forKey: LostAfterRestart.key)
        XCTAssertNil(LostAfterRestart(defaults: defaults).takeLeftOver(newestRequest: "A", boot: "B1", at: 100))
    }

    /// Never to another account: an account that changed while the app was closed drops it (accountChanged calls
    /// dropWaitingShare during the first look at the sign-in cookies, before the note may show).
    func testAnAccountChangeDropsItSoItNeverReachesTheNextAccount() {
        let bridge = KeepWiseBridgeViewController()
        bridge.leftOver = ("A", true, 0)
        bridge.dropWaitingShare()
        XCTAssertNil(bridge.leftOver)
    }

    /// Review of 84b978eef: never over a page just opened (a widget's or a reminder's, or emergency help); it waits for
    /// the next plain Home.
    func testItWaitsForThePlainHome() {
        let bridge = KeepWiseBridgeViewController()
        bridge.rules.signIn = SignInWatch()
        _ = bridge.rules.signIn.changed(session: nil, renew: nil)
        XCTAssertTrue(bridge.rules.signIn.looked, "past the sign-in look, so only the page decides")
        bridge.leftOver = ("A", false, ShareClock.seconds())
        bridge.reportLeftOver(WKWebView())
        XCTAssertEqual(bridge.leftOver?.request, "A", "not on the plain Home: kept for later")
    }

    /// Review of 469140756: every case of what happens to a left-over now, the hour included when it waited.
    func testWhatHappensToALeftOverNow() {
        func now(looked: Bool = true, plainHome: Bool = true, newest: String? = nil, busy: Bool = false,
                 at: Double = 100) -> LeftOverNow {
            LeftOverNow.decide(looked: looked, plainHome: plainHome, request: "A", newest: newest, busy: busy,
                               started: 0, now: at)
        }
        XCTAssertEqual(now(), .report)
        XCTAssertEqual(now(newest: "A"), .report)
        XCTAssertEqual(now(looked: false), .wait)
        XCTAssertEqual(now(plainHome: false), .wait, "a page just opened: wait for the next plain Home")
        XCTAssertEqual(now(busy: true), .wait)
        XCTAssertEqual(now(newest: "B"), .drop, "a newer share")
        XCTAssertEqual(now(at: LostAfterRestart.maxAge), .report)
        XCTAssertEqual(now(at: LostAfterRestart.maxAge + 1), .drop, "waited past the hour")
        XCTAssertEqual(now(busy: true, at: LostAfterRestart.maxAge + 1), .drop)
    }

    func testItWaitsForTheFirstLookAtTheSignInCookies() {
        var watch = SignInWatch()
        XCTAssertFalse(watch.looked)
        _ = watch.changed(session: nil, renew: nil)
        XCTAssertTrue(watch.looked)
    }

    func testTheNoteStaysOffUntilItsWordsAreApproved() {
        XCTAssertFalse(ShareLostNote.approved)
        XCTAssertEqual(ShareLostNote.note, "share-lost")
    }
}
