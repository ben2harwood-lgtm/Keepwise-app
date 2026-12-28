"use client";

import { useEffect, useState } from "react";
import { APPLE_PAYWALL_PATH } from "../../lib/apple-iap/config";
import { APPLE_SUBSCRIPTIONS_URL } from "../../lib/apple-iap/paths";
import { isPreviewSite } from "../../lib/preview";
import type { ApplePaywallCopy, ApplePaywallGatedCopy } from "../../lib/apple-iap/copy";
import { appleStore, deliverTransaction, removeListener, startPurchase, type Sent, type StoreProduct } from "./transactions";

export { appleStore, sendTransaction, type AppleStore, type StoreProduct } from "./transactions";

/**
 * What the screen shows (roll-46 J01-5, J01-6, J01-7):
 *  - confirming: bought or restored, and the server has not yet recorded it (5xx, offline): retried with backoff; or
 *    opened again while an Ask to Buy request still waits for a parent (the phone's note, at most 7 days);
 *  - awaiting: pending (Ask to Buy), or Apple took the payment but the phone could not verify it. Unverified stays
 *    "awaiting" here for good: the phone never sends what it couldn't verify, and the server learns of the purchase
 *    from Apple (its notifications, and the catch-up timer) instead;
 *  - otherAccount, needsSupport: the server kept the purchase (409); notNow: start refused (409), so no sheet;
 *  - signIn: the server asked for sign-in (401, or "sign in again" for an unlinked purchase): the purchase is kept;
 *  - nothing: Restore found nothing; failed: StoreKit failed, nothing was bought; unavailable: no products.
 * Every state after a purchase or restore hides the buy buttons, so nothing ever invites a second purchase.
 * While their wording is pending Ben, awaiting falls back to the approved "confirming" line; otherAccount,
 * needsSupport, notNow and nothing show no line at all (docs/launch/APPLE-SUBSCRIPTIONS.md).
 */
type Status = "idle" | "confirming" | "awaiting" | "otherAccount" | "needsSupport" | "notNow" | "signIn" | "nothing" |
  "failed" | "unavailable";
const NO_BUYING: readonly Status[] = ["confirming", "awaiting", "otherAccount", "needsSupport", "notNow", "signIn", "unavailable"];

/** J01-5: once the server has recorded the purchase, the account page shows the membership as it now stands. */
export const COMPLETED_PATH = "/account";

