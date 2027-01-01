import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../../../lib/access";
import { NextRequest, NextResponse } from "next/server";
import { getAdultSession, getAuthClient, verifyProviderIdentity } from "../../../lib/auth/session";
import { adultTag } from "../../../lib/household/adult-tag";
import { getDb } from "../../../lib/db";
import { canEndNow, deletionRefunds, memberSubscription } from "../../../lib/billing/membership-account";
import { processCancellation, requestCancellation } from "../../../lib/notices/acknowledgement";
import { sendAcknowledgement } from "../../../lib/notices/quick-send";
import { ERASURE_COOKIE, freshForDeletion, erasureReceipt, eraseAccount, finishErasure, readReceipt, receiptCookie } from "../../../lib/account-erasure";
import { signInHere } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, readPress, sameOriginPost } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function changeMembership(db: SupabaseClient, user: AccessUser, action: string, period: string | null, notifiedAt: Date) {
  const adult = user.id;
  const sub = await memberSubscription(db, user);
  if (!sub || sub.endedAt) return "membership";
  if (action === "queue" || action === "delete-now") {
    if (period !== sub.currentPeriodEnd || !["active", "trialing"].includes(sub.status)) return "membership";
  }
  if (action === "delete-now") {
    const { data, error } = await db.rpc("kwe_delete_now", { adult, sub: sub.id, period_end: sub.currentPeriodEnd, sent_at: notifiedAt.toISOString(),
      refunds: deletionRefunds(sub, notifiedAt).map(payment => payment.invoice) });
    const stored: { key: string; notified_at: string; action: "end-now" | "refund"; invoice_id: string | null }[] = Array.isArray(data) ? data : [];
    if (error || stored[0]?.action !== "end-now" || !stored.every(row => typeof row.key === "string" && typeof row.notified_at === "string")) return "held";
    for (const row of stored) sendAcknowledgement(db, row.key);
    // Every part is stored. If Stripe can't be asked now, the notices job asks again, and the page says it is being finished.
    // "recovery" because this membership is paid up, which the first attempt at an ordinary ending refuses.
    // The ending first, so nothing more is taken. One part that fails never keeps back another.
    for (const { action, invoice_id, key, notified_at } of stored) {
      await processCancellation(db, sub, { action, invoice_id, key, notified_at }, "recovery").catch(() => undefined);
    }
    return "ending";
  }
  if (action === "queue") {
    const queue = await db.rpc("kwe_queue_deletion", {
      adult, sub: sub.id, period_end: sub.currentPeriodEnd, sent_at: notifiedAt.toISOString(),
    });
    if (queue.error || typeof queue.data !== "boolean") return "held";
    if (queue.data) await requestCancellation(db, adult, sub, "cancel", null, notifiedAt);
    return "queued";
  }
  if (!canEndNow(sub.status)) return "membership";
  await requestCancellation(db, adult, sub, "end-now", null, notifiedAt);
  return "ending";
}

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const notifiedAt = new Date();
  let receipt = readReceipt(request.cookies.get(ERASURE_COOKIE)?.value)?.receipt;
  // The adult whose account it is, once we have checked it.
  let adultHere = readReceipt(request.cookies.get(ERASURE_COOKIE)?.value)?.adult ?? null;
  // The press made in the tab that asked. Every answer repeats it, so that tab, and no other, knows what became of it.
  let press: string | null = null;
  const go = (path: string) => NextResponse.redirect(new URL(`${path}${press ? `&press=${press}` : ""}`, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const back = (state: string) => go(`/account/delete?state=${state}`);
  const signIn = "/sign-in?next=/account/delete";
  const reauthenticate = () => go(signIn);
  const signInRequired = () => new NextResponse(`<main><p><a href="${signIn}">Sign in again</a> to review and confirm deletion.</p></main>`,
    { status: 401, headers: { ...AUTH_HEADERS, "Content-Type": "text/html; charset=utf-8" } });
  try {
    const form = await readAuthForm(request);
    const action = form.get("confirm");
    // Whose page this was (components/household/BrowserBoundary.tsx).
    const owner = form.get("owner");
    press = readPress(form.get("press"));
    const keys = [...form.keys()].filter(key => key !== "owner" && key !== "press");
    if (!action || !["delete", "queue", "delete-now", "unqueue", "end-now"].includes(action) ||
        (action === "queue" || action === "delete-now" ? keys.length !== 2 || !form.has("period") : keys.length !== 1)) return back("confirm");
    const db = getDb();
    if (!db) return back("retry");
    // The retry receipt is issued only after a freshly verified adult requests erasure.
    const session = await getAdultSession();
    if (session.status === "unavailable") return back("retry");
    if (session.status !== "authenticated" && (action !== "delete" ||
        (!receipt && (session.status === "expired" || session.status === "absent")))) return reauthenticate();
    if (session.status === "authenticated") {
      const adult = session.user.id;
      // Another adult may have signed in here since the page was made. Nothing of theirs changes (R73 J01-2).
      if (owner !== adultTag(adult)) return back("confirm");
      // Every change here needs a recent sign-in, calling a deletion off too (roll-113 G02 J01-5).
      if (!freshForDeletion(session.signedInAt)) return action === "unqueue" ? go("/sign-in?reason=pay&next=/account/delete") : reauthenticate();
      if (action === "unqueue") {
        const result = await db.rpc("kwe_cancel_deletion", { adult });
        return back(!result.error && result.data === true ? "cancelled" : "held");
      }
      const identity = await db.from("users").select("auth_subject,email").eq("id", session.user.id).single();
      if (identity.error || !identity.data?.auth_subject) return back("retry");
      const expected = erasureReceipt(identity.data.auth_subject);
      // A receipt left here by someone else's deletion is theirs, not this adult's. This adult is freshly checked, so their own
      // deletion goes on with their own receipt, which takes its place.
      if (action !== "delete") {
        try {
          const result = await changeMembership(db, session.user, action, form.get("period"), notifiedAt);
          return back(result);
        } catch { return back("held"); }
      }
      receipt = expected;
      adultHere = owner;
      try {
        await eraseAccount(db, session.user.id, identity.data.auth_subject, receipt, undefined, identity.data.email);
      } catch (error) {
        if (error instanceof Error && error.message === "payment_in_progress") return back("payment");
        if (error instanceof Error && error.message === "cancellation_pending") return back("ending");
        if (error instanceof Error && error.message === "subscription_live") return back("membership");
        throw error;
      }
    } else if (!receipt || (session.status === "unlinked" && signInHere(request.cookies)?.session)) {
      // Recover a lost first response: the provider may still confirm the old
      // session even though the account transaction has already removed its row.
      const token = signInHere(request.cookies)?.session;
      const client = session.status === "unlinked" && token ? getAuthClient() : null;
      const verified = client && token ? await verifyProviderIdentity(client, token) : null;
      if (!verified) return signInRequired();
      const expected = erasureReceipt(verified.id);
      if (receipt && receipt !== expected) return signInRequired();
      receipt = expected;
    }
    await finishErasure(db, receipt!);
    const response = back(`done${press && adultHere ? `&adult=${encodeURIComponent(adultHere)}` : ""}`);
    clearSession(response, request.cookies);
    clearFlow(response, request.cookies);
    // Keep the opaque completed receipt briefly so a repeated POST is harmless.
    response.cookies.set(ERASURE_COOKIE, receiptCookie(receipt!, adultHere), cookieOptions(3600, "/"));
    return response;
  } catch {
    const response = back("retry");
    if (receipt) response.cookies.set(ERASURE_COOKIE, receiptCookie(receipt, adultHere), cookieOptions(3600, "/"));
    return response;
  }
}
