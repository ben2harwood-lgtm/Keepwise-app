import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../../../lib/access";
import { NextRequest, NextResponse } from "next/server";
import { getAdultSession, getAuthClient, verifyProviderIdentity } from "../../../lib/auth/session";
import { adultTag } from "../../../lib/household/adult-tag";
import { getDb } from "../../../lib/db";
import { canEndNow, memberSubscription } from "../../../lib/billing/membership-account";
import { requestCancellation } from "../../../lib/notices/acknowledgement";
import { ERASURE_COOKIE, freshForDeletion, erasureReceipt, eraseAccount, finishErasure } from "../../../lib/account-erasure";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, sameOriginPost, SESSION_COOKIE } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function changeMembership(db: SupabaseClient, user: AccessUser, action: string, period: string | null, notifiedAt: Date) {
  const adult = user.id;
  const sub = await memberSubscription(db, user);
  if (!sub || sub.endedAt) return "membership";
  if (action === "queue") {
    if (period !== sub.currentPeriodEnd || !["active", "trialing"].includes(sub.status)) return "membership";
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
  let receipt = request.cookies.get(ERASURE_COOKIE)?.value;
  if (receipt && !/^[a-f0-9]{64}$/.test(receipt)) receipt = undefined;
  const back = (state: string) => NextResponse.redirect(new URL(`/account/delete?state=${state}`, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const signIn = "/sign-in?next=/account/delete";
  const reauthenticate = () => NextResponse.redirect(new URL(signIn, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const signInRequired = () => new NextResponse(`<main><p><a href="${signIn}">Sign in again</a> to review and confirm deletion.</p></main>`,
    { status: 401, headers: { ...AUTH_HEADERS, "Content-Type": "text/html; charset=utf-8" } });
  try {
    const form = await readAuthForm(request);
    const action = form.get("confirm");
    // Whose page this was, and the press made in the tab that asked (components/household/BrowserBoundary.tsx).
    const [owner, press] = [form.get("owner"), form.get("press")];
    const keys = [...form.keys()].filter(key => key !== "owner" && key !== "press");
    if (!action || !["delete", "queue", "unqueue", "end-now"].includes(action) ||
        (action === "queue" ? keys.length !== 2 || !form.has("period") : keys.length !== 1)) return back("confirm");
    let adultHere = "";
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
      adultHere = `&adult=${encodeURIComponent(owner)}`;
      if (action === "unqueue") {
        const result = await db.rpc("kwe_cancel_deletion", { adult });
        return back(!result.error && result.data === true ? "cancelled" : "held");
      }
      if (!freshForDeletion(session.signedInAt)) return reauthenticate();
      const identity = await db.from("users").select("auth_subject").eq("id", session.user.id).single();
      if (identity.error || !identity.data?.auth_subject) return back("retry");
      const expected = erasureReceipt(identity.data.auth_subject);
      if (receipt && receipt !== expected) return signInRequired();
      if (action !== "delete") {
        try {
          const result = await changeMembership(db, session.user, action, form.get("period"), notifiedAt);
          return back(result);
        } catch { return back("held"); }
      }
      receipt = expected;
      try {
        await eraseAccount(db, session.user.id, identity.data.auth_subject, receipt);
      } catch (error) {
        if (error instanceof Error && error.message === "payment_in_progress") return back("payment");
        if (error instanceof Error && error.message === "cancellation_pending") return back("ending");
        if (error instanceof Error && error.message === "subscription_live") return back("membership");
        throw error;
      }
    } else if (!receipt || (session.status === "unlinked" && request.cookies.has(SESSION_COOKIE))) {
      // Recover a lost first response: the provider may still confirm the old
      // session even though the account transaction has already removed its row.
      const token = request.cookies.get(SESSION_COOKIE)?.value;
      const client = session.status === "unlinked" && token ? getAuthClient() : null;
      const verified = client && token ? await verifyProviderIdentity(client, token) : null;
      if (!verified) return signInRequired();
      const expected = erasureReceipt(verified.id);
      if (receipt && receipt !== expected) return signInRequired();
      receipt = expected;
    }
    await finishErasure(db, receipt!);
    const response = back(`done${press && /^[a-f0-9]{32}$/.test(press) ? `&press=${press}${adultHere}` : ""}`);
    clearSession(response);
    clearFlow(response);
    // Keep the opaque completed receipt briefly so a repeated POST is harmless.
    response.cookies.set(ERASURE_COOKIE, receipt!, cookieOptions(3600, "/"));
    return response;
  } catch {
    const response = back("retry");
    if (receipt) response.cookies.set(ERASURE_COOKIE, receipt, cookieOptions(3600, "/"));
    return response;
  }
}
