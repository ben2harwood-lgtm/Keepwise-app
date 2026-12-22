import Foundation
import UIKit
import StoreKit
import Capacitor

/// A7-1: Apple in-app subscriptions (StoreKit 2, no third-party SDK, no analytics). Switched off: the website only
/// calls this plugin from the iPhone purchase screen, which is served only while KEEPWISE_APPLE_IAP=1.
///
/// Finishing rule: a transaction is finished only after the KeepWise server has accepted it. A7-1's server route is
/// a stub that never accepts, so this plugin never finishes a transaction. StoreKit keeps unfinished transactions
/// and redelivers them through Transaction.updates on the next launch, so nothing is lost while the server side is
/// built (A7-3 adds a finish method the website calls only after the server says it accepted).
@objc(AppleStorePlugin)
final class AppleStorePlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "AppleStorePlugin"
    let jsName = "AppleStore"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "manageSubscriptions", returnType: CAPPluginReturnPromise)
    ]

    private var updates: Task<Void, Never>?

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
                guard case .verified = result else { continue }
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
        return ["id": product.id, "displayName": product.displayName, "displayPrice": product.displayPrice,
                "periodUnit": unit, "periodValue": period.value]
    }

    /// Never buys without the signed-in KeepWise account id as appAccountToken.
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
        Task {
            do {
                guard let product = try await Product.products(for: [productId]).first else {
                    call.reject("Unknown product")
                    return
                }
                switch try await product.purchase(options: [.appAccountToken(token)]) {
                case .success(let result):
                    // Not finished here: see the finishing rule above.
                    guard case .verified = result else {
                        call.resolve(["status": "unverified"])
                        return
                    }
                    call.resolve(["status": "verified", "signedTransaction": result.jwsRepresentation])
                case .pending:
                    call.resolve(["status": "pending"])
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                @unknown default:
                    call.resolve(["status": "unknown"])
                }
            } catch {
                call.reject("Purchase failed")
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
            for await result in Transaction.currentEntitlements {
                if case .verified = result { signed.append(result.jwsRepresentation) }
            }
            call.resolve(["signedTransactions": signed])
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
