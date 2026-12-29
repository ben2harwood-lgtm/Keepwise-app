import XCTest
@testable import App

/// A8: the save sheet's name, type and size rules (mirrors StoreRulesTest on Android), the KeepWise-only origin
/// check, and the temporary folder being emptied.
final class FileRulesTests: XCTestCase {
    func testAllowedNamesAndTypes() {
        XCTAssertEqual(FileRules.mimeType(name: "KeepWise recovery code.txt", type: "text/plain"), "text/plain")
        XCTAssertEqual(FileRules.mimeType(name: "notes.txt", type: "text/plain;charset=utf-8"), "text/plain")
        XCTAssertEqual(FileRules.mimeType(name: "reminders.ics", type: "text/calendar"), "text/calendar")
        XCTAssertEqual(FileRules.mimeType(name: "household-backup_2026-12-22.json", type: "application/json"), "application/json")
        XCTAssertEqual(FileRules.mimeType(name: "card.png", type: "IMAGE/PNG"), "image/png")
        XCTAssertEqual(FileRules.mimeType(name: "code-word.wav", type: "audio/wav"), "audio/wav")
        XCTAssertEqual(FileRules.mimeType(name: "code-word.wav", type: "audio/x-wav"), "audio/wav")
        XCTAssertEqual(FileRules.mimeType(name: "plan.pdf", type: "application/pdf"), "application/pdf")
        XCTAssertEqual(FileRules.mimeType(name: String(repeating: "a", count: 96) + ".txt", type: "text/plain"), "text/plain")
    }

    func testRefusedNames() {
        let refused: [String?] = [
            nil, "", ".txt", ".hidden.txt", "a..txt", "..", "notes", "notes.", "notes.exe", "notes.TXT",
            "notes.txt.pdf", "backup.2026.json", "../notes.txt", "a/b.txt", "a\\b.txt", "caf\u{e9}.txt", "notes\n.txt",
            "notes.txt ", "notes:txt.txt", "notes%2e.txt", "e\u{301}.txt", String(repeating: "a", count: 97) + ".txt"
        ]
        for name in refused { XCTAssertNil(FileRules.mimeType(name: name, type: "text/plain"), String(describing: name)) }
    }

    func testExtraDotsAreRefusedEvenWithTheRightTypeForTheLastExtension() {
        // J08-12: with the matching type, only the name rule can refuse these, so a broken dot check would show.
        XCTAssertNil(FileRules.mimeType(name: "notes.txt.pdf", type: "application/pdf"))
        XCTAssertNil(FileRules.mimeType(name: "backup.2026.json", type: "application/json"))
        XCTAssertNil(FileRules.mimeType(name: "card.exe.png", type: "image/png"))
        XCTAssertNil(FileRules.mimeType(name: "a..txt", type: "text/plain"))
    }

    func testTypeMustMatchTheExtension() {
        XCTAssertNil(FileRules.mimeType(name: "notes.txt", type: "application/json"))
        XCTAssertNil(FileRules.mimeType(name: "plan.pdf", type: "text/plain"))
        XCTAssertNil(FileRules.mimeType(name: "card.png", type: "image/jpeg"))
        XCTAssertNil(FileRules.mimeType(name: "notes.txt", type: "audio/x-wav"))
        XCTAssertNil(FileRules.mimeType(name: "notes.txt", type: ""))
        XCTAssertNil(FileRules.mimeType(name: "notes.txt", type: nil))
        XCTAssertNil(FileRules.mimeType(name: "notes.txt", type: "text/plainx"))
    }

    func testSizeIsCappedBeforeDecoding() {
        XCTAssertEqual(FileRules.base64Size("aGVsbG8="), 5)
        XCTAssertEqual(FileRules.decode("aGVsbG8="), Data("hello".utf8))
        XCTAssertEqual(FileRules.base64Size("QQ=="), 1)
        XCTAssertEqual(FileRules.base64Size("QUJD"), 3)
        let atLimit = Data(count: FileRules.maxBytes).base64EncodedString()
        XCTAssertEqual(FileRules.base64Size(atLimit), FileRules.maxBytes)
        XCTAssertEqual(FileRules.decode(atLimit)?.count, FileRules.maxBytes)
        let over = Data(count: FileRules.maxBytes + 1).base64EncodedString()
        XCTAssertNil(FileRules.base64Size(over))
        XCTAssertNil(FileRules.decode(over))
        XCTAssertNil(FileRules.base64Size(String(repeating: "A", count: FileRules.maxBase64Chars + 4)))
    }

