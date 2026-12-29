import Foundation
import UIKit
import StoreKit
import Capacitor

/// A7-1: Apple in-app subscriptions (StoreKit 2, no third-party SDK, no analytics). Switched off: the website only
/// calls this plugin from the iPhone purchase screen, which is served only while KEEPWISE_APPLE_IAP=1.
///
/// Finishing rule: a transaction is finished only after the KeepWise server has recorded it for the signed-in account.
/// The plugin never finishes one by itself: the website calls finish() only after the server answered 200
/// {recorded: true} with the signed-in account's hash (components/apple/transactions.ts). Until then StoreKit keeps
/// the transaction unfinished and redelivers it through Transaction.updates and Transaction.unfinished.
@objc(AppleStorePlugin)
final class AppleStorePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppleStorePlugin"
    let jsName = "AppleStore"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unfinished", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manageSubscriptions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "appTransaction", returnType: CAPPluginReturnPromise)
    ]

    private var updates: Task<Void, Never>?

    /// Ask to Buy purchases still waiting for a parent, by product (see AskToBuyMarks).
    static var waiting = AskToBuyMarks(defaults: .standard)

    /// Native build switch, written by scripts/configure.mjs (--apple-iap). False by default: the plugin is not
    /// registered, and if it were, every method rejects and no transaction listener starts.
    static var enabled: Bool { (Bundle.main.object(forInfoDictionaryKey: "KWAppleIAP") as? Bool) ?? false }

    private func refuseWhenOff(_ call: CAPPluginCall) -> Bool {
        if Self.enabled { return false }
        call.reject("Unavailable")
        return true
    }

    /// Transactions that arrive outside a purchase call (renewals, Ask to Buy approvals, redelivered unfinished ones)
    /// go to the website as "transaction" events, verified ones only. Kept until the website listens.
    override public func load() {
        guard Self.enabled else { return }
        updates = Task.detached { [weak self] in
            for await result in Transaction.updates {
                Self.waiting.clear(result.unsafePayloadValue)
                // Roll-85 Q02 J01-5: one the phone couldn't verify is never sent on, but the screen is told it exists.
                guard case .verified = result else {
                    self?.notifyListeners("unverified", data: [:])
                    continue
                }
                self?.notifyListeners("transaction", data: ["signedTransaction": result.jwsRepresentation], retainUntilConsumed: true)
            }
        }
    }

    deinit { updates?.cancel() }

    /// Only KeepWise product ids are looked up. Price and period come from StoreKit, never from the website.
    @objc func products(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        let ids = (call.getArray("ids", String.self) ?? []).filter { $0.hasPrefix("uk.keepwise.") }
        Task {
            do {
                let found = try await Product.products(for: ids)
                call.resolve(["products": found.compactMap(Self.describe)])
            } catch {
                call.reject("Products unavailable")
            }
        }
    }

    static func describe(_ product: Product) -> [String: Any]? {
        guard let period = product.subscription?.subscriptionPeriod else { return nil }
        let unit: String
        switch period.unit {
        case .month: unit = "month"
        case .year: unit = "year"
        default: return nil
        }
        var described: [String: Any] = ["id": product.id, "displayName": product.displayName,
                                        "displayPrice": product.displayPrice, "periodUnit": unit, "periodValue": period.value]
        // UK law wants a yearly price's monthly equivalent before somebody buys. Worked out from Apple's own price and shown
        // in Apple's own format for this storefront.
        if unit == "year", period.value == 1 {
            described["monthlyPrice"] = (product.price / 12).formatted(product.priceFormatStyle)
        }
        return described
    }

    /// Never buys without the signed-in KeepWise account id as appAccountToken.
    /// Distinct outcomes (J01-6), so the website never calls an uncertain payment a failure:
    /// "purchased-verified" (with signedTransaction), "purchased-unverified" (Apple took the payment but the
    /// transaction failed local verification), "pending" (Ask to Buy or another step; it arrives later through
    /// Transaction.updates), "cancelled", "failed" (StoreKit threw: nothing was bought).
    @objc func purchase(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        guard let productId = call.getString("productId"), productId.hasPrefix("uk.keepwise.") else {
            call.reject("Unknown product")
            return
        }
        guard let token = call.getString("appAccountToken").flatMap(UUID.init(uuidString:)) else {
            call.reject("Sign in first")
            return
        }
        // The website's own mark for the signed-in account (not the account number). Kept only in an Ask to Buy note.
        let account = call.getString("account") ?? ""
        // Roll-85 Q03 J01-5: Apple's reviewer may only buy in Apple's test shop. The server asks for this check, and it is
        // made here, straight before the sheet: a verified App Store record that says Sandbox (TestFlight and App Review)
        // or Xcode. Anything else, or no record, opens no sheet ("failed": nothing was bought).
        let testShopOnly = call.getBool("testShopOnly") ?? false
        Task {
            // Whether Apple may have shown its sheet. While it hasn't, nothing can have been bought, and the website gives the place back.
            var opened = false
            do {
                if testShopOnly {
                    guard case .verified(let app)? = try? await AppTransaction.shared,
                          app.environment == .sandbox || app.environment == .xcode else {
                        call.resolve(["status": "failed", "sheetOpened": opened])
                        return
                    }
                }
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("Unknown product")
                    return
                }
                opened = true
                switch try await product.purchase(options: [.appAccountToken(token)]) {
                case .success(let result):
                    Self.waiting.clear(productId, token: token)
                    // Not finished here: see the finishing rule above.
                    guard case .verified = result else {
                        call.resolve(["status": "purchased-unverified"])
                        return
                    }
                    call.resolve(["status": "purchased-verified", "signedTransaction": result.jwsRepresentation])
                case .pending:
                    // Not in Transaction.unfinished until a parent answers: remembered here so the screen never offers it again meanwhile.
                    Self.waiting.mark(productId, token: token, account: account)
                    call.resolve(["status": "pending"])
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    // A future outcome is uncertain, never a failure: treat it like pending.
                    call.resolve(["status": "pending"])
                }
            } catch {
                call.resolve(["status": "failed", "sheetOpened": opened])
            }
        }
    }

    /// Syncs with the App Store and returns the verified current subscriptions for the website to send on.
    @objc func restore(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        Task {
            do {
                try await AppStore.sync()
            } catch {
                call.reject("Restore failed")
                return
            }
            var signed: [String] = []
            var unverified = 0
            for await result in Transaction.currentEntitlements {
                Self.waiting.clear(result.unsafePayloadValue)
                if case .verified = result { signed.append(result.jwsRepresentation) } else { unverified += 1 }
            }
            // Roll-85 Q02 J01-5: counted, so a subscription the phone couldn't verify never reads as "nothing found".
            call.resolve(["signedTransactions": signed, "unverified": unverified])
        }
    }

    /// J01-7: transactions StoreKit still holds unfinished (bought, renewed or redelivered, but not yet accepted by
    /// the KeepWise server). The website asks at app start, after sign-in and on reconnect, wherever it is, and sends
    /// each verified one to the server. Unverified ones are counted, never sent. "waiting": bought with Ask to
    /// Buy and not yet answered by a parent, with whose account asked, for at most 24 hours (AskToBuyMarks).
    @objc func unfinished(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        Task {
            var signed: [String] = []
            var unverified = 0
            for await result in Transaction.unfinished {
                Self.waiting.clear(result.unsafePayloadValue)
                if case .verified = result { signed.append(result.jwsRepresentation) } else { unverified += 1 }
            }
            call.resolve(["signedTransactions": signed, "unverified": unverified, "waiting": Self.waiting.list()])
        }
    }

    /// Finishes exactly the unfinished, verified transaction the website names, by the transaction id in its signed
    /// form (StoreKit signs a transaction afresh each time, so the signed text itself differs). Called only after the
    /// server recorded it for the signed-in account. Anything else (unknown, unverified, already finished) is left.
    @objc func finish(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        guard let signed = call.getString("signedTransaction"), let id = Self.transactionId(signed) else {
            call.reject("No transaction")
            return
        }
        Task {
            for await result in Transaction.unfinished {
                guard case .verified(let transaction) = result, transaction.id == id else { continue }
                await transaction.finish()
                call.resolve(["finished": true])
                return
            }
            call.resolve(["finished": false])
        }
    }

    /// The transactionId in a signed transaction's payload, read only to pick which local transaction to finish.
    static func transactionId(_ signed: String) -> UInt64? {
        let parts = signed.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 3 else { return nil }
        var b64 = String(parts[1]).replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while b64.count % 4 != 0 { b64 += "=" }
        guard let data = Data(base64Encoded: b64),
              let payload = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let id = payload["transactionId"] as? String else { return nil }
        return UInt64(id)
    }

    /// The App Store's signed record of this app on this phone (AppTransaction), sent with the start request so the server
    /// can tell Apple's test shop from a real one. Only what StoreKit already has or fetches without asking anything:
    /// AppTransaction.shared, verified or not. Never refresh(), which can ask the person to sign in to Apple. Not
    /// available: resolves with nothing, and the purchase goes ahead without it.
    @objc func appTransaction(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        Task {
            guard let result = try? await AppTransaction.shared else {
                call.resolve([:])
                return
            }
            call.resolve(["appTransaction": result.jwsRepresentation])
        }
    }

    /// Apple's own manage-subscription sheet.
    @objc func manageSubscriptions(_ call: CAPPluginCall) {
        if refuseWhenOff(call) { return }
        Task { @MainActor in
            guard let scene = self.bridge?.viewController?.view.window?.windowScene else {
                call.reject("Unavailable")
                return
            }
            do {
                try await AppStore.showManageSubscriptions(in: scene)
                call.resolve()
            } catch {
                call.reject("Unavailable")
            }
        }
    }
}

