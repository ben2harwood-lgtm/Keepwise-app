import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ensureAdultIdentity, identityStore, verifyProviderIdentity } from "./session";
import { AUTH_HEADERS, clearFlow, clearSession, cookieOptions, dropSignIns, SESSION_COOKIE, SESSION_MAX_AGE, tokenExpiry } from "./policy";
import { CURRENT_COOKIE, currentMark, KEEP_SECONDS, keepSecondsLeft, KEPT_COOKIE, newKeptMark, newSignInId, RENEW_COOKIE, renewCookieValue } from "./renewal";
import { adultTag } from "../household/adult-tag";
import { isReviewerAddress, reviewerSignInOver } from "./reviewer";
import { ERASURE_COOKIE, erasureReceipt, receiptHash } from "../account-erasure";

export type SignInFailure = "invalid" | "unavailable" | "link-required";

/**
 * Shared end of the emailed link and the emailed code: confirm the requested address, link the adult,
 * and set this browser's session. `renewToken` is passed only when the adult ticked "Keep me signed in". Returns a failure reason instead of a response when anything is wrong.
 */
export async function completeSignIn(
  request: NextRequest, client: SupabaseClient, db: SupabaseClient, token: string | undefined, requestedEmail: string, destination: URL,
  renewToken?: string,
): Promise<NextResponse | SignInFailure> {
  if (!token) return "invalid";
  const expiresAt = tokenExpiry(token);
  const remaining = expiresAt === null ? 0 : Math.floor(expiresAt - Date.now() / 1000);
  if (remaining <= 0) return "invalid";
  const verified = await verifyProviderIdentity(client, token);
  if (!verified || verified.email.toLowerCase() !== requestedEmail.toLowerCase() || reviewerSignInOver(verified.email)) return "invalid";
  let adult: Awaited<ReturnType<typeof ensureAdultIdentity>>;
  try {
    adult = await ensureAdultIdentity(verified, identityStore(db));
    if (!adult) return "link-required";
  } catch (error) {
    // A fresh verified sign-in may resume an unfinished provider deletion, but cannot recreate
    // the account or regain membership while it is pending (ULT-M1, from parked d331859).
    const pending = await db.from("kwe_erasure_jobs").select("subject").eq("subject", verified.id).maybeSingle();
    if (pending.error || !pending.data) throw error;
    // Bind the pending job to a freshly issued receipt for this verified subject, so a lost cookie or a
    // rotated server key never strands the deletion behind a receipt nobody holds.
    const receipt = erasureReceipt(verified.id);
    const rebound = await db.from("kwe_erasure_jobs").update({ receipt_hash: receiptHash(receipt) }).eq("subject", verified.id).select("subject,receipt_hash");
    // An update that matched no job reports no error, and the receipt would then open nothing.
    if (rebound.error || rebound.data?.length !== 1 || rebound.data[0].subject !== verified.id || rebound.data[0].receipt_hash !== receiptHash(receipt)) throw error;
    const retry = NextResponse.redirect(new URL("/account/delete?state=retry", destination.origin), { status: 303, headers: AUTH_HEADERS });
    retry.cookies.set(ERASURE_COOKIE, receipt, cookieOptions(3600));
    clearSession(retry, request.cookies);
    clearFlow(retry);
    return retry;
  }
  // A store-review account is remembered by its account number, so it can never pay for real even if its address changes. The database
  // marks the usual addresses itself (kwa_r106_fixes.sql); this also covers an older one that is only in a setting.
  if (isReviewerAddress(verified.email) && (await db.rpc("kwa_mark_reviewer", { adult: adult.id })).error) return "unavailable";
  const response = NextResponse.redirect(destination, { status: 303, headers: AUTH_HEADERS });
  // An earlier sign-in here, or another adult's, must not outlive this one.
  dropSignIns(response, request.cookies);
  const id = newSignInId(adultTag(adult.id));
  // Another sign-in may be finishing at the same time, and its cookies aren't in this request. Only the one named here counts.
  response.cookies.set(CURRENT_COOKIE, currentMark(id), cookieOptions(KEEP_SECONDS));
  response.cookies.set(`${SESSION_COOKIE}-${id}`, token, cookieOptions(Math.min(remaining, SESSION_MAX_AGE)));
  const keep = renewToken ? keepSecondsLeft(token) : 0;
  if (keep) {
    const mark = newKeptMark();
    response.cookies.set(`${RENEW_COOKIE}-${id}`, renewCookieValue(mark, renewToken!), cookieOptions(keep));
    response.cookies.set(`${KEPT_COOKIE}-${id}`, mark, cookieOptions(keep));
  }
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response);
  return response;
}
