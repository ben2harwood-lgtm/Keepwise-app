import { NextResponse, type NextRequest } from "next/server";
import { getAuthClient } from "../../../lib/auth/session";
import { getDb } from "../../../lib/db";
import { giveBack, maySendEmail } from "../../../lib/auth/attempts";
import { isReviewerEmail, reviewerSignInOver } from "../../../lib/auth/reviewer";
import {
  appOrigin, AUTH_HEADERS, cookieOptions, EMAIL_COOKIE, FLOW_COOKIE, FLOW_MAX_AGE,
  newFlowNonce, readAuthForm, safeReturnPath, sameOriginPost, validEmail,
} from "../../../lib/auth/policy";
import { KEEP_COOKIE } from "../../../lib/auth/renewal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const origin = appOrigin()!;
  let form: URLSearchParams;
  try { form = await readAuthForm(request); }
  catch { return NextResponse.json({ error: "invalid_form" }, { status: 400, headers: AUTH_HEADERS }); }
  const email = form.get("email")?.trim();
  const next = safeReturnPath(form.get("next"));
  if (form.get("adult") !== "yes" || !validEmail(email)) {
    return NextResponse.json({ error: "adult_email_required" }, { status: 400, headers: AUTH_HEADERS });
  }
  const resultUrl = new URL("/sign-in", origin);
  resultUrl.searchParams.set("next", next);
  try {
    const client = getAuthClient();
    const db = getDb();
    if (!client || !db) throw new Error("unavailable");
    const nonce = newFlowNonce();
    const callback = new URL("/auth/callback", origin);
    callback.searchParams.set("state", nonce);
    callback.searchParams.set("next", next);
    // A store-review address gets no email while review sign-in is on: its reviewers type the fixed code (lib/auth/reviewer.ts).
    // Once it is off these addresses get none either, and the answer looks the same.
    const reviewer = isReviewerEmail(email) || reviewerSignInOver(email);
    // Counted before anything is sent. If it can't be counted nothing is: signing in needs the same database anyway.
    const may = reviewer ? "none" : await maySendEmail(db, request.headers, email);
    if (may === "stop") throw new Error("unavailable");
    if (may === "go") {
      const { error } = await client.auth.signInWithOtp({
        email, options: { shouldCreateUser: true, emailRedirectTo: callback.toString() },
      });
      if (error) { await giveBack(db, request.headers, email, "email"); throw new Error("unavailable"); }
    }
    // A provider acknowledgement is a request, never evidence of inbox delivery.
    resultUrl.searchParams.set("sent", "1");
    const response = NextResponse.redirect(resultUrl, { status: 303, headers: AUTH_HEADERS });
    // The tick travels with this browser's request, so it holds for the link and for the code. The latest choice always counts, also
    // when no new email goes: somebody may have just seen that this is a shared computer (roll-120 Q02 J01-4).
    const keep = form.get("keep") === "yes";
    response.cookies.set(KEEP_COOKIE, keep ? "1" : "", cookieOptions(keep ? FLOW_MAX_AGE : 0, "/auth"));
    // An email has just gone to this address. If this browser asked for it, its link needs the request it was made with.
    if (may === "wait" && /^[a-f0-9]{64}$/.test(request.cookies.get(FLOW_COOKIE)?.value ?? "") &&
        request.cookies.get(EMAIL_COOKIE)?.value.toLowerCase() === email.toLowerCase()) return response;
    response.cookies.set(FLOW_COOKIE, nonce, cookieOptions(FLOW_MAX_AGE, "/auth"));
    // Kept only in this browser, never in an address, so the emailed code can be typed here.
    response.cookies.set(EMAIL_COOKIE, email, cookieOptions(FLOW_MAX_AGE, "/auth"));
    return response;
  } catch {
    resultUrl.searchParams.set("reason", "unavailable");
    const response = NextResponse.redirect(resultUrl, { status: 303, headers: AUTH_HEADERS });
    // Unticked now, but ticked for an earlier email whose code still works.
    if (request.cookies.get(KEEP_COOKIE)?.value && form.get("keep") !== "yes") response.cookies.set(KEEP_COOKIE, "", cookieOptions(0, "/auth"));
    return response;
  }
}