/// A7 (Ask to Buy): a purchase that returned .pending is in neither Transaction.unfinished nor currentEntitlements until a
/// parent answers, so the purchase screen would offer it again. This small note on the phone says it is waiting: the
/// product, when, and which account asked (its purchase token and the website's mark for it; no name, email or payment
/// details). It goes when that account's transaction for the product arrives (bought, approved, listed unfinished or
/// restored), or after 24 hours: Apple tells the app nothing when a parent says no, and an unanswered request has to be
/// made again after 24 hours (support.apple.com/en-us/105055).
struct AskToBuyMarks {
    static let key = "KWAskToBuyWaiting"
    static let maxAge: TimeInterval = 24 * 60 * 60
    /// The purchase call, the updates listener and the website's look all change the note, from different threads.
    private static let lock = NSLock()
    let defaults: UserDefaults

    private struct Mark {
        let productId: String, token: String, account: String, at: Date

        init(productId: String, token: String, account: String, at: Date) {
            (self.productId, self.token, self.account, self.at) = (productId, token, account, at)
        }

        init?(_ stored: Any) {
            guard let mark = stored as? [String: Any], let productId = mark["productId"] as? String,
                  let token = mark["token"] as? String, let account = mark["account"] as? String,
                  let at = mark["at"] as? Date else { return nil }
            self.init(productId: productId, token: token, account: account, at: at)
        }

