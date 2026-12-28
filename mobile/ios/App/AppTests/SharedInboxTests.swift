import XCTest
import ImageIO
import UIKit
@testable import App

/// S5: what the share extension leaves for the app is read once, only by the newest request, and never too late.
final class SharedInboxTests: XCTestCase {
    var dir: URL!

    override func setUp() {
        super.setUp()
        dir = FileManager.default.temporaryDirectory.appendingPathComponent("kw-share-\(UUID().uuidString)", isDirectory: true)
        ShareStore.directoryOverride = dir
    }

    override func tearDown() {
        ShareStore.directoryOverride = nil
        try? FileManager.default.removeItem(at: dir)
        super.tearDown()
    }

    func files() -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []).sorted()
    }

    func age(_ name: String, by seconds: TimeInterval) throws {
        try FileManager.default.setAttributes([.modificationDate: Date().addingTimeInterval(-seconds)],
                                              ofItemAtPath: dir.appendingPathComponent(name).path)
    }

    func testOnlyExactWakeURL() throws {
        XCTAssertTrue(SharedInbox.isWakeURL(try XCTUnwrap(URL(string: "keepwise://check"))))
        for value in ["keepwise://check/", "keepwise://check/path", "keepwise://check?text=x",
                      "keepwise://check#x", "keepwise://check:123", "keepwise://user@check",
                      "keepwise://other", "https://check", "keepwise://check?", "keepwise://check#"] {
            XCTAssertFalse(SharedInbox.isWakeURL(try XCTUnwrap(URL(string: value))), value)
        }
    }

    func testRequests() {
        XCTAssertNil(ShareRequest.current())
        let first = ShareRequest.begin()
        XCTAssertTrue(ShareRequest.isCurrent(first))
        let second = ShareRequest.begin()
        XCTAssertNotEqual(first, second)
        XCTAssertFalse(ShareRequest.isCurrent(first))
        XCTAssertEqual(ShareRequest.current()?.id, second)
        XCTAssertLessThan(abs(ShareRequest.startedAt()!.timeIntervalSinceNow), 5)
    }

    func testForegroundFailureWithSurvivingMarkerDropsWaitingPicture() throws {
        let a = ShareRequest.begin()
        let marker = dir.appendingPathComponent("share-request")
        let original = try Data(contentsOf: marker)
        let site = "https://keepwise.uk"
        let page = URL(string: site + "/library/check")
        let now = Date()
        var delivery = ShareDelivery()
        delivery.wait(jpeg: Data([1]), expires: now.addingTimeInterval(30), request: a)
        XCTAssertEqual(delivery.checkerAlreadyOpen(newestRequest: ShareRequest.current()?.id, now: now), .poll)

        // Split View: no background transition, resume, or successful extension wake-up.
        // Forbid both replacement and unlink, while keeping A's marker readable.
        let fm = FileManager.default
        try fm.setAttributes([.posixPermissions: 0o444], ofItemAtPath: marker.path)
        try fm.setAttributes([.posixPermissions: 0o555], ofItemAtPath: dir.path)
        defer { try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: dir.path) }
        let b = ShareRequest.begin()
        XCTAssertEqual(try Data(contentsOf: marker), original)
        XCTAssertFalse(ShareRequest.isCurrent(b))
        XCTAssertEqual(delivery.tick(pageReady: true, url: page, site: site,
                                     newestRequest: ShareRequest.current()?.id, now: now), .dropped)
        XCTAssertFalse(delivery.isWaiting)
        XCTAssertFalse(ShareRequest.isCurrent(a))
        XCTAssertEqual(delivery.tick(pageReady: true, url: page, site: site,
                                     newestRequest: ShareRequest.current()?.id, now: now), .nothing)

        try fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: dir.path)
        let c = ShareRequest.begin()
        XCTAssertTrue(ShareRequest.isCurrent(c))
    }

    func testTextIsTakenOnceWithItsRequestAndCutFlag() throws {
        XCTAssertTrue(SharedInbox.put(String(repeating: "x", count: 4500), request: "r1"))
        let taken = try XCTUnwrap(SharedInbox.take())
        XCTAssertEqual(taken.text.utf16.count, 4000)
        XCTAssertTrue(taken.cut)
        XCTAssertEqual(taken.request, "r1")
        XCTAssertNil(SharedInbox.take())
        XCTAssertEqual(files(), [])
    }

    func testCleanNeverSplitsAnEmoji() {
        let text = String(repeating: "a", count: 3999) + "😀"
        XCTAssertEqual(SharedInbox.clean(text), String(repeating: "a", count: 3999))
        XCTAssertNil(SharedInbox.clean(" \u{0} \n"))
    }

    func testOldTextIsDropped() throws {
        SharedInbox.put("hello", request: "r1")
        try age("share-inbox.json", by: 11 * 60)
        SharedInbox.dropIfStale()
        XCTAssertNil(SharedInbox.take())
        XCTAssertEqual(files(), [])
    }

    func testFreshTextSurvivesTheStaleSweepAndCrashLeftoversGo() throws {
        SharedInbox.put("hello", request: "r1")
        FileManager.default.createFile(atPath: dir.appendingPathComponent("claimed-ABC-share-inbox.json").path, contents: Data("x".utf8))
        SharedInbox.dropIfStale()
        XCTAssertEqual(files(), ["share-inbox.json"])
        XCTAssertEqual(SharedInbox.take()?.text, "hello")
    }

    func testPictureIsTakenOnceWithItsRequest() throws {
        let jpeg = Data([0xFF, 0xD8, 0x0A, 0xFF, 0xD9])  // contains a newline byte on purpose
        XCTAssertTrue(SharedImageInbox.put(jpeg, request: "r7"))
        guard case .fresh(let got, let request)? = SharedImageInbox.take() else { return XCTFail("no picture") }
        XCTAssertEqual(got, jpeg)
        XCTAssertEqual(request, "r7")
        XCTAssertNil(SharedImageInbox.take())
        XCTAssertEqual(files(), [])
    }

    func testOldPictureIsUnusableAndDeleted() throws {
        SharedImageInbox.put(Data([1, 2, 3]), request: "r1")
        try age("share-image.jpg", by: 3 * 60)
        guard case .unusable? = SharedImageInbox.take() else { return XCTFail("expected unusable") }
        XCTAssertEqual(files(), [])
    }

    func testUntaggedPictureIsUnusable() throws {
        _ = try XCTUnwrap(ShareStore.directory)  // makes the temporary folder
        FileManager.default.createFile(atPath: dir.appendingPathComponent("share-image.jpg").path, contents: Data([0xFF, 0xD8]))
        guard case .unusable? = SharedImageInbox.take() else { return XCTFail("expected unusable") }
    }

    func testOneShareReplacesTheOther() throws {
        SharedImageInbox.put(Data([1]), request: "r1")
        SharedInbox.put("text", request: "r2")
        XCTAssertNil(SharedImageInbox.take())
        SharedImageInbox.put(Data([1]), request: "r3")
        XCTAssertNil(SharedInbox.take())
    }

    func testRefusesEmptyOrOversizePictures() {
        XCTAssertFalse(SharedImageInbox.put(Data(), request: "r1"))
        XCTAssertFalse(SharedImageInbox.put(Data(count: SharedImageInbox.maxBytes + 1), request: "r1"))
    }

    // MARK: shrinking (sized in pixels, so a Retina screenshot keeps its small text)

    func pixels(_ jpeg: Data?) throws -> (Int, Int) {
        let data = try XCTUnwrap(jpeg)
        let source = try XCTUnwrap(CGImageSourceCreateWithData(data as CFData, nil))
        let image = try XCTUnwrap(CGImageSourceCreateImageAtIndex(source, 0, nil))
        return (image.width, image.height)
    }

    func image(points: CGSize, scale: CGFloat) -> UIImage {
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = scale
        return UIGraphicsImageRenderer(size: points, format: format).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: points))
        }
    }

    func testRetinaScreenshotIsSizedInPixels() throws {
        let shot = image(points: CGSize(width: 393, height: 852), scale: 3)  // 1179 × 2556 px
        let (w, h) = try pixels(SharedImageInbox.shrink(image: shot))
        XCTAssertEqual(h, 2000)
        XCTAssertEqual(w, 923)
    }

    func testSmallPictureKeepsItsSize() throws {
        let (w, h) = try pixels(SharedImageInbox.shrink(image: image(points: CGSize(width: 300, height: 200), scale: 2)))
        XCTAssertEqual(w, 600)
        XCTAssertEqual(h, 400)
    }

    func testDataShrinkKeepsLongestSideAt2000() throws {
        let big = try XCTUnwrap(image(points: CGSize(width: 4000, height: 1000), scale: 1).jpegData(compressionQuality: 0.5))
        let (w, h) = try pixels(SharedImageInbox.shrink(data: big))
        XCTAssertEqual(w, 2000)
        XCTAssertEqual(h, 500)
        XCTAssertNil(SharedImageInbox.shrink(data: Data("not a picture".utf8)))
    }
}

