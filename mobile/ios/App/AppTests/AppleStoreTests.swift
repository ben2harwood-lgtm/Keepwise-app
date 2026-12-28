import XCTest
import ObjectiveC
import StoreKit
import StoreKitTest
import Capacitor
@testable import App

/// A7: the StoreKit 2 plugin (AppleStore.swift) against a local StoreKit test session (Products.storekit, bundled
/// in this test target only). Each test calls the plugin's own methods with a real CAPPluginCall, as the website
/// would, and checks what StoreKit then holds. Purchase, restore, refund and expiry, plus the off switch.
///
/// The plugin reads its switch from the host app's Info.plist (KWAppleIAP, false in every build). These tests turn
/// it on in memory only, by answering that one key for the main bundle; nothing in the app or its plist changes.
///
/// StoreKit testing only serves an app "installed for development" (get-task-allow). An unsigned run
/// (CODE_SIGNING_ALLOWED=NO, as in CI) has no entitlements, so the tests that need a StoreKit session skip there.
/// Run them all on a simulator, no Apple account needed:
///
///     xcodebuild test -project App.xcodeproj -scheme AppTests -destination 'platform=iOS Simulator,name=iPhone 17 Pro' \
///       -parallel-testing-enabled NO CODE_SIGN_ENTITLEMENTS="$PWD/AppTests/StoreKitTesting.entitlements"
///
/// (from mobile/ios/App; the path must be absolute, because the setting also reaches the Capacitor package targets).
final class AppleStoreTests: XCTestCase {
    static let family = "uk.keepwise.family.yearly"
    static let monthly = "uk.keepwise.family.monthly"
    static let plus = "uk.keepwise.familyplus.yearly"
    static let mark = "0123456789abcdef"
    let account = "6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f"

    var session: SKTestSession!
    var plugin: AppleStorePlugin!
    var storeKitReady = false

    override func setUpWithError() throws {
        try super.setUpWithError()
        AppleIAPSwitch.install()
        AppleIAPSwitch.on = true
        session = try SKTestSession(configurationFileNamed: "Products")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.askToBuyEnabled = false
        session.clearTransactions()
        AppleStorePlugin.waiting = AskToBuyMarks(defaults: testDefaults())
        plugin = AppleStorePlugin()
        storeKitReady = probeSession()
    }