        var stored: [String: Any] { ["productId": productId, "token": token, "account": account, "at": at] }
    }

    /// The one way to the note: reads it, changes it and writes it back as one step.
    private func change<T>(_ body: (inout [Mark]) -> T) -> T {
        Self.lock.lock()
        defer { Self.lock.unlock() }
        var marks = (defaults.array(forKey: Self.key) ?? []).compactMap(Mark.init)
        let answer = body(&marks)
        if marks.isEmpty { defaults.removeObject(forKey: Self.key) } else { defaults.set(marks.map(\.stored), forKey: Self.key) }
        return answer
    }

    /// No account mark (an older website, or none sent): nothing is written, since the note couldn't be tied to an account.
    func mark(_ productId: String, token: UUID, account: String, at now: Date = Date()) {
        guard !account.isEmpty else { return }
        change { marks in
            marks.removeAll { $0.productId == productId && $0.token == token.uuidString }
            marks.append(Mark(productId: productId, token: token.uuidString, account: account, at: now))
        }
    }

    /// Only the note of the account the transaction names. Roll-85 Q02 J01-6: a transaction that names no account (token
    /// nil) clears nothing, since it can't say whose request it answers; those notes still go after 24 hours.
    func clear(_ productId: String, token: UUID?) {
        guard let token else { return }
        change { marks in
            marks.removeAll { $0.productId == productId && $0.token == token.uuidString }
        }
    }

    func clear(_ transaction: Transaction) { clear(transaction.productID, token: transaction.appAccountToken) }

    /// Those still waiting, oldest dropped. A mark from the future (the clock moved back) counts as fresh, but only up to
    /// maxAge ahead: one dated further ahead could otherwise outlive the 24 hours, so it is dropped too.
    func list(now: Date = Date()) -> [[String: String]] {
        change { marks in
            marks.removeAll { abs(now.timeIntervalSince($0.at)) > Self.maxAge }
            return marks.map { ["productId": $0.productId, "account": $0.account] }
        }
    }
}
