/** Server-only erasure boundary. Provider deletion is injectable; never sends email. */
import { createHash, createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckoutIntent } from "./checkout";
import { nativeTerminalUnpaid, stripeConfig } from "./billing/fulfilment";
import { appOrigin } from "./auth/policy";
import { recentlyProved } from "./auth/renewal";

export type TerminalProof = { intent: string; provider_session: string | null; billing_off?: true };
type TerminalUnpaid = (intent: CheckoutIntent) => Promise<string>;
const nativeTerminal: TerminalUnpaid = async intent => {
  const config = stripeConfig(); const origin = appOrigin();
  if (!config || !origin) throw new Error("payment_in_progress");
  return nativeTerminalUnpaid(config, origin)(intent);
};

/**
 * Provider proof, read only at Stripe, that each of the adult's unpaid, unretired checkouts has ended (expired, or a cancelled
 * payment), so erasure may retire them. Throws payment_in_progress when any checkout may still be paid. SQL
 * rechecks and retires under the billing user lock.
 */
export async function terminalProofs(db: SupabaseClient, userId: string,
  terminalUnpaid: TerminalUnpaid = nativeTerminal): Promise<TerminalProof[]> {
  const pending = await db.from("billing_intents")
    .select("id,tier,plan,amount_pence,currency,price_id,session_id,created_at,provider_context")
    .eq("user_id", userId).is("paid_at", null).eq("refunded", false).is("retired_at", null);
  if (pending.error || !pending.data) throw new Error("payment_in_progress");
  const proofs: TerminalProof[] = [];
  for (const row of pending.data) {
    if (!row.session_id) {
      // Billing off proves nothing about a checkout Stripe already knows. One without a session was never handed to anyone.
      if (process.env.BILLING_MODE === "off") {
        proofs.push({ intent: row.id, provider_session: null, billing_off: true });
        continue;
      }
      // Never reached Stripe, so there is nothing to prove. Set it aside, or it would hold the account for good.
      if ((await db.rpc("kws_retire_unstarted", { intent: row.id })).error) throw new Error("payment_in_progress");
      continue;
    }
    let provider_session: string;
    try {
      provider_session = await terminalUnpaid({ id: row.id, tier: row.tier, plan: row.plan, amountPence: row.amount_pence,
        currency: row.currency, priceId: row.price_id, sessionId: row.session_id,
        createdAt: row.created_at, providerContext: row.provider_context });
    } catch { throw new Error("payment_in_progress"); }
    if (provider_session !== row.session_id) throw new Error("payment_in_progress");
    proofs.push({ intent: row.id, provider_session });
  }
  return proofs;
}

/** What the database itself refused, so the whole step was undone. Anything else, even with the same words in it, proves nothing. */
export const refusal = (error: { code?: string; message: string }) => error.code === "P0001" ? error.message : "erasure_unavailable";

/** Read-only proof first; SQL rechecks and retires under the billing user lock. */
export async function eraseAccount(db: SupabaseClient, userId: string, subject: string, receipt: string,
  terminalUnpaid: TerminalUnpaid = nativeTerminal): Promise<void> {
  const proofs = await terminalProofs(db, userId, terminalUnpaid);
  const { error } = await db.rpc("kwe_erase_account", { subject, receipt_hash: receiptHash(receipt), terminal_proofs: proofs });
  if (error) throw new Error(refusal(error));
}

export const ERASURE_COOKIE = "kw_erasure_retry";
/**
 * The receipt, then the opaque name of the adult it was issued to (lib/household/adult-tag.ts). A deletion finished
 * with it alone can then still say whose it was, once the account itself has gone (Astra Q12 J01-6).
 */
export const receiptCookie = (receipt: string, adult: string | null) => adult ? `${receipt}.${adult}` : receipt;
export function readReceipt(value: string | undefined): { receipt: string; adult: string | null } | null {
  const [, receipt, adult] = /^([a-f0-9]{64})(?:\.([A-Za-z0-9+/]{43}=))?$/.exec(value ?? "") ?? [];
  return receipt ? { receipt, adult: adult ?? null } : null;
}
export const receiptHash = (receipt: string) => createHash("sha256").update(receipt).digest("hex");
export function erasureReceipt(subject: string): string {
  const key = process.env.ERASURE_RECEIPT_SECRET;
  if (!key || key.trim().length < 32 || key === process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("erasure_unavailable");
  return createHmac("sha256", key).update(`account-erasure:${subject}`).digest("hex");
}
export async function deleteProviderUser(db: SupabaseClient, subject: string): Promise<void> {
  const { error } = await db.auth.admin.deleteUser(subject);
  // An already deleted user is the successful retry of the same operation. Only a real 404 says so, never a redirect's body.
  if (error && !(error.status === 404 && error.code === "user_not_found")) throw new Error("provider_deletion_pending");
}
export async function finishErasure(db: SupabaseClient, receipt: string,
  removeProvider: (subject: string) => Promise<void> = subject => deleteProviderUser(db, subject)): Promise<void> {
  const hash = receiptHash(receipt);
  const read = async () => {
    const job = await db.from("kwe_erasure_jobs").select("subject").eq("receipt_hash", hash).maybeSingle();
    if (job.error || !job.data) throw new Error("erasure_unavailable");
    return job.data.subject as string | null;
  };
  const subject = await read();
  if (subject === null) return;
  await removeProvider(subject);
  const done = await db.from("kwe_erasure_jobs").update({ subject: null }).eq("receipt_hash", hash);
  // An update that matched no job reports no error, so the finished job is read back.
  if (done.error || await read() !== null) throw new Error("erasure_unavailable");
}

/** Deletion needs an emailed link or code from the last ten minutes. A renewed session never counts as one. */
export const freshForDeletion = (signedInAt: number | undefined, now = Date.now()) => recentlyProved(signedInAt, 600, now);

export async function deletionState(db: SupabaseClient, adult: string): Promise<{ due: string | null; pending: boolean }> {
  const { data, error } = await db.rpc("kwe_deletion_state", { adult });
  if (error || typeof data?.pending !== "boolean" ||
      (data.due !== null && !Number.isFinite(Date.parse(data.due)))) throw new Error("erasure_unavailable");
  return data;
}
