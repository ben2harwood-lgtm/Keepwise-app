import XCTest
@testable import App

/// S3: a shared picture reaches only the checker page opened for it, once, in time, and only for the newest share.
final class ShareDeliveryTests: XCTestCase {
    let site = "https://keepwise.uk"
    let checker = URL(string: "https://keepwise.uk/library/check#share-image")
    let start = Date(timeIntervalSince1970: 1_800_000_000)

    func waiting(request: String = "r1", expires: Date? = nil) -> ShareDelivery {
        var d = ShareDelivery()
        d.wait(script: "hand-over", expires: expires ?? start.addingTimeInterval(30), request: request)
        return d
    }

    func testDeliversOnceToTheCheckerInTime() {
        var d = waiting()
        XCTAssertTrue(d.isWaiting)
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: start.addingTimeInterval(5)), .deliver("hand-over"))
        XCTAssertFalse(d.isWaiting)
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: start.addingTimeInterval(6)), .nothing)
    }

    func testAnyOtherPageDropsIt() {
        for other in ["https://keepwise.uk/library/check", "https://keepwise.uk/", "https://evil.example/library/check#share-image",
                      "http://keepwise.uk/library/check#share-image", "https://keepwise.uk:8443/library/check#share-image",
                      "https://keepwise.uk/library/check/x#share-image"] {
            var d = waiting()
            XCTAssertEqual(d.pageFinished(url: URL(string: other), site: site, newestRequest: "r1", now: start), .dropped, other)
            XCTAssertFalse(d.isWaiting)
        }
        var d = waiting()
        XCTAssertEqual(d.pageFinished(url: nil, site: site, newestRequest: "r1", now: start), .dropped)
    }

    func testANewerRequestDropsIt() {
        var d = waiting(request: "r1")
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r2", now: start), .dropped)
        var gone = waiting(request: "r1")
        XCTAssertEqual(gone.pageFinished(url: checker, site: site, newestRequest: nil, now: start), .dropped)
    }

    func testLateIsReportedNotDelivered() {
        var d = waiting()
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: start.addingTimeInterval(31)), .failed)
        XCTAssertFalse(d.isWaiting)
    }

    func testResumeAfterTheDeadlineFails() {
        var d = waiting()
        XCTAssertEqual(d.resumed(now: start.addingTimeInterval(10)), .nothing)
        XCTAssertTrue(d.isWaiting)
        XCTAssertEqual(d.resumed(now: start.addingTimeInterval(31)), .failed)
        XCTAssertFalse(d.isWaiting)
        XCTAssertEqual(d.resumed(now: start.addingTimeInterval(32)), .nothing)
    }

    func testCancel() {
        var d = waiting()
        d.cancel()
        XCTAssertEqual(d.pageFinished(url: checker, site: site, newestRequest: "r1", now: start), .nothing)
    }

    func testDeadlineIs30SecondsButNeverPastTwoMinutesFromTheRequest() {
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: start, now: start.addingTimeInterval(10)), start.addingTimeInterval(40))
        XCTAssertEqual(ShareDelivery.deadline(requestStarted: start, now: start.addingTimeInterval(100)), start.addingTimeInterval(120))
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

    func testCheckURLMatchesEncodeURIComponentAndMarksCuts() {
        XCTAssertEqual(ShareLink.checkURL(site: "https://keepwise.uk", text: " Pay £5 now! ")?.absoluteString,
                       "https://keepwise.uk/library/check#share=Pay%20%C2%A35%20now!")
        let long = String(repeating: "a", count: 4001)
        let url = ShareLink.checkURL(site: "https://keepwise.uk", text: long)?.absoluteString ?? ""
        XCTAssertTrue(url.hasSuffix("&cut=1"))
        XCTAssertEqual(url.count, "https://keepwise.uk/library/check#share=".count + 4000 + "&cut=1".count)
        XCTAssertNil(ShareLink.checkURL(site: "https://keepwise.uk", text: "  \n "))
    }

    func testStoreRulesBlockBuying() {
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/checkout")))
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://keepwise.uk/library/../Pricing/")))
        XCTAssertTrue(StoreRules.isBlocked(URL(string: "https://checkout.stripe.com/x")))
        XCTAssertFalse(StoreRules.isBlocked(URL(string: "https://keepwise.uk/library/check")))
    }
}