extension SharedInboxTests {
    /// Astra B1: an old picture is reported as unusable by take(), and the later sweep only clears crash leftovers.
    func testSweepAfterTakeLeavesNothingAndReportsFirst() throws {
        SharedImageInbox.put(Data([1, 2, 3]), request: "r1")
        try age("share-image.jpg", by: 11 * 60)
        guard case .unusable? = SharedImageInbox.take() else { return XCTFail("an 11-minute-old picture must be reported") }
        SharedImageInbox.dropIfStale()
        XCTAssertEqual(files(), [])
    }
}

/// Q02 J01-9 to J01-12: the share lock, collecting text, and elapsed-time freshness.
extension SharedInboxTests {
    func writeText(at: Double, elapsedAt: Double, boot: String?) throws {
        _ = try XCTUnwrap(ShareStore.directory)
        var record: [String: Any] = ["text": "hello", "cut": false, "request": "r1", "at": at, "elapsedAt": elapsedAt]
        if let boot { record["boot"] = boot }
        try JSONSerialization.data(withJSONObject: record).write(to: dir.appendingPathComponent("share-inbox.json"))
    }

    func testTheElapsedClockHasABootId() {
        XCTAssertNotNil(ShareClock.boot)
        XCTAssertNil(ShareClock.elapsed(boot: "another-boot", at: ShareClock.seconds()))
        XCTAssertNil(ShareClock.elapsed(boot: ShareClock.boot, at: ShareClock.seconds() + 60))
        XCTAssertNotNil(ShareClock.elapsed(boot: ShareClock.boot, at: ShareClock.seconds() - 1))
    }

