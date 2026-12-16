import { NextRequest, NextResponse } from "next/server";
import { getAdultSession, getAuthClient, verifyProviderIdentity } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { ERASURE_COOKIE, erasureReceipt, eraseAccount, finishErasure } from "../../../lib/account-erasure";
import { appOrigin, AUTH_HEADERS, cookieOptions, EMAIL_COOKIE, FLOW_COOKIE, readAuthForm, sameOriginPost, SESSION_COOKIE } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  let receipt = request.cookies.get(ERASURE_COOKIE)?.value;
  if (receipt && !/^[a-f0-9]{64}$/.test(receipt)) receipt = undefined;
  const back = (state: string) => NextResponse.redirect(new URL(`/account/delete?state=${state}`, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const signInRequired = () => NextResponse.json({ error: "sign_in_required" }, { status: 401, headers: AUTH_HEADERS });
  try {
    const form = await readAuthForm(request);
    if (form.get("confirm") !== "delete" || [...form.keys()].some(key => key !== "confirm")) return back("confirm");
    const db = getDb();
    if (!db) return back("retry");
    // The retry receipt is issued only after a freshly verified adult requests erasure.
    const session = await getAdultSession();
    if (session.status === "unavailable") return back("retry");
    if (session.status === "authenticated") {
      const identity = await db.from("users").select("auth_subject").eq("id", session.user.id).single();
      if (identity.error || !identity.data?.auth_subject) return back("retry");
      const expected = erasureReceipt(identity.data.auth_subject);
      if (receipt && receipt !== expected) return signInRequired();
      receipt = expected;
      try {
        await eraseAccount(db, session.user.id, identity.data.auth_subject, receipt);
      } catch (error) {
        if (error instanceof Error && error.message === "payment_in_progress") return back("payment");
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
    const response = back("done");
    response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
    response.cookies.set(FLOW_COOKIE, "", cookieOptions(0, "/auth"));
    response.cookies.set(EMAIL_COOKIE, "", cookieOptions(0, "/auth"));
    // Keep the opaque completed receipt briefly so a repeated POST is harmless.
    response.cookies.set(ERASURE_COOKIE, receipt!, cookieOptions(3600, "/"));
    return response;
  } catch {
    const response = back("retry");
    if (receipt) response.cookies.set(ERASURE_COOKIE, receipt, cookieOptions(3600, "/"));
    return response;
  }
}