export function ApplePaywall({ copy, gated, productIds, signedIn, accountHash = null }: {
  copy: ApplePaywallCopy; gated: ApplePaywallGatedCopy; productIds: readonly string[]; signedIn: boolean;
  accountHash?: string | null;
}) {
  const [products, setProducts] = useState<StoreProduct[] | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [busy, setBusy] = useState(false);
  const [hasStore, setHasStore] = useState(false);
  const [looked, setLooked] = useState(false); // Whether StoreKit has said if an earlier purchase is still waiting.
  const [gone] = useState({ current: false }); // Set once the screen has gone, to stop retries.
  const stopped = () => gone.current;
  // J01-2, J01-3: no buy button until the UK pre-purchase information and the renewal line are approved and shown.
  // The preview site (no payments) still shows the buttons, so the screen can be tried there.
  const slotsFilled = isPreviewSite() || (gated.prePurchase !== null && gated.renewal !== null);

  /** J01-5: what the server's answers come to. Recorded (and so finished) anywhere: the account page. */
  function settle(results: Sent[]) {
    if (gone.current) return;
    if (results.some(r => r.kind === "recorded")) window.location.assign(COMPLETED_PATH);
    else if (results.some(r => r.kind === "sign-in")) setStatus("signIn");
    else if (results.some(r => r.kind === "kept" && r.reason === "other_account")) setStatus("otherAccount");
    else if (results.some(r => r.kind === "kept")) setStatus("needsSupport");
    // Retry: still confirming. (Unconfirmed can't happen here: this screen always knows who is signed in when it sends.) The transaction stays unfinished for StoreKit to redeliver.
  }

  /** account: who must be signed in for the purchase to be finished here (the page's, or this purchase's start answer). */
  function deliver(signedTransactions: string[], restore: boolean, account: string | null = accountHash) {
    const store = appleStore();
    if (!store) return;
    void Promise.all(signedTransactions.map(jws => deliverTransaction(store, jws, restore, stopped, account))).then(settle);
  }

  useEffect(() => {
    gone.current = false;
    const store = appleStore();
    if (!store) {
      setStatus("unavailable");
      return;
    }
    setHasStore(true);
    let stop = false;
    // Bought before and not yet confirmed, then the screen was closed: never show a buy button over it.
    if (signedIn) store.unfinished().then(({ signedTransactions, unverified, waiting }) => {
      if (stop) return;
      if (signedTransactions.length) {
        setStatus("confirming");
        deliver(signedTransactions, false);
      } else if (unverified > 0) setStatus("awaiting");
      // Ask to Buy still waiting for a parent: not unfinished yet, so only the phone's own note says so.
      else if (Array.isArray(waiting) && waiting.length > 0) setStatus("confirming");
      setLooked(true);
    }, () => { if (!stop) setStatus("unavailable"); });
    store.products({ ids: productIds }).then(({ products: found }) => {
      if (stop) return;
      // Only one-month and one-year plans, in the order of lib/apple-iap/config.ts. Prices come from StoreKit only.
      const known = productIds.flatMap(id => found.filter(p => p.id === id && p.periodValue === 1 &&
        (p.periodUnit === "month" || p.periodUnit === "year")));
      setProducts(known);
      if (!known.length) setStatus("unavailable");
    }, () => { if (!stop) setStatus("unavailable"); });
    // Renewals, Ask to Buy approvals and redelivered transactions go to the server too, while signed in.
    const listening = store.addListener("transaction", ({ signedTransaction }) => {
      if (signedIn) deliver([signedTransaction], false);
    });
    return () => {
      stop = true;
      gone.current = true;
      removeListener(listening);
    };
  }, [productIds, signedIn, accountHash]); // eslint-disable-line react-hooks/exhaustive-deps

  async function buy(productId: string) {
    const store = appleStore();
    if (!store || !signedIn || busy) return;
    if (!slotsFilled) return; // J01-2, J01-3: never a purchase without the UK information and the renewal line.
    setBusy(true);
    try {
      // J01-5: the server first says whether this account may buy, and gives the token Apple links the purchase to.
      const start = await startPurchase(productId, store);
      if (start.kind === "sign-in") return setStatus("signIn");
      if (start.kind === "refused") return setStatus("notNow");
      if (start.kind === "unavailable") return setStatus("unavailable"); // The server's token is unusable: no sheet.
      if (start.kind === "failed") return setStatus("failed"); // No sheet opened: nothing was bought.
      const result = await store.purchase({ productId, appAccountToken: start.accountToken });
      if (result.status === "purchased-verified" && result.signedTransaction) {
        setStatus("confirming");
        deliver([result.signedTransaction], false, accountHash ?? start.account);
      } else if (result.status === "purchased-verified" || result.status === "purchased-unverified" || result.status === "pending") {
        setStatus("awaiting"); // Payment may already have happened: never a failure, never another purchase.
      } else if (result.status === "failed") setStatus("failed");
      // Cancelled: nothing changes.
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  /** J01-7: available whether or not products loaded, only while signed in, and every outcome shows. */
  async function restore() {
    const store = appleStore();
    if (!store || !signedIn || busy) return;
    setBusy(true);
    try {
      const { signedTransactions } = await store.restore();
      if (signedTransactions.length) {
        setStatus("confirming");
        deliver(signedTransactions, true);
      } else setStatus("nothing");
    } catch {
      setStatus("failed");
    } finally {
      setBusy(false);
    }
  }

  /** J01-9: if Apple's sheet cannot show, Apple's subscriptions page instead, so a parent can always cancel. */
  async function manage() {
    try {
      const store = appleStore();
      if (!store) throw new Error("Unavailable");
      await store.manageSubscriptions();
    } catch {
      window.location.assign(APPLE_SUBSCRIPTIONS_URL);
    }
  }

  const signIn = `/sign-in?next=${encodeURIComponent(APPLE_PAYWALL_PATH)}`;
  const canBuy = signedIn && looked && slotsFilled && !NO_BUYING.includes(status);
  const line = (text: string | null) => text ? <p role="status">{text}</p> : null;
  return (
    <main className="app-membership" data-kw-apple-paywall="">
      <h1>{copy.heading}</h1>
      {status === "unavailable" ? <p role="status">{copy.unavailable}</p> : null}
      {status === "confirming" ? <p role="status">{copy.confirming}</p> : null}
      {status === "awaiting" ? line(gated.awaiting ?? copy.confirming) : null}
      {status === "otherAccount" ? line(gated.otherAccount) : null}
      {status === "needsSupport" ? line(gated.needsSupport) : null}
      {status === "notNow" ? line(gated.notNow) : null}
      {status === "nothing" ? line(gated.nothingToRestore) : null}
      {status === "failed" ? <p role="alert">{copy.failed}</p> : null}
      {!signedIn || status === "signIn" ? <p><a href={signIn}>{copy.signIn}</a></p> : null}
      {line(gated.prePurchase)}
      {products?.length ? (
        <ul>
          {products.map(product => (
            <li key={product.id}>
              <h2>{product.displayName}</h2>
              <p>{product.displayPrice}</p>
              <p>{product.periodUnit === "month" ? copy.monthly : copy.yearly}</p>
              {line(product.id.includes(".familyplus.") ? gated.tierPlus : gated.tierFamily)}
              {canBuy ? (
                <button type="button" disabled={busy} onClick={() => void buy(product.id)}>{copy.subscribe}</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {line(gated.renewal)}
      <p>{copy.terms}</p>
      <p><a href="/terms">{copy.termsLink}</a> · <a href="/privacy">{copy.privacyLink}</a></p>
      <p>
        <button type="button" disabled={busy || !hasStore || !signedIn} onClick={() => void restore()}>{copy.restore}</button>{" "}
        <button type="button" onClick={() => void manage()}>{copy.manage}</button>
      </p>
    </main>
  );
}