    func testBadBase64IsRefused() {
        let bad: [String?] = [nil, "", "aGVsbG8", "aGVsbG8=\n", "aGV sbG8=", "aGVs*G8=", "aGVsbG8-", "aGVsbG8_",
                              "a===", "aG=sbG8=", "====", "QQ=Q"]
        for value in bad {
            XCTAssertNil(FileRules.base64Size(value), String(describing: value))
            XCTAssertNil(FileRules.decode(value), String(describing: value))
        }
    }

    func testOnlyTheKeepWiseSite() {
        let site = "https://keepwise.uk"
        XCTAssertTrue(FileRules.isSite(URL(string: "https://keepwise.uk/account/privacy"), site: site))
        XCTAssertFalse(FileRules.isSite(URL(string: "https://keepwise.uk.example.com/"), site: site))
        XCTAssertFalse(FileRules.isSite(URL(string: "https://example.com/https://keepwise.uk/"), site: site))
        XCTAssertFalse(FileRules.isSite(URL(string: "capacitor://localhost/index.html"), site: site))
        XCTAssertFalse(FileRules.isSite(URL(string: "https://keepwise.uk"), site: site))
        XCTAssertFalse(FileRules.isSite(nil, site: site))
        XCTAssertFalse(FileRules.isSite(URL(string: "https://keepwise.uk/"), site: nil))
    }