    /// J01-12: moving the clock back can't revive old text: future-dated, from another boot, or old by elapsed time.
    func testTextIsFreshOnlyByElapsedTimeAndNeverFromTheFuture() throws {
        let now = Date().timeIntervalSince1970
        try writeText(at: now + 3600, elapsedAt: ShareClock.seconds(), boot: ShareClock.boot)
        XCTAssertNil(SharedInbox.take(), "dated in the future")
        try writeText(at: now, elapsedAt: ShareClock.seconds() - 11 * 60, boot: ShareClock.boot)
        XCTAssertNil(SharedInbox.take(), "11 minutes old by elapsed time, though the clock says now")
        try writeText(at: now, elapsedAt: ShareClock.seconds(), boot: "another-boot")
        XCTAssertNil(SharedInbox.take(), "from another boot")
        try writeText(at: now, elapsedAt: ShareClock.seconds(), boot: nil)
        XCTAssertNil(SharedInbox.take(), "no boot recorded")
        try writeText(at: now - 5, elapsedAt: ShareClock.seconds() - 5, boot: ShareClock.boot)
        XCTAssertEqual(SharedInbox.take()?.text, "hello")
        XCTAssertEqual(files(), [])
    }

    func testFutureDatedFilesAreNeverFresh() throws {
        SharedInbox.put("hello", request: "r1")
        try age("share-inbox.json", by: -3600)
        SharedInbox.dropIfStale()
        XCTAssertEqual(files(), [])
        SharedImageInbox.put(Data([1, 2, 3]), request: "r1")
        try age("share-image.jpg", by: -3600)
        guard case .unusable? = SharedImageInbox.take() else { return XCTFail("a picture dated in the future is unusable") }
    }

    func testARequestFromAnotherBootOrTheFutureIsNotCurrent() throws {
        let a = ShareRequest.begin()
        XCTAssertLessThan(try XCTUnwrap(ShareRequest.current()).elapsed, 5)
        let marker = dir.appendingPathComponent("share-request")
        try Data("\(a)\n\(Date().timeIntervalSince1970)\nanother-boot\n\(ShareClock.seconds())".utf8).write(to: marker)
        XCTAssertNil(ShareRequest.current())
        try Data("\(a)\n\(Date().timeIntervalSince1970 + 3600)\n\(ShareClock.boot ?? "-")\n\(ShareClock.seconds())".utf8).write(to: marker)
        XCTAssertNil(ShareRequest.current())
    }

