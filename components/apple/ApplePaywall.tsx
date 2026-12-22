"use client";

import { useEffect, useState } from "react";
import { APPLE_PAYWALL_PATH, APPLE_TRANSACTION_PATH, isIosStoreApp } from "../../lib/apple-iap/config";
import type { ApplePaywallCopy } from "../../lib/apple-iap/copy";

/** What the iPhone app's StoreKit plugin returns (mobile/ios/App/App/AppleStore.swift). */
export type StoreProduct = { id: string; displayName: string; displayPrice: string; periodUnit: string; periodValue: number };
type Purchase = { status: "verified" | "unverified" | "pending" | "cancelled" | "unknown"; signedTransaction?: string };
export type AppleStore = {
  products(options: { ids: readonly string[] }): Promise<{ products: StoreProduct[] }>;
  purchase(options: { productId: string; appAccountToken: string }): Promise<Purchase>;
  restore(): Promise<{ signedTransactions: string[] }>;
  manageSubscriptions(): Promise<void>;
  addListener(event: "transaction", listener: (event: { signedTransaction: string }) => void): Promise<{ remove(): Promise<void> }>;
};

/** The plugin only inside the iPhone app. Android and browsers get nothing, so nothing can be bought there. */
export function appleStore(): AppleStore | null {
  if (typeof window === "undefined" || !isIosStoreApp(navigator.userAgent)) return null;
  const plugins = (window as Window & { Capacitor?: { Plugins?: { AppleStore?: AppleStore } } }).Capacitor?.Plugins;
  return plugins?.AppleStore ?? null;
}

/**
 * Sends a verified signed transaction to the server. The app never finishes a transaction itself until the server
 * has accepted it (A7-3); until then StoreKit keeps it and redelivers it.
 */
export async function sendTransaction(signedTransaction: string): Promise<boolean> {
  try {
    const response = await fetch(APPLE_TRANSACTION_PATH, {
      method: "POST", credentials: "same-origin",
      headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

type Status = "idle" | "confirming" | "failed" | "unavailable";

export function ApplePaywall({ copy, productIds, accountToken }: {
  copy: ApplePaywallCopy; productIds: readonly string[]; accountToken: string | null;
}) {
  const [products, setProducts] = useState<StoreProduct[] | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const store = appleStore();
    if (!store) {
      setStatus("unavailable");
      return;
    }
    let stop = false;
    store.products({ ids: productIds }).then(({ products: found }) => {
      if (stop) return;
      // Only one-month and one-year plans, in the order of lib/apple-iap/config.ts. Prices come from StoreKit only.
      const known = productIds.flatMap(id => found.filter(p => p.id === id && p.periodValue === 1 &&
        (p.periodUnit === "month" || p.periodUnit === "year")));
      setProducts(known);
      if (!known.length) setStatus("unavailable");
    }, () => { if (!stop) setStatus("unavailable"); });
    // Renewals and redelivered transactions go to the server too. Nothing is finished here.
    const listening = store.addListener("transaction", ({ signedTransaction }) => { void sendTransaction(signedTransaction); });
    return () => {
      stop = true;
      void listening.then(handle => handle.remove(), () => {});
    };
  }, [productIds]);

  async function buy(productId: string) {
    const store = appleStore();
    if (!store || !accountToken || busy) return;
    setBusy(true);
    try {
      const result = await store.purchase({ productId, appAccountToken: accountToken });
      if (result.status === "verified" && result.signedTransaction) {
        await sendTransaction(result.signedTransaction);
        setStatus("confirming");
      } else if (result.status === "pending") setStatus("confirming");
      else if (result.status !== "cancelled") setStatus("failed");
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  async function restore() {
    const store = appleStore();
    if (!store || busy) return;
    setBusy(true);
    try {
      const { signedTransactions } = await store.restore();
      await Promise.all(signedTransactions.map(sendTransaction));
      if (signedTransactions.length) setStatus("confirming");
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  const signIn = `/sign-in?next=${encodeURIComponent(APPLE_PAYWALL_PATH)}`;
  return (
    <main className="app-membership" data-kw-apple-paywall="">
      <h1>{copy.heading}</h1>
      {status === "unavailable" ? <p role="status">{copy.unavailable}</p> : null}
      {status === "confirming" ? <p role="status">{copy.confirming}</p> : null}
      {status === "failed" ? <p role="alert">{copy.failed}</p> : null}
      {!accountToken ? <p><a href={signIn}>{copy.signIn}</a></p> : null}
      {products?.length ? (
        <ul>
          {products.map(product => (
            <li key={product.id}>
              <h2>{product.displayName}</h2>
              <p>{product.displayPrice}</p>
              <p>{product.periodUnit === "month" ? copy.monthly : copy.yearly}</p>
              {accountToken ? (
                <button type="button" disabled={busy} onClick={() => void buy(product.id)}>{copy.subscribe}</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p>{copy.terms}</p>
      <p><a href="/terms">{copy.termsLink}</a> · <a href="/privacy">{copy.privacyLink}</a></p>
      <p>
        <button type="button" disabled={busy || status === "unavailable"} onClick={() => void restore()}>{copy.restore}</button>{" "}
        <button type="button" onClick={() => void appleStore()?.manageSubscriptions().catch(() => {})}>{copy.manage}</button>
      </p>
    </main>
  );
}
