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
        if let token { options["appAccountToken"] = token }
        return await call("purchase", options) { $0.purchase($1) }
    }
    func restore() async -> Outcome { await call("restore") { $0.restore($1) } }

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
        let m = await call("manageSubscriptions") { $0.manageSubscriptions($1) }; XCTAssertEqual(m.message, "Unavailable")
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
        XCTAssertEqual(data["status"] as? String, "verified")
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
        XCTAssertEqual(bought.data?["status"] as? String, "verified")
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
        XCTAssertEqual(bought.data?["status"] as? String, "verified")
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