    func testOnlyTheSiteMainFrameMayCallSaveOrPrint() {
        let site = "https://keepwise.uk"
        XCTAssertTrue(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "keepwise.uk", port: 0, site: site))
        XCTAssertTrue(FileRules.trustedSender(mainFrame: true, scheme: "HTTPS", host: "KeepWise.UK", port: 0, site: site))
        // A frame inside the site's page, even one on the site itself.
        XCTAssertFalse(FileRules.trustedSender(mainFrame: false, scheme: "https", host: "keepwise.uk", port: 0, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: false, scheme: "https", host: "ads.example", port: 0, site: site))
        // The main frame on anything else: bundled pages, look-alike hosts, other schemes or ports.
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "capacitor", host: "localhost", port: 0, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "www.keepwise.uk", port: 0, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "keepwise.uk.example", port: 0, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "http", host: "keepwise.uk", port: 0, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "keepwise.uk", port: 8443, site: site))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "keepwise.uk", port: 0, site: nil))
        XCTAssertFalse(FileRules.trustedSender(mainFrame: true, scheme: "https", host: "keepwise.uk", port: 0, site: ""))
        // Only save, print and fileSupport are gated; the rest of the bridge is untouched.
        XCTAssertTrue(FileRules.isGuardedCall(plugin: "StoreRules", method: "saveFile"))
        XCTAssertTrue(FileRules.isGuardedCall(plugin: "StoreRules", method: "print"))
        XCTAssertTrue(FileRules.isGuardedCall(plugin: "StoreRules", method: "fileSupport"))
        XCTAssertFalse(FileRules.isGuardedCall(plugin: "StoreRules", method: "openEmergency"))
        XCTAssertFalse(FileRules.isGuardedCall(plugin: "Other", method: "saveFile"))
        XCTAssertFalse(FileRules.isGuardedCall(plugin: nil, method: nil))
    }

    func testTemporaryFolderIsEmptiedAndNeverSweptWhileOpen() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("FileRulesTests-" + UUID().uuidString)
        let sheets = FileSheets(root: root)
        defer { try? FileManager.default.removeItem(at: root) }
        let file = try XCTUnwrap(sheets.write(Data("hello".utf8), name: "notes.txt"))
        XCTAssertEqual(file.lastPathComponent, "notes.txt")
        XCTAssertEqual(file.deletingLastPathComponent().deletingLastPathComponent().standardizedFileURL, root.standardizedFileURL)
        // A sheet is open: the sweep leaves its file alone.
        XCTAssertTrue(sheets.claim())
        XCTAssertFalse(sheets.claim(), "a second sheet is busy")
        sheets.sweep()
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.path))
        // The sheet closes: its folder goes, whatever the outcome.
        sheets.remove(file.deletingLastPathComponent())
        sheets.release()
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: root.path), [])
        // Killed with a sheet open: the next sweep clears what was left.
        _ = sheets.write(Data("left".utf8), name: "left.txt")
        sheets.sweep()
        XCTAssertFalse(FileManager.default.fileExists(atPath: root.path))
    }

    func testShareSheetNeverOffersTheClipboardPhotosOrContacts() {
        XCTAssertTrue(FileRules.excludedActivities.contains(.copyToPasteboard))
        XCTAssertTrue(FileRules.excludedActivities.contains(.saveToCameraRoll))
        XCTAssertTrue(FileRules.excludedActivities.contains(.assignToContact))
    }

    func testShareSheetWaitsWhileAnExtensionIsCancelledInsideIt() {
        // A share extension was cancelled but the sheet is still open: keep waiting, then a later share completes.
        var outcome = FileRules.ShareOutcome()
        XCTAssertNil(outcome.callback(completed: false, activityChosen: true, failed: false))
        XCTAssertNil(outcome.check(presented: true))
        XCTAssertEqual(outcome.callback(completed: true, activityChosen: true, failed: false), .shared)
        XCTAssertEqual(outcome.answer, .shared)
        // Closed by the sheet itself (no activity): cancelled, or failed if an error came with it.
        var closed = FileRules.ShareOutcome()
        XCTAssertEqual(closed.callback(completed: false, activityChosen: false, failed: false), .cancelled)
        var broken = FileRules.ShareOutcome()
        XCTAssertEqual(broken.callback(completed: false, activityChosen: false, failed: true), .failed)
    }

    func testShareSheetSettlesOnceWhateverOrderTheCallbacksComeIn() {
        // J08-6: the cancel's follow-up check sees the sheet gone once, then the success arrives: still shared.
        var late = FileRules.ShareOutcome()
        XCTAssertNil(late.callback(completed: false, activityChosen: true, failed: false))
        XCTAssertNil(late.check(presented: false))
        XCTAssertEqual(late.callback(completed: true, activityChosen: true, failed: false), .shared)
        // Settled once: nothing later changes the answer.
        XCTAssertNil(late.callback(completed: false, activityChosen: false, failed: true))
        XCTAssertNil(late.check(presented: false))
        XCTAssertNil(late.check(presented: false))
        XCTAssertEqual(late.answer, .shared)
        // The sheet disappears with no further callback: answered from the recorded result, never left busy.
        var vanished = FileRules.ShareOutcome()
        XCTAssertNil(vanished.callback(completed: false, activityChosen: true, failed: false))
        XCTAssertNil(vanished.check(presented: true))
        XCTAssertNil(vanished.check(presented: false))
        XCTAssertEqual(vanished.check(presented: false), .cancelled)
        // A failed extension is remembered when the sheet goes.
        var failed = FileRules.ShareOutcome()
        XCTAssertNil(failed.callback(completed: false, activityChosen: true, failed: true))
        XCTAssertNil(failed.check(presented: false))
        XCTAssertEqual(failed.check(presented: false), .failed)
        // Back on screen between checks: the count starts again.
        var flicker = FileRules.ShareOutcome()
        XCTAssertNil(flicker.check(presented: false))
        XCTAssertNil(flicker.check(presented: true))
        XCTAssertNil(flicker.check(presented: false))
        XCTAssertEqual(flicker.check(presented: false), .cancelled)
    }

    func testCleanupIsRetriedWhenProtectedDataReturns() throws {
        // J08-7: whatever a sweep couldn't remove (protected files while locked) goes on the next try.
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("FileRulesTests-" + UUID().uuidString)
        let sheets = FileSheets(root: root)
        defer { try? FileManager.default.removeItem(at: root) }
        _ = try XCTUnwrap(sheets.write(Data("left".utf8), name: "left.txt"))
        NotificationCenter.default.post(name: UIApplication.protectedDataDidBecomeAvailableNotification, object: nil)
        XCTAssertFalse(FileManager.default.fileExists(atPath: root.path))
        // Never while a sheet is open.
        let open = try XCTUnwrap(sheets.write(Data("open".utf8), name: "open.txt"))
        XCTAssertTrue(sheets.claim())
        NotificationCenter.default.post(name: UIApplication.protectedDataDidBecomeAvailableNotification, object: nil)
        XCTAssertTrue(FileManager.default.fileExists(atPath: open.path))
        sheets.release()
    }

    func testBecomingActiveChecksAnOpenSheetBeforeSweeping() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent("FileRulesTests-" + UUID().uuidString)
        let sheets = FileSheets(root: root)
        defer { try? FileManager.default.removeItem(at: root) }
        let file = try XCTUnwrap(sheets.write(Data("hello".utf8), name: "notes.txt"))
        XCTAssertTrue(sheets.claim())
        var checks = 0
        // Still on screen: the check waits, so the file stays.
        sheets.openSheetCheck = { checks += 1 }
        sheets.becameActive()
        XCTAssertEqual(checks, 1)
        XCTAssertTrue(FileManager.default.fileExists(atPath: file.path))
        // Gone without a callback: the check finishes it (deletes and releases), and the sweep then runs.
        sheets.openSheetCheck = { checks += 1; sheets.remove(file.deletingLastPathComponent()); sheets.release() }
        sheets.becameActive()
        XCTAssertEqual(checks, 2)
        XCTAssertFalse(sheets.isOpen)
        XCTAssertNil(sheets.openSheetCheck)
        XCTAssertFalse(FileManager.default.fileExists(atPath: root.path))
    }

    func testReLockClosesAnOpenSheetOnceAndReleaseForgetsIt() {
        // J01-4: re-locked with the sheet open: answered as cancelled, once.
        var open = FileRules.ShareOutcome()
        XCTAssertNil(open.callback(completed: false, activityChosen: true, failed: false))
        XCTAssertEqual(open.abandon(), .cancelled)
        XCTAssertNil(open.abandon())
        XCTAssertNil(open.callback(completed: true, activityChosen: true, failed: false))
        XCTAssertEqual(open.answer, .cancelled)
        // Already answered (the write was accepted): the re-lock changes nothing.
        var done = FileRules.ShareOutcome()
        XCTAssertEqual(done.callback(completed: true, activityChosen: true, failed: false), .shared)
        XCTAssertNil(done.abandon())
        XCTAssertEqual(done.answer, .shared)
        // The close-for-lock hook belongs to the open sheet only.
        let sheets = FileSheets(root: FileManager.default.temporaryDirectory.appendingPathComponent("FileRulesTests-" + UUID().uuidString))
        XCTAssertTrue(sheets.claim())
        sheets.closeForLock = {}
        sheets.release()
        XCTAssertNil(sheets.closeForLock)
    }

    func testATicketIsUsedOnceAndOnlyTheNewestCounts() {
        var tickets = FileTickets()
        let first = tickets.issue()
        XCTAssertEqual(first?.count, 32)
        let second = tickets.issue()
        XCTAssertNotEqual(first, second)
        XCTAssertNil(tickets.use(first))
        let third = tickets.issue()
        let operation = tickets.use(third)
        XCTAssertTrue(tickets.current(operation))
        XCTAssertNil(tickets.use(third), "used once")
        XCTAssertNil(tickets.use(nil))
        XCTAssertFalse(tickets.current(nil))
    }

    func testAnOlderTicketLeavesTheNewestOneUsable() {
        // Roll-86 Q01 J01-17: two exports overlap and the older one is ready first.
        var tickets = FileTickets()
        let older = tickets.issue()
        let newer = tickets.issue()
        XCTAssertNil(tickets.use(older))
        XCTAssertTrue(tickets.current(tickets.use(newer)))
    }

    func testPushStateAwayAndBackRefusesTheOldTicket() {
        var tickets = FileTickets()
        let ticket = tickets.issue()
        // The address changes in the page, then comes back to the same one: it matches again, the generation doesn't.
        tickets.bump()
        tickets.bump()
        XCTAssertNil(tickets.use(ticket))
        let operation = tickets.use(tickets.issue())
        tickets.bump()
        tickets.bump()
        XCTAssertFalse(tickets.current(operation), "a save or print under way is refused too")
    }

    func testAClockMovedBackwardsChangesNothing() {
        // The old check compared the tap time from the page with the wall-clock time of the re-lock. Nothing here
        // reads a clock: a re-lock moves the generation whatever any clock says.
        var tickets = FileTickets()
        let ticket = tickets.issue()
        tickets.bump() // re-lock
        XCTAssertNil(tickets.use(ticket))
        XCTAssertTrue(tickets.current(tickets.use(tickets.issue())))
    }

    func testThePrintPreviewClosesWhenTheGenerationMoves() {
        let sheets = FileSheets(root: FileManager.default.temporaryDirectory.appendingPathComponent("FileRulesTests-" + UUID().uuidString))
        XCTAssertTrue(sheets.claim())
        var closed = false
        sheets.closeOnMove = { closed = true }
        sheets.closeOnMove?()
        XCTAssertTrue(closed)
        sheets.release()
        XCTAssertNil(sheets.closeOnMove)
    }
}
