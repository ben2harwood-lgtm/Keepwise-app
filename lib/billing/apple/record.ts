import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../../access";
import { appleIapEnabled } from "../../apple-iap/config";
import { reviewPurchaseOn } from "../../apple-iap/review";
import { isReviewerAddress, isReviewPurchaser } from "../../auth/reviewer";
import { currentSubscription, readNotice, readPayment, type AppleStore, type AppleWorld } from "./store";

/**
 * Puts what Apple says about a subscription on record (kwa_apply in supabase/migrations/kwa_r85_fixes.sql). Whatever brought us here,
 * the app or a message from Apple, is only a reason to ask Apple how things stand now. So an old or repeated message can't undo a newer one.
 */
export interface Claim { adult: Pick<AccessUser, "id" | "email">; restore: boolean; fresh: boolean }
export type Recorded =
  | { outcome: "recorded" | "unclaimed"; access: "open" | "ended"; until: string | null }
  | { outcome: "repeat" | "forgotten" | "other_account" | "needs_support" | "sign_in_again" | "not_allowed" };

const fault = () => new Error("apple_record_unavailable");
/** Apple signed something about a purchase that its own list doesn't have, or doesn't have yet. */
export class UnknownToApple extends Error { constructor() { super("apple_purchase_unknown"); this.name = "UnknownToApple"; } }

export async function recordSubscription(db: SupabaseClient, store: AppleStore, original: string, where: AppleWorld,
  { claim, notice, known = false, fetcher = fetch }: { claim?: Claim; notice?: { id: string; kind: string; subtype: string | null }; known?: boolean; fetcher?: typeof fetch } = {}): Promise<Recorded> {
  if (where === "Production" && store.world !== "Production") return { outcome: "not_allowed" };
  const now = await currentSubscription(store, original, where, fetcher);
  // Apple signed the message but its own list doesn't have it yet, so ask again later.
  if (!now) throw new UnknownToApple();
  const { payment } = now;
  // Test purchases cost nothing. On the live site they count only for the reviewer accounts that may buy ("never had" and
  // "expired", lib/auth/reviewer.ts), and only while a review purchase, or buying at all, is switched on.
  const test = where === "Sandbox" && store.world === "Production";
  // And a real payment never counts for any reviewer address, so a review can't become a sale.
  // The daily check asks again before it gives time, because Apple may now name another account. A report that takes time away always
  // counts, and one that names no account changes nothing about whose it is.
  const gives = (now.status === "active" || now.status === "grace") && !payment.revoked_at;
  if ((test || where === "Production") && (!known || (gives && payment.token))) {
    let email = claim && (payment.token ?? claim.adult.id) === claim.adult.id ? claim.adult.email : null;
    if (!email && payment.token) {
      const { data, error } = await db.from("users").select("id,email").eq("id", payment.token).maybeSingle();
      if (error) throw fault();
      email = (data?.id === payment.token ? data.email as string | null : null) ?? null;
    }
    if (test && !(isReviewPurchaser(email) && (reviewPurchaseOn() || appleIapEnabled()))) return { outcome: "not_allowed" };
    if (!test && isReviewerAddress(email)) {
      // Real money was taken all the same. Support has to know before Apple is told we have dealt with it.
      const { error } = await db.rpc("kwa_reviewer_charged", { original });
      if (error) throw fault();
      return { outcome: "not_allowed" };
    }
  }
  const { data, error } = await db.rpc("kwa_apply", { e: { original, environment: where, own_only: test, plan: payment.plan, status: now.status,
    auto_renew: now.auto_renew, grace_until: now.grace_until, signed_at: now.signed_at, token: payment.token, transactions: [payment],
    notification: notice ?? null, claimer: claim?.adult.id ?? null, restore: claim?.restore ?? false, fresh: claim?.fresh ?? false } });
  if (error || !data || typeof data.outcome !== "string") throw fault();
  return data as Recorded;
}

/** What the app sent: one payment, signed by Apple. */
export async function recordFromApp(db: SupabaseClient, store: AppleStore, signed: unknown, claim: Claim, fetcher: typeof fetch = fetch): Promise<Recorded> {
  const payment = await readPayment(store, signed);
  return recordSubscription(db, store, payment.original, payment.world, { claim, fetcher });
}

/** One of Apple's messages. True once it is dealt with; it throws when Apple should send it again. */
export async function recordNotice(db: SupabaseClient, store: AppleStore, signed: unknown, fetcher: typeof fetch = fetch): Promise<true> {
  const { id, kind, subtype, world, signedPayment } = await readNotice(store, signed);
  // Apple asks what a customer has used before it decides on a refund. We never answer that: nobody has agreed to it.
  if (!signedPayment || kind === "CONSUMPTION_REQUEST" || (world === "Production" && store.world !== "Production")) {
    const { error } = await db.rpc("kwa_seen", { note: id, kind, subtype });
    if (error) throw fault();
    return true;
  }
  const payment = await readPayment(store, signedPayment);
  await recordSubscription(db, store, payment.original, payment.world, { notice: { id, kind, subtype }, fetcher });
  return true;
}
