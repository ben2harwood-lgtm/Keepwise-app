/**
 * Team 12: the purchase confirmation must reach the buyer before the membership starts (Consumer Contracts
 * Regulations 2013 reg 16(4)(b)). kws_access_window opens a membership only once its first payment's
 * confirmation has been given: the email was delivered (kwn_confirmation_given), or the buyer said they have the copy the
 * library lets them download while it waits. This reads the waiting confirmation and records both steps.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { confirmationFor, type NoticeDates } from "./job";
import type { Rendered } from "./templates";

export interface WaitingConfirmation { invoice: string; rendered: Rendered }

interface WaitingRow extends NoticeDates { invoice_id: string; plan: string; amount_pence: number; paid_at: string; renews_at: string;
  start_wording: string | null; start_requested_at: string | null }

/** The signed-in adult's first payment still waiting for its confirmation, or null. Throws if the database fails. */
export async function waitingConfirmation(db: SupabaseClient, adult: string, origin: string): Promise<WaitingConfirmation | null> {
  const result = await db.rpc("kwn_waiting_confirmation", { adult });
  if (result.error) {
    // Before kwn_confirmation.sql is applied there is no gate, so nothing can be waiting.
    if (["PGRST202", "42883"].includes(String(result.error.code ?? ""))) return null;
    throw new Error("notices_unavailable");
  }
  const row = ((result.data ?? []) as WaitingRow[])[0];
  return row ? { invoice: row.invoice_id, rendered: confirmationFor(origin, row) } : null;
}

/**
 * A copy of the confirmation for one of the adult's first payments (the latest when invoice is null), to
 * download again at any time, refunded ones included. Null when there is none.
 */
export async function purchaseCopy(db: SupabaseClient, adult: string, origin: string, invoice: string | null): Promise<WaitingConfirmation | null> {
  const result = await db.rpc("kwn_purchase_copy", { adult, invoice });
  if (result.error) {
    if (["PGRST202", "42883"].includes(String(result.error.code ?? ""))) return null;
    throw new Error("notices_unavailable");
  }
  const row = ((result.data ?? []) as (WaitingRow & { refunded: boolean })[])[0];
  return row ? { invoice: row.invoice_id, rendered: confirmationFor(origin, row) } : null;
}

/** For pages: the adult's latest first payment, as a copy to download, or null (also when it can't be read). */
export async function latestPurchaseCopyFor(adult: string): Promise<WaitingConfirmation | null> {
  const { getDb } = await import("../db"); const { appOrigin } = await import("../auth/policy");
  const db = getDb(); const origin = appOrigin();
  if (!db || !origin) return null;
  try { return await purchaseCopy(db, adult, origin, null); } catch { return null; }
}

/** Records that the adult's copy was sent to their browser. It may not have arrived, so this opens nothing. False when the payment isn't theirs. */
export async function confirmationDownloaded(db: SupabaseClient, adult: string, invoice: string, at = new Date()): Promise<boolean> {
  const result = await db.rpc("kwn_confirmation_downloaded", { adult, invoice, at: at.toISOString() });
  if (result.error) throw new Error("notices_unavailable");
  return result.data === true;
}

/** Records that the adult has their copy. False when the payment isn't theirs, or no copy was downloaded first. */
export async function confirmationSaved(db: SupabaseClient, adult: string, invoice: string, at = new Date()): Promise<boolean> {
  const result = await db.rpc("kwn_confirmation_saved", { adult, invoice, at: at.toISOString() });
  if (result.error) throw new Error("notices_unavailable");
  return result.data === true;
}

/** For the library's locked view: the waiting confirmation of this adult, or null (also when it can't be read). */
export async function confirmationWaitingFor(adult: string): Promise<WaitingConfirmation | null> {
  const { getDb } = await import("../db"); const { appOrigin } = await import("../auth/policy");
  const db = getDb(); const origin = appOrigin();
  if (!db || !origin) return null;
  try { return await waitingConfirmation(db, adult, origin); } catch { return null; }
}