    /// J01-9 (Astra): both changing the owner marker and removing the old request fail. The old pair must not stay
    /// current, so nothing earlier can be delivered.
    func testAFailedReplacementNeverLeavesTheOldRequestCurrent() throws {
        let a = ShareRequest.begin()
        XCTAssertTrue(ShareRequest.isCurrent(a))
        let fm = FileManager.default
        for name in ["share-request", "share-owner"] {
            try fm.setAttributes([.posixPermissions: 0o444], ofItemAtPath: dir.appendingPathComponent(name).path)
        }
        try fm.setAttributes([.posixPermissions: 0o555], ofItemAtPath: dir.path)
        defer { try? fm.setAttributes([.posixPermissions: 0o700], ofItemAtPath: dir.path) }
        let b = ShareRequest.begin()
        XCTAssertFalse(ShareRequest.isCurrent(a))
        XCTAssertFalse(ShareRequest.isCurrent(b))
        XCTAssertNil(ShareRequest.current())
    }

    /// J01-9: an older extension that finishes reading late can't save over a newer request's result, or drop it.
    func testOnlyTheNewestRequestCanPublish() {
        let a = ShareRequest.begin()
        let b = ShareRequest.begin()
        XCTAssertTrue(ShareRequest.publish(b) { SharedInbox.put("newest", request: b) })
        XCTAssertFalse(ShareRequest.publish(a) { SharedImageInbox.put(Data([1]), request: a) })
        XCTAssertNil(SharedImageInbox.take())
        XCTAssertEqual(SharedInbox.take()?.text, "newest")
        // Starting a request clears what an earlier one left.
        XCTAssertTrue(ShareRequest.publish(b) { SharedInbox.put("left over", request: b) })
        _ = ShareRequest.begin()
        XCTAssertNil(SharedInbox.take())
    }

    func testTheLockIsReentrantAndReleased() {
        XCTAssertEqual(ShareLock.run { ShareLock.run { 1 } ?? 0 }, 1)
        XCTAssertEqual(ShareLock.run { 2 }, 2)
    }

    /// J01-10: a message and its link both arrive, once each.
    func testTextAndLinksAreCollectedSeparatelyThenDeduplicated() {
        XCTAssertEqual(ShareText.combine(texts: ["Pay £200 today or else"], links: ["https://pay.example/x"]),
                       "Pay £200 today or else\nhttps://pay.example/x")
        XCTAssertEqual(ShareText.combine(texts: ["Pay here https://pay.example/x", " Pay here https://pay.example/x "],
                                         links: ["https://pay.example/x"]),
                       "Pay here https://pay.example/x")
        XCTAssertEqual(ShareText.combine(texts: [], links: ["https://a.example", "https://a.example"]), "https://a.example")
        XCTAssertEqual(ShareText.combine(texts: ["  "], links: []), "")
    }
}

/// Both targets compile SharedInbox. Check every shipped bundle for ITMS-91053.
final class PrivacyManifestTests: XCTestCase {
    func testBothBundlesShipPrivacyManifests() throws {
        let app = Bundle.main
        let live = try XCTUnwrap(app.object(forInfoDictionaryKey: "KWCheckerLive") as? Bool)
        let extensionURL = app.bundleURL.appendingPathComponent("PlugIns/CheckThis.appex")
        XCTAssertEqual(FileManager.default.fileExists(atPath: extensionURL.path), live)
        var bundles = [app]
        if live {
            let checkThis = try XCTUnwrap(Bundle(url: extensionURL))
            XCTAssertEqual(checkThis.object(forInfoDictionaryKey: "KWCheckerLive") as? Bool, true)
            bundles.append(checkThis)
        }
        for bundle in bundles {
            let url = try XCTUnwrap(bundle.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"))
            let data = try Data(contentsOf: url)
            let plist = try PropertyListSerialization.propertyList(from: data, format: nil)
            let manifest = try XCTUnwrap(plist as? [String: Any])
            XCTAssertEqual(manifest["NSPrivacyTracking"] as? Bool, false)
            let apis = try XCTUnwrap(manifest["NSPrivacyAccessedAPITypes"] as? [[String: Any]])
            XCTAssertTrue(apis.contains { $0["NSPrivacyAccessedAPIType"] as? String == "NSPrivacyAccessedAPICategoryFileTimestamp" })
        }
    }
}
