"use client";

import React, { useEffect, useState } from "react";
import { APPLE_PAYWALL_PATH } from "../../lib/apple-iap/config";
import { APPLE_EULA_URL, APPLE_SUBSCRIPTIONS_URL } from "../../lib/apple-iap/paths";
import { brand } from "../../lib/brand";
import { isPreviewSite } from "../../lib/preview";
import type { ApplePaywallGatedCopy, AppleScreenCopy } from "../../lib/apple-iap/copy";
import { KEY_FACTS, keyFactsReady, planFacts, planIncludes } from "../../lib/apple-iap/facts";
import { appleStore, deliverTransaction, newAttempt, releasePurchase, removeListener, startPurchase, waitingPurchase, type Sent, type StoreProduct } from "./transactions";

export { appleStore, sendTransaction, type AppleStore, type StoreProduct } from "./transactions";

/**
 * What the screen shows (roll-46 J01-5, J01-6, J01-7):
 *  - confirming: bought or restored, and the server has not yet recorded it (5xx, offline): retried with backoff;
 *  - awaiting: Apple took the payment but the phone could not verify it. Unverified stays
 *    "awaiting" here for good: the phone never sends what it couldn't verify, and the server learns of the purchase
 *    from Apple (its notifications, and the catch-up timer) instead;
 *  - otherAccount, needsSupport: the server kept the purchase (409); notNow: start refused (409), so no sheet;
 *  - signIn: the server asked for sign-in (401, or "sign in again" for an unlinked purchase): the purchase is kept;
 *  - uncertain (roll-85 Q05 W2.11): the purchase call itself broke after Apple's sheet may have opened, so nobody knows
 *    whether it went through: never "failed", never Subscribe again on this screen. Roll-106 Q07 J01-2: also a pending purchase
 *    (Ask to Buy, or a check by the bank), now or when the screen opens again, because Apple never tells the app of a refusal;
 *  - failed: StoreKit failed. Subscribe stays, and so does the server's place (see buy); unavailable: no products.
 * What Restore found is a message of its own beside these (roll-117 Q01 J01-3).
 * Every state after a purchase or restore hides the buy buttons, so nothing ever invites a second purchase.
 * While their wording is pending Ben, awaiting and uncertain fall back to the approved "confirming" line; otherAccount,
 * needsSupport, notNow and nothing show no line at all (docs/launch/APPLE-SUBSCRIPTIONS.md).
 */
type Status = "idle" | "confirming" | "awaiting" | "uncertain" | "otherAccount" | "needsSupport" | "notNow" | "signIn" |
  "failed" | "unavailable";
/** One press of Subscribe. token: the start answer's, so its place can be given back after somebody else has signed in. Unsure: Apple said it failed once. */
type Attempt = { readonly id: string; unsure: boolean; token?: string; release?: Promise<boolean> };
/**
 * What this screen knows about one signed-in account. A refresh, or switching away and back, keeps it (roll-141).
 * rest: a payment that nobody can rule out, whatever the screen shows now. Nothing here clears it.
 */
type Owner = { attempt: Attempt | null; rest: Unresolved | "idle"; delivering: number; restoring: boolean; sheet: boolean };
type Unresolved = "awaiting" | "uncertain" | "otherAccount" | "needsSupport" | "signIn";
const NO_BUYING: readonly Status[] = ["confirming", "awaiting", "uncertain", "otherAccount", "needsSupport", "notNow", "signIn", "unavailable"];

/**
 * A purchase already under way (waiting for a parent, unverified, or not yet recorded). Restore that brings nothing, or fails, proves
 * nothing about it, so only its own line stays on the screen.
 */
const UNDER_WAY: readonly Status[] = ["confirming", "awaiting", "uncertain"];

/** J01-5: once the server has recorded the purchase, the account page shows the membership as it now stands. */
export const COMPLETED_PATH = "/account";

/**
 * What a plan costs, in its own approved words. What Apple bills stands out, and for a yearly plan what that comes to a month is
 * smaller, under it (Apple 3.1.2(c), roll-112 Q01 J01-5).
 * The (?<=) below needs Safari 16.4. This screen only opens in our iPhone app, which needs iOS 17 or later (IPHONEOS_DEPLOYMENT_TARGET in
 * project.pbxproj), so every phone that shows it has that (roll-117 Q01 J01-1, kept as it is).
 */
function Costs({ text }: { text: string }) {
  const [billed, ...rest] = text.split(/(?<=\.) (?=[A-Z])/);
  return <><strong className="kw-apple-price">{billed}</strong>{rest.map(sentence => <React.Fragment key={sentence}>{" "}
    <span className={sentence.startsWith("That works out at") ? "kw-apple-monthly" : "kw-apple-least"}>{sentence}</span></React.Fragment>)}</>;
}

