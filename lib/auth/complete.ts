import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureAdultIdentity, identityStore, verifyProviderIdentity } from "./session";
import { AUTH_HEADERS, clearFlow, clearSession, cookieOptions, SESSION_COOKIE, SESSION_MAX_AGE, tokenExpiry } from "./policy";
import { keepSecondsLeft, KEPT_COOKIE, newKeptMark, RENEW_COOKIE, renewCookieValue } from "./renewal";
import { ERASURE_COOKIE, erasureReceipt, receiptHash } from "../account-erasure";

export type SignInFailure = "invalid" | "unavailable" | "link-required";

/**
 * Shared end of the emailed link and the emailed code: confirm the requested address, link the adult,
 * and set this browser's session. `renewToken` is passed only when the adult ticked "Keep me signed in". Returns a failure reason instead of a response when anything is wrong.
 */
export async function completeSignIn(
  client: SupabaseClient, db: SupabaseClient, token: string | undefined, requestedEmail: string, destination: URL,
  renewToken?: string,
): Promise<NextResponse | SignInFailure> {
  if (!token) return "invalid";
  const expiresAt = tokenExpiry(token);
  const remaining = expiresAt === null ? 0 : Math.floor(expiresAt - Date.now() / 1000);
  if (remaining <= 0) return "invalid";
  const verified = await verifyProviderIdentity(client, token);
  if (!verified || verified.email.toLowerCase() !== requestedEmail.toLowerCase()) return "invalid";
  try {
    if (!(await ensureAdultIdentity(verified, identityStore(db)))) return "link-required";
  } catch (error) {
    // A fresh verified sign-in may resume an unfinished provider deletion, but cannot recreate
    // the account or regain membership while it is pending (ULT-M1, from parked d331859).
    const pending = await db.from("kwe_erasure_jobs").select("subject").eq("subject", verified.id).maybeSingle();
    if (pending.error || !pending.data) throw error;
    // Bind the pending job to a freshly issued receipt for this verified subject, so a lost cookie or a
    // rotated server key never strands the deletion behind a receipt nobody holds.
    const receipt = erasureReceipt(verified.id);
    const rebound = await db.from("kwe_erasure_jobs").update({ receipt_hash: receiptHash(receipt) }).eq("subject", verified.id);
    if (rebound.error) throw error;
    const retry = NextResponse.redirect(new URL("/account/delete?state=retry", destination.origin), { status: 303, headers: AUTH_HEADERS });
    retry.cookies.set(ERASURE_COOKIE, receipt, cookieOptions(3600));
    clearSession(retry);
    clearFlow(retry);
    return retry;
  }
  const response = NextResponse.redirect(destination, { status: 303, headers: AUTH_HEADERS });
  response.cookies.set(SESSION_COOKIE, token, cookieOptions(Math.min(remaining, SESSION_MAX_AGE)));
  // Always replace the renewal cookie: an earlier tick, or another adult's, must not outlive this sign-in.
  const keep = renewToken ? keepSecondsLeft(token) : 0;
  const mark = keep ? newKeptMark() : "";
  response.cookies.set(RENEW_COOKIE, keep ? renewCookieValue(mark, renewToken!) : "", cookieOptions(keep));
  response.cookies.set(KEPT_COOKIE, mark, cookieOptions(keep));
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response);
  return response;
}