    /// Can the test session change state for this app? A throwaway purchase, then a clean slate.
    private func probeSession() -> Bool {
        let done = expectation(description: "StoreKit probe")
        var ready = false
        Task {
            do {
                if #available(iOS 17.0, *) {
                    _ = try await session.buyProduct(identifier: Self.family)
                } else {
                    try session.buyProduct(productIdentifier: Self.family)
                }
                session.clearTransactions()
                _ = await entitled { $0.isEmpty }
                ready = true
            } catch {
                ready = false
            }
            done.fulfill()
        }
        wait(for: [done], timeout: 15)
        return ready
    }

    /// A fresh store for the Ask to Buy notes, so no test reads the app's own.
    func testDefaults() -> UserDefaults {
        let name = "AppleStoreTests"
        UserDefaults().removePersistentDomain(forName: name)
        return UserDefaults(suiteName: name)!
    }

    func requireStoreKit() throws {
        try XCTSkipUnless(storeKitReady, "No StoreKit test session: run signed to run locally with AppTests/StoreKitTesting.entitlements (see the header).")
    }

    override func tearDown() {
        session?.clearTransactions()
        AppleIAPSwitch.on = false
        super.tearDown()
    }

    // MARK: Calling the plugin as the website does

    enum Outcome {
        case resolved([String: Any])
        case rejected(String)

        var data: [String: Any]? { if case .resolved(let d) = self { return d } else { return nil } }
        var message: String? { if case .rejected(let m) = self { return m } else { return nil } }
    }

    func call(_ method: String, _ options: [String: Any] = [:], _ run: (AppleStorePlugin, CAPPluginCall) -> Void) async -> Outcome {
        await withCheckedContinuation { continuation in
            let call = CAPPluginCall(callbackId: UUID().uuidString, methodName: method, options: options, success: { result, _ in
                continuation.resume(returning: .resolved(result?.data ?? [:]))
            }, error: { error in
                continuation.resume(returning: .rejected(error?.message ?? ""))
            })!
            run(plugin, call)
        }
    }

    func products(_ ids: [String]) async -> Outcome { await call("products", ["ids": ids]) { $0.products($1) } }
    func purchase(_ id: String, token: String?) async -> Outcome {
        var options: [String: Any] = ["productId": id]
        options["account"] = Self.mark
        if let token { options["appAccountToken"] = token }
        return await call("purchase", options) { $0.purchase($1) }
    }
    func restore() async -> Outcome { await call("restore") { $0.restore($1) } }
    func unfinished() async -> Outcome { await call("unfinished") { $0.unfinished($1) } }
    func finish(_ signed: String?) async -> Outcome {
        await call("finish", signed.map { ["signedTransaction": $0] } ?? [:]) { $0.finish($1) }
    }

    func entitled() async -> [Transaction] {
        var found: [Transaction] = []
        for await result in Transaction.currentEntitlements { if case .verified(let t) = result { found.append(t) } }
        return found
    }

    /// StoreKit applies test-session changes (refund, expiry) asynchronously: wait up to five seconds for them.
    func entitled(until done: ([Transaction]) -> Bool) async -> [Transaction] {
        var found = await entitled()
        for _ in 0..<50 where !done(found) {
            try? await Task.sleep(nanoseconds: 100_000_000)
            found = await entitled()
        }
        return found
    }

    func payload(_ jws: String) throws -> [String: Any] {
        let parts = jws.split(separator: ".")
        XCTAssertEqual(parts.count, 3)
        var b64 = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        let data = try XCTUnwrap(Data(base64Encoded: b64))
        return try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    }

    // MARK: Off switch

    func testEveryMethodRejectsWhenSwitchedOff() async {
        AppleIAPSwitch.on = false
        XCTAssertFalse(AppleStorePlugin.enabled)
        let p = await products([Self.family]); XCTAssertEqual(p.message, "Unavailable")
        let b = await purchase(Self.family, token: account); XCTAssertEqual(b.message, "Unavailable")
        let r = await restore(); XCTAssertEqual(r.message, "Unavailable")
        let u = await unfinished(); XCTAssertEqual(u.message, "Unavailable")
        let f = await finish("jws"); XCTAssertEqual(f.message, "Unavailable")
        let m = await call("manageSubscriptions") { $0.manageSubscriptions($1) }; XCTAssertEqual(m.message, "Unavailable")
        let a = await call("appTransaction") { $0.appTransaction($1) }; XCTAssertEqual(a.message, "Unavailable")
        let held = await entitled()
        XCTAssertTrue(held.isEmpty)
    }

    // MARK: Products

    func testProductsComeFromStoreKitWithThePlannedPrices() async throws {
        try requireStoreKit()
        XCTAssertTrue(AppleStorePlugin.enabled)
        let outcome = await products([Self.family, Self.monthly, Self.plus, "com.example.other"])
        let list = try XCTUnwrap(outcome.data?["products"] as? [[String: Any]])
        let byId = Dictionary(uniqueKeysWithValues: list.map { ($0["id"] as! String, $0) })
        XCTAssertEqual(Set(byId.keys), [Self.family, Self.monthly, Self.plus], "only uk.keepwise. ids are looked up")
        XCTAssertEqual(byId[Self.family]?["displayPrice"] as? String, "£99.00")
        XCTAssertEqual(byId[Self.monthly]?["displayPrice"] as? String, "£11.00")
        XCTAssertEqual(byId[Self.plus]?["displayPrice"] as? String, "£199.00")
        XCTAssertEqual(byId[Self.family]?["monthlyPrice"] as? String, "£8.25", "the yearly price over 12 months")
        XCTAssertEqual(byId[Self.plus]?["monthlyPrice"] as? String, "£16.58")
        XCTAssertNil(byId[Self.monthly]?["monthlyPrice"])
        XCTAssertEqual(byId[Self.family]?["periodUnit"] as? String, "year")
        XCTAssertEqual(byId[Self.monthly]?["periodUnit"] as? String, "month")
        XCTAssertEqual(byId[Self.plus]?["periodUnit"] as? String, "year")
        XCTAssertEqual(byId[Self.family]?["periodValue"] as? Int, 1)
    }

    // MARK: Purchase

    func testPurchaseIsVerifiedCarriesTheAccountAndIsNotFinished() async throws {
        try requireStoreKit()
        let outcome = await purchase(Self.family, token: account)
        let data = try XCTUnwrap(outcome.data, "purchase rejected: \(outcome.message ?? "")")
        XCTAssertEqual(data["status"] as? String, "purchased-verified")
        let jws = try XCTUnwrap(data["signedTransaction"] as? String)
        let claims = try payload(jws)
        XCTAssertEqual(claims["productId"] as? String, Self.family)
        XCTAssertEqual((claims["appAccountToken"] as? String)?.lowercased(), account)

        let held = await entitled { !$0.isEmpty }
        XCTAssertEqual(held.map(\.productID), [Self.family])
        XCTAssertEqual(held.first?.appAccountToken?.uuidString.lowercased(), account)

        // Finishing rule: the plugin leaves the transaction for the server to accept first.
        var unfinished: [String] = []
        for await result in Transaction.unfinished { if case .verified(let t) = result { unfinished.append(t.productID) } }
        XCTAssertEqual(unfinished, [Self.family])
    }

    func testPurchaseNeedsASignedInAccountAndAKeepWiseProduct() async {
        let noToken = await purchase(Self.family, token: nil)
        XCTAssertEqual(noToken.message, "Sign in first")
        let badToken = await purchase(Self.family, token: "not-a-uuid")
        XCTAssertEqual(badToken.message, "Sign in first")
        let other = await purchase("com.example.other", token: account)
        XCTAssertEqual(other.message, "Unknown product")
        let missing = await purchase("uk.keepwise.not.a.product", token: account)
        XCTAssertEqual(missing.message, "Unknown product")
        let held = await entitled()
        XCTAssertTrue(held.isEmpty)
    }

    func testAskToBuyPurchaseIsPendingAndGivesNoAccess() async throws {
        try requireStoreKit()
        session.askToBuyEnabled = true
        let outcome = await purchase(Self.monthly, token: account)
        XCTAssertEqual(outcome.data?["status"] as? String, "pending")
        let held = await entitled()
        XCTAssertTrue(held.isEmpty)
        // Not unfinished, but the phone remembers it is waiting, so the screen offers nothing over it.
        let listed = await unfinished()
        XCTAssertEqual((listed.data?["signedTransactions"] as? [String])?.count, 0)
        XCTAssertEqual(listed.data?["waiting"] as? [[String: String]], [["productId": Self.monthly, "account": Self.mark]])
    }

    /// The note itself: gone when that account's transaction for the product arrives, or after 24 hours, which is also how
    /// it ends when a parent says no (Apple tells the app nothing then).
    func testAskToBuyNoteClearsOnItsTransactionOrAfterADay() {
        let marks = AskToBuyMarks(defaults: testDefaults())
        let now = Date(), hour: TimeInterval = 60 * 60
        let mine = UUID(), other = UUID()
        func waiting(_ at: Date) -> [String] { marks.list(now: at).map { "\($0["account"] ?? "") \($0["productId"] ?? "")" }.sorted() }
        XCTAssertEqual(waiting(now), [])
        marks.mark(Self.monthly, token: mine, account: "a", at: now)
        marks.mark(Self.monthly, token: mine, account: "a", at: now) // Asked again: still one note.
        marks.mark(Self.monthly, token: other, account: "b", at: now)
        marks.mark(Self.family, token: mine, account: "a", at: now.addingTimeInterval(-23 * hour))
        let all = ["a \(Self.monthly)", "a \(Self.family)", "b \(Self.monthly)"].sorted()
        XCTAssertEqual(waiting(now), all)
        marks.clear(Self.plus, token: mine) // Another product's transaction leaves them.
        marks.clear(Self.family, token: other) // So does another account's.
        XCTAssertEqual(waiting(now), all)
        marks.clear(Self.monthly, token: mine)
        XCTAssertEqual(waiting(now), ["a \(Self.family)", "b \(Self.monthly)"].sorted())
        XCTAssertEqual(waiting(now.addingTimeInterval(hour + 1)), ["b \(Self.monthly)"], "older than a day: dropped")
        XCTAssertEqual(waiting(now), ["b \(Self.monthly)"], "and gone for good")
        marks.clear(Self.monthly, token: nil) // Names no account: could answer any of them.
        XCTAssertEqual(waiting(now), [])
        XCTAssertNil(marks.defaults.object(forKey: AskToBuyMarks.key))
    }

    /// A mark dated in the future (the clock moved back) still counts, but never more than a day ahead.
    func testAskToBuyNoteFromTooFarAheadIsDropped() {
        let marks = AskToBuyMarks(defaults: testDefaults())
        let now = Date(), hour: TimeInterval = 60 * 60
        marks.mark(Self.monthly, token: UUID(), account: "a", at: now.addingTimeInterval(23 * hour))
        marks.mark(Self.family, token: UUID(), account: "a", at: now.addingTimeInterval(25 * hour))
        XCTAssertEqual(marks.list(now: now).map { $0["productId"] ?? "" }, [Self.monthly])
        XCTAssertEqual(marks.list(now: now).count, 1, "and gone for good")
    }

    /// With no account mark, no note is written at all.
    func testAskToBuyNoteNeedsAnAccountMark() {
        let marks = AskToBuyMarks(defaults: testDefaults())
        marks.mark(Self.monthly, token: UUID(), account: "")
        XCTAssertEqual(marks.list().count, 0)
        XCTAssertNil(marks.defaults.object(forKey: AskToBuyMarks.key))
    }

    /// Changed from many threads at once, no note is lost and none comes back.
    func testAskToBuyNotesSurviveManyThreads() {
        let marks = AskToBuyMarks(defaults: testDefaults())
        let tokens = (0..<50).map { _ in UUID() }
        DispatchQueue.concurrentPerform(iterations: 50) { marks.mark(Self.monthly, token: tokens[$0], account: "\($0)") }
        XCTAssertEqual(marks.list().count, 50)
        DispatchQueue.concurrentPerform(iterations: 50) { marks.clear(Self.monthly, token: tokens[$0]) }
        XCTAssertEqual(marks.list().count, 0)
    }

    /// J01-6: Apple took the payment but the transaction failed verification on the phone. Never "failed".
    func testPurchaseThatFailsVerificationIsPurchasedUnverified() async throws {
        try requireStoreKit()
        guard #available(iOS 17.0, *) else { throw XCTSkip("simulated StoreKit errors need iOS 17") }
        try await session.setSimulatedError(.verification(.invalidSignature), forAPI: .verification)
        let outcome = await purchase(Self.family, token: account)
        try await session.setSimulatedError(nil, forAPI: .verification)
        let data = try XCTUnwrap(outcome.data, "purchase rejected: \(outcome.message ?? "")")
        XCTAssertEqual(data["status"] as? String, "purchased-unverified")
        XCTAssertNil(data["signedTransaction"], "an unverified transaction is never sent to the server")
    }

    /// J01-6: StoreKit throws, so nothing was bought: the only outcome the website shows as a failure.
    func testPurchaseErrorIsFailedAndBuysNothing() async throws {
        try requireStoreKit()
        guard #available(iOS 17.0, *) else { throw XCTSkip("simulated StoreKit errors need iOS 17") }
        try await session.setSimulatedError(.purchase(.purchaseNotAllowed), forAPI: .purchase)
        let outcome = await purchase(Self.family, token: account)
        try await session.setSimulatedError(nil, forAPI: .purchase)
        XCTAssertEqual(outcome.data?["status"] as? String, "failed")
        XCTAssertNil(outcome.message, "a failure resolves with a status, it is not a rejection")
        let held = await entitled()
        XCTAssertTrue(held.isEmpty)
    }

    // MARK: Unfinished (J01-7)

    func testUnfinishedListsTheUnacceptedPurchaseAndLeavesItUnfinished() async throws {
        try requireStoreKit()
        let bought = await purchase(Self.family, token: account)
        XCTAssertEqual(bought.data?["status"] as? String, "purchased-verified")
        _ = await entitled { !$0.isEmpty }
        let outcome = await unfinished()
        let signed = try XCTUnwrap(outcome.data?["signedTransactions"] as? [String], "unfinished rejected: \(outcome.message ?? "")")
        XCTAssertEqual(signed.count, 1)
        XCTAssertEqual(try payload(signed[0])["productId"] as? String, Self.family)
        XCTAssertEqual((try payload(signed[0])["appAccountToken"] as? String)?.lowercased(), account)
        XCTAssertEqual(outcome.data?["unverified"] as? Int, 0)
        // Asking again finds it again: listing never finishes it.
        let again = await unfinished()
        XCTAssertEqual((again.data?["signedTransactions"] as? [String])?.count, 1)
    }

    /// Finished only when the website names it (after the server recorded it), and only that transaction.
    func testFinishFinishesOnlyTheNamedTransaction() async throws {
        try requireStoreKit()
        let bought = await purchase(Self.family, token: account)
        let signed = try XCTUnwrap(bought.data?["signedTransaction"] as? String)
        _ = await entitled { !$0.isEmpty }
        let missing = await finish(nil)
        XCTAssertEqual(missing.message, "No transaction")
        let garbled = await finish("not.a.transaction")
        XCTAssertEqual(garbled.message, "No transaction")
        let otherPayload = Data(#"{"transactionId":"999999999"}"#.utf8).base64EncodedString()
        let other = await finish("h.\(otherPayload).s")
        XCTAssertEqual(other.data?["finished"] as? Bool, false)
        let before = await unfinished()
        XCTAssertEqual((before.data?["signedTransactions"] as? [String])?.count, 1)
        let done = await finish(signed)
        XCTAssertEqual(done.data?["finished"] as? Bool, true)
        let after = await unfinished()
        XCTAssertEqual((after.data?["signedTransactions"] as? [String])?.count, 0)
        let held = await entitled()
        XCTAssertEqual(held.map(\.productID), [Self.family], "finishing keeps the entitlement")
    }

    func testUnfinishedWithNothingBoughtIsEmpty() async throws {
        try requireStoreKit()
        let outcome = await unfinished()
        XCTAssertEqual((outcome.data?["signedTransactions"] as? [String])?.count, 0)
        XCTAssertEqual(outcome.data?["unverified"] as? Int, 0)
    }

    // MARK: The app's signed record (sent with the start request)

    /// AppTransaction.shared, never refresh(): it resolves, with the signed record when StoreKit has one, and never
    /// rejects, so a purchase always goes ahead without it.
    func testAppTransactionResolvesWithTheSignedRecordOrNothing() async throws {
        try requireStoreKit()
        let outcome = await call("appTransaction") { $0.appTransaction($1) }
        let data = try XCTUnwrap(outcome.data, "appTransaction rejected: \(outcome.message ?? "")")
        if let record = data["appTransaction"] {
            let jws = try XCTUnwrap(record as? String)
            XCTAssertEqual(jws.split(separator: ".").count, 3)
            XCTAssertNotNil(try payload(jws)["bundleId"])
        } else {
            XCTAssertTrue(data.isEmpty)
        }
    }

    // MARK: Restore

    func testRestoreReturnsASubscriptionBoughtElsewhere() async throws {
        try requireStoreKit()
        // Bought outside this app session (another device, same Apple account).
        if #available(iOS 17.0, *) {
            _ = try await session.buyProduct(identifier: Self.plus)
        } else {
            try session.buyProduct(productIdentifier: Self.plus)
        }
        let outcome = await restore()
        let signed = try XCTUnwrap(outcome.data?["signedTransactions"] as? [String], "restore rejected: \(outcome.message ?? "")")
        XCTAssertEqual(signed.count, 1)
        XCTAssertEqual(try payload(signed[0])["productId"] as? String, Self.plus)
    }

    func testRestoreWithNothingBoughtReturnsNothing() async throws {
        try requireStoreKit()
        let outcome = await restore()
        let signed = try XCTUnwrap(outcome.data?["signedTransactions"] as? [String], "restore rejected: \(outcome.message ?? "")")
        XCTAssertTrue(signed.isEmpty)
    }

    // MARK: Refund and expiry end access

    func testRefundEndsAccess() async throws {
        try requireStoreKit()
        let bought = await purchase(Self.family, token: account)
        XCTAssertEqual(bought.data?["status"] as? String, "purchased-verified")
        let current = await entitled { !$0.isEmpty }
        let transaction = try XCTUnwrap(current.first)
        try session.refundTransaction(identifier: UInt(transaction.id))

        let held = await entitled { $0.isEmpty }
        XCTAssertTrue(held.isEmpty, "a refunded subscription is no longer a current entitlement")
        let restored = await restore()
        XCTAssertEqual((restored.data?["signedTransactions"] as? [String])?.count, 0)
        if case .verified(let latest)? = await Transaction.latest(for: Self.family) {
            XCTAssertNotNil(latest.revocationDate)
        } else {
            XCTFail("no latest transaction for the refunded product")
        }
    }

    func testExpiryEndsAccess() async throws {
        try requireStoreKit()
        let bought = await purchase(Self.monthly, token: account)
        XCTAssertEqual(bought.data?["status"] as? String, "purchased-verified")
        let before = await entitled { !$0.isEmpty }
        XCTAssertEqual(before.map(\.productID), [Self.monthly])

        try session.expireSubscription(productIdentifier: Self.monthly)

        let held = await entitled { $0.isEmpty }
        XCTAssertTrue(held.isEmpty, "an expired subscription is no longer a current entitlement")
        let restored = await restore()
        XCTAssertEqual((restored.data?["signedTransactions"] as? [String])?.count, 0)
    }
}

/// Answers KWAppleIAP = true for the main bundle while `on` is set. Test target only.
enum AppleIAPSwitch {
    static var on = false
    private static var installed = false

    static func install() {
        guard !installed else { return }
        installed = true
        let original = class_getInstanceMethod(Bundle.self, #selector(Bundle.object(forInfoDictionaryKey:)))!
        let replacement = class_getInstanceMethod(Bundle.self, #selector(Bundle.kwTestObject(forInfoDictionaryKey:)))!
        method_exchangeImplementations(original, replacement)
    }
}

extension Bundle {
    @objc func kwTestObject(forInfoDictionaryKey key: String) -> Any? {
        if AppleIAPSwitch.on, key == "KWAppleIAP", self == Bundle.main { return true }
        return kwTestObject(forInfoDictionaryKey: key) // the original, after the exchange
    }
}