/**
 * accountHash: the signed-in account's mark (lib/billing/apple/account-mark.ts), or null when nobody is signed in. Required,
 * so the screen always knows whose purchase it may finish.
 */
export function ApplePaywall({ copy, gated, productIds, signedIn, accountHash, buying = true, reviewer = false }: {
  copy: AppleScreenCopy; gated: ApplePaywallGatedCopy; productIds: readonly string[]; signedIn: boolean;
  accountHash: string | null;
  /**
   * Roll-85 Q02 J01-1, J01-4: false when this adult may not start a purchase here (sales closed, or something already pays
   * for them): Restore and Manage only, with no plans and no Subscribe.
   */
  buying?: boolean;
  /** Apple's own reviewer. Only then is Apple's signed record of the app download sent, as the privacy notice says (CLM-1227-047). */
  reviewer?: boolean;
}) {
  const [products, setProducts] = useState<StoreProduct[] | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [busy, setBusy] = useState(false);
  const [hasStore, setHasStore] = useState(false);
  const [looked, setLooked] = useState(false); // Whether StoreKit has said if an earlier purchase is still waiting.
  // Each look at the store: gone once the screen has closed, refreshed or changed account.
  const [life] = useState({ current: { gone: false } });
  // Each account's own record, and whose screen this is. Nothing of one account ever shows, or is sent, for another.
  const [owners] = useState(() => new Map<string, Owner>());
  const [shownFor] = useState({ current: null as Owner | null });
  /** What the last Restore came to, when it brought nothing. It never changes the buy buttons. */
  const [restored, setRestored] = useState<"nothing" | "failed" | null>(null);
  // J01-1 to J01-3: no buy button until what the plan includes and all the UK information are approved, and shown with its own prices.
  // The preview site (no payments) still shows the buttons, so the screen can be tried there.
  const factsReady = keyFactsReady(gated);
  const informed = (product: StoreProduct) => isPreviewSite() || (factsReady && planFacts(gated, product) !== null && planIncludes(gated, product) !== null);

  /** Whether the screen is open and still about this account. A refresh doesn't change that. */
  const live = (owner: Owner) => shownFor.current === owner && !life.current.gone;
  /** Something may already be paid for, or is being looked for: no sheet opens over it. */
  const unresolved = (owner: Owner) => owner.rest !== "idle" || owner.delivering > 0 || owner.restoring;
  function hold(owner: Owner, state: Unresolved) {
    owner.rest = state;
    if (live(owner)) setStatus(state);
  }

  /**
   * J01-5: what the server's answers come to. Recorded (and so finished) anywhere: the account page.
   * Unconfirmed (recorded, but the answer named no account to compare): finished nowhere, and the account page says how it stands.
   */
  function settle(results: Sent[], owner: Owner) {
    // Still counted as under way, so no sheet opens and no button comes back while the next page loads.
    if (live(owner) && results.some(r => r.kind === "recorded" || r.kind === "unconfirmed")) return window.location.assign(COMPLETED_PATH);
    owner.delivering -= 1;
    if (!live(owner)) {
      // It may have been judged under somebody else's sign-in, so only that it is not settled is remembered.
      if (results.some(r => r.kind !== "recorded" && r.kind !== "over")) hold(owner, "uncertain");
      return;
    }
    if (results.some(r => r.kind === "sign-in")) hold(owner, "signIn");
    else if (results.some(r => r.kind === "kept" && r.reason === "other_account")) hold(owner, "otherAccount");
    else if (results.some(r => r.kind === "kept")) hold(owner, "needsSupport");
    // Roll-113 H04 J01-2: all of them ended long ago for an account that has gone. They can buy again, unless something else is
    // still unresolved (roll-141 J01-3).
    else if (owner.delivering === 0 && results.every(r => r.kind === "over")) setStatus(now => now === "confirming" ? owner.rest : now);
    // Retry: still confirming. The transaction stays unfinished for StoreKit to redeliver.
  }

  /** account: who must be signed in for the purchase to be finished here (the page's, or this purchase's start answer). */
  function deliver(signedTransactions: string[], restore: boolean, owner: Owner, account = accountHash) {
    const store = appleStore();
    if (!store) return;
    owner.delivering += 1;
    if (live(owner)) setStatus("confirming");
    void Promise.all(signedTransactions.map(jws => deliverTransaction(store, jws, restore, () => !live(owner), account)))
      .then(results => settle(results, owner));
  }

  /** Takes in what StoreKit holds for this account. False: nothing. */
  function found({ signedTransactions, unverified = 0, waiting }: { signedTransactions: string[]; unverified?: number; waiting?: { account: string }[] },
    restore: boolean, owner: Owner): boolean {
    // Ask to Buy still waiting for a parent: not unfinished yet, so only the phone's own note says so. Another
    // account's request on this phone is not this adult's purchase, and says nothing here. A parent may have declined it.
    const asked = Array.isArray(waiting) && waiting.some(({ account }) => !account || account === accountHash);
    if (unverified > 0) hold(owner, "awaiting"); // Roll-85 Q02 J01-5: possibly paid, never "nothing found".
    else if (asked) hold(owner, "uncertain");
    if (signedTransactions.length) deliver(signedTransactions, restore, owner);
    return unverified > 0 || asked || signedTransactions.length > 0;
  }

  useEffect(() => {
    const previous = life.current;
    const showing = { gone: false };
    life.current = showing;
    const key = JSON.stringify([signedIn, accountHash]);
    const owner: Owner = owners.get(key) ?? { attempt: null, rest: "idle", delivering: 0, restoring: false, sheet: false };
    owners.set(key, owner);
    if (shownFor.current && shownFor.current !== owner) {
      // Another account (or signed in or out) since the last look: start again, so nothing shown is about the other one.
      setStatus(owner.delivering ? "confirming" : owner.rest);
      setRestored(null);
      setLooked(false);
      setBusy(owner.restoring || owner.sheet);
    } else if (previous.gone) setBusy(owner.restoring || owner.sheet); // A refresh: Apple's sheet or Restore may still be open.
    shownFor.current = owner;
    const store = appleStore();
    if (!store) {
      setStatus("unavailable");
      return;
    }
    setHasStore(true);
    // Bought before and not yet confirmed, then the screen was closed: never show a buy button over it.
    if (signedIn) store.unfinished().then(held => {
      if (showing.gone) return;
      found(held, false, owner);
      setLooked(true);
    }, () => { if (!showing.gone) setStatus(now => UNDER_WAY.includes(now) ? now : "unavailable"); });
    if (buying) store.products({ ids: productIds }).then(({ products: offered }) => {
      if (showing.gone) return;
      // Only one-month and one-year plans, in the order of lib/apple-iap/config.ts. Prices come from StoreKit only.
      const known = productIds.flatMap(id => offered.filter(p => p.id === id && p.periodValue === 1 &&
        (p.periodUnit === "month" || p.periodUnit === "year")));
      setProducts(known);
      // Never over what an earlier purchase shows (confirming, awaiting): only an untouched screen says "not available".
      if (!known.length) setStatus(now => now === "idle" ? "unavailable" : now);
    }, () => { if (!showing.gone) setStatus(now => now === "idle" ? "unavailable" : now); });
    // Renewals, Ask to Buy approvals and redelivered transactions go to the server too, while signed in.
    const listening = store.addListener("transaction", ({ signedTransaction }) => {
      if (!signedIn || showing.gone) return;
      // Roll-85 Q05 W2.4, Q02 J01-4: Subscribe goes the moment a transaction arrives, before the server has answered.
      setRestored(null); // Something was found after all.
      deliver([signedTransaction], false, owner);
    });
    // Roll-85 Q02 J01-5: one the phone couldn't verify may already be paid for: waiting, and no Subscribe.
    const unverified = store.addListener("unverified", () => {
      if (signedIn && !showing.gone) hold(owner, "awaiting");
    });
    return () => {
      showing.gone = true;
      removeListener(listening);
      removeListener(unverified);
    };
  }, [productIds, signedIn, accountHash, buying]); // eslint-disable-line react-hooks/exhaustive-deps

  /** The server holds a place for 26 hours from the start, so every way out that surely bought nothing gives it back. */
  function giveBack(owner: Owner, press: Attempt) {
    if (owner.attempt !== press || press.unsure) return;
    press.release = releasePurchase(press.id, press.token);
    return press.release;
  }

  async function buy(product: StoreProduct) {
    const productId = product.id;
    const store = appleStore();
    const owner = shownFor.current;
    if (!store || !owner || !signedIn || busy || owner.sheet || unresolved(owner)) return;
    if (!buying || !informed(product)) return; // J01-2, J01-3: never a purchase without the UK information and the renewal line.
    const showing = life.current;
    let opened = false;
    setBusy(true);
    setRestored(null);
    try {
      // Roll-106 Q07 J01-2: looked at again now, not only when the screen opened: an earlier purchase may have moved on since. The phone's
      // note of a waiting one goes after 24 hours, which proves nothing, so the server is asked next as well.
      const held = await store.unfinished();
      if (showing.gone || found(held, false, owner)) return;
      // An earlier press may still be giving its place back. Never reuse its id until it has answered.
      const prior = owner.attempt;
      const released = prior?.release && await prior.release;
      if (showing.gone || owner.attempt !== prior || unresolved(owner)) return;
      // A retry keeps the reservation, but its late answers are told apart from the earlier press's.
      const press: Attempt = { id: prior && !released ? prior.id : newAttempt(), unsure: prior?.unsure ?? false };
      owner.attempt = press;
      // J01-5: the server first says whether this account may buy, and gives the token Apple links the purchase to.
      const start = await startPurchase(productId, press.id, accountHash, reviewer ? store : null);
      if (start.kind === "go") press.token = start.accountToken;
      // No sheet: the screen closed, refreshed or changed account while the server answered, or a payment nobody can rule out turned up
      // meanwhile (roll-141 J01-3, J01-4).
      if (showing.gone || owner.attempt !== press || owner.sheet || unresolved(owner)) {
        if (start.kind === "go") await giveBack(owner, press);
        return;
      }
      if (start.kind === "sign-in") return setStatus("signIn");
      if (start.kind === "refused") return setStatus("notNow");
      if (start.kind === "unavailable" || start.kind === "failed") { // No sheet opened, so nothing was bought. Unavailable: the server's token is unusable.
        setStatus(start.kind);
        await giveBack(owner, press);
        return;
      }
      // Roll-85 Q02 J01-3: the server's answer must be about the adult this screen belongs to (the page always passes
      // that adult's mark when someone is signed in). Another account has signed in since the screen was drawn: no
      // sheet, and the screen asks to sign in again.
      if (accountHash !== null && start.account !== accountHash) {
        setStatus("signIn");
        await giveBack(owner, press);
        return;
      }
      opened = owner.sheet = true;
      const result = await store.purchase({ productId, appAccountToken: start.accountToken, account: start.account,
        ...(start.testShopOnly ? { testShopOnly: true } : {}) });
      // Whatever Apple says is about this account, also after a refresh. While another account is signed in, nothing is sent for it
      // except its place given back: a purchase stays unfinished in StoreKit until its own account returns.
      const shown = shownFor.current === owner;
      if (result.status === "purchased-verified" && result.signedTransaction) {
        if (shown) deliver([result.signedTransaction], false, owner, accountHash ?? start.account);
      } else if (result.status === "purchased-verified" || result.status === "purchased-unverified") {
        hold(owner, "awaiting"); // Payment may already have happened: never a failure, never another purchase.
      } else if (result.status === "pending") {
        hold(owner, "uncertain"); // Waiting for a parent or the bank, who may say no.
        if (shown) void waitingPurchase(productId, press.id, accountHash);
      }
      // After Apple's sheet, "failed" can very rarely follow a payment that went through. The place is kept, so the website can't take a
      // second one, and the same attempt may be pressed again here. A later Cancel says nothing about this one either (roll-122 J01-3).
      // Only when the app says that no sheet opened is it given back.
      else if (result.status === "failed") {
        if (live(owner) && !unresolved(owner)) setStatus("failed");
        if (result.sheetOpened === false) await giveBack(owner, press); else press.unsure = true;
      }
      else await giveBack(owner, press); // Cancelled: nothing was bought, and nothing changes on the screen.
    } catch {
      // Roll-85 Q05 W2.11: once Apple's sheet may have opened, a broken answer says nothing about the payment.
      if (opened) hold(owner, "uncertain");
      else if (!showing.gone && !unresolved(owner)) setStatus("failed");
    } finally {
      if (opened) owner.sheet = false;
      // A press that a refresh ended before any sheet no longer has the buttons.
      if (live(owner) && (opened || !showing.gone)) setBusy(false);
    }
  }

  /** J01-7: available whether or not products loaded, only while signed in, and every outcome shows. */
  async function restore() {
    const store = appleStore();
    const owner = shownFor.current;
    if (!store || !owner || !signedIn || busy || owner.restoring || owner.sheet) return;
    owner.restoring = true;
    setBusy(true);
    setRestored(null);
    setStatus(now => now === "failed" ? "idle" : now); // About an earlier press of Subscribe, not this one.
    try {
      const held = await store.restore();
      // Another account is signed in: nothing is sent for this one, but what may be paid for is remembered.
      if (shownFor.current !== owner) {
        if (held.signedTransactions.length || (held.unverified ?? 0) > 0) hold(owner, "uncertain");
      } else if (!found(held, true, owner) && live(owner)) setRestored("nothing");
    } catch {
      if (live(owner)) setRestored("failed");
    } finally {
      owner.restoring = false;
      if (live(owner)) setBusy(false);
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
  const canBuy = buying && signedIn && looked && !NO_BUYING.includes(status);
  // role=status only on the result of what the person just did; the screen's standing words are plain text.
  const line = (text: string | null) => text ? <p role="status">{text}</p> : null;
  const plain = (text: string | null) => text ? <p>{text}</p> : null;
  /** Roll-85 Q05: "email us" in the line is a link to the support address (no new words). */
  const withEmail = (text: string | null) => {
    const at = text?.indexOf("email us") ?? -1;
    if (!text || at < 0) return line(text);
    return <p role="status">{text.slice(0, at)}<a href={`mailto:${brand.supportEmail}`}>email us</a>{text.slice(at + 8)}</p>;
  };
  /** Each plan's name and price, so its Subscribe button is read with them (no new words). */
  const planId = (productId: string, part: "name" | "price") => `kw-plan-${productId.replace(/[^a-z0-9]/gi, "-")}-${part}`;
  return (
    <main className="app-membership" data-kw-apple-paywall="">
      <h1>{copy.heading}</h1>
      {status === "unavailable" ? <p role="status">{copy.unavailable}</p> : null}
      {status === "confirming" ? <p role="status">{copy.confirming}</p> : null}
      {status === "awaiting" ? line(gated.awaiting ?? copy.confirming) : null}
      {/* Roll-85 Q05 W2.11: its own line once approved (CLM-400-350); until then the approved "confirming" line, which
          never says that nothing was bought. */}
      {status === "uncertain" ? line(gated.uncertain ?? copy.confirming) : null}
      {status === "otherAccount" ? line(gated.otherAccount) : null}
      {status === "needsSupport" ? withEmail(gated.needsSupport) : null}
      {status === "notNow" ? line(gated.notNow) : null}
      {restored === "nothing" && !UNDER_WAY.includes(status) ? line(gated.nothingToRestore) : null}
      {status === "failed" || (restored === "failed" && !UNDER_WAY.includes(status)) ? <p role="alert">{copy.failed}</p> : null}
      {!signedIn || status === "signIn" ? <p><a href={signIn}>{copy.signIn}</a></p> : null}
      {factsReady && products?.length ? (
        // J01-2: all together, apart from everything else, straight before the plans and with nothing to open or follow.
        <section aria-labelledby="kw-plan-facts" className="my-4 border p-4">
          <h2 id="kw-plan-facts">{gated.factsHeading}</h2>
          <ul>
            {products.map(product => ({ id: product.id, text: planFacts(gated, product) }))
              .map(({ id, text }) => text ? <li key={id}><Costs text={text} /></li> : null)}
            {KEY_FACTS.map(key => <li key={key}>{gated[key]}</li>)}
          </ul>
          {/* Roll-85 Q05: all the subscription information in one place, which links Apple's own terms. */}
          <p><a href="/terms#apple">{gated.appleTermsLink}</a></p>
        </section>
      ) : null}
      {/* Roll-85 Q05: how Apple charges, on its own and above the first Subscribe button. */}
      {plain(copy.terms)}
      {products?.length ? (
        <ul>
          {products.map(product => (
            <li key={product.id}>
              <h2 id={planId(product.id, "name")}>{product.displayName}</h2>
              <p id={planId(product.id, "price")} className="kw-apple-price">{product.displayPrice}</p>
              <p>{product.periodUnit === "month" ? copy.monthly : copy.yearly}</p>
              {plain(planIncludes(gated, product))}
              {canBuy && informed(product) ? (
                <button type="button" disabled={busy} onClick={() => void buy(product)}
                  aria-describedby={`${planId(product.id, "name")} ${planId(product.id, "price")}`}>{copy.subscribe}</button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <p><a href="/terms">{copy.termsLink}</a> <span aria-hidden="true">·</span> <a href="/privacy">{copy.privacyLink}</a>
        {gated.eulaLink ? <> <span aria-hidden="true">·</span> <a href={APPLE_EULA_URL}>{gated.eulaLink}</a></> : null}</p>
      <p>
        <button type="button" disabled={busy || !hasStore || !signedIn} onClick={() => void restore()}>{copy.restore}</button>{" "}
        <button type="button" onClick={() => void manage()}>{copy.manage}</button>
      </p>
    </main>
  );
}
