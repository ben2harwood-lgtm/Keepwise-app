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
        // A share extension was cancelled but the sheet is still open: keep waiting.
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: true, failed: false, stillPresented: true), .wait)
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: true, failed: true, stillPresented: true), .wait)
        // Finished: an action completed, the sheet was closed, or it is no longer on screen.
        XCTAssertEqual(FileRules.sheetStep(completed: true, activityChosen: true, failed: false, stillPresented: true), .shared)
        XCTAssertEqual(FileRules.sheetStep(completed: true, activityChosen: true, failed: false, stillPresented: false), .shared)
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: false, failed: false, stillPresented: true), .cancelled)
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: true, failed: false, stillPresented: false), .cancelled)
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: false, failed: true, stillPresented: false), .failed)
        XCTAssertEqual(FileRules.sheetStep(completed: false, activityChosen: true, failed: true, stillPresented: false), .failed)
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
}
