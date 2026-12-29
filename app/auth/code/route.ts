import { NextRequest, NextResponse } from "next/server";
import { getDb } from "../../../lib/db";
import { getAuthClient } from "../../../lib/auth/session";
import { completeSignIn } from "../../../lib/auth/complete";
import { giveBack, mayTryCode } from "../../../lib/auth/attempts";
import { isReviewerCode, reviewerSignInOver, reserveReviewerAttempt, reviewerAccessToken, reviewerAccount, reviewerRightCode } from "../../../lib/auth/reviewer";
import {
  appOrigin, AUTH_HEADERS, clearFlow, EMAIL_COOKIE, FLOW_COOKIE, isTemporaryEmailFailure, readAuthForm,
  readSignInCode, safeReturnPath, sameOriginPost, validEmail,
} from "../../../lib/auth/policy";
import { KEEP_COOKIE } from "../../../lib/auth/renewal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The emailed code, typed in the browser that asked for the email. It fixes the cross-device case (asked on a
 * laptop, email read on a phone or in a mail app's own browser) without letting email scanners use up anything:
 * a scanner can follow a link but does not type codes. The cookie check below is a usability guard (it sends a parent in
 * the wrong browser back with plain words); the security comes from the one-use code, our own count of tries (lib/auth/attempts.ts)
 * and the provider's limits.
 */
export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const origin = appOrigin()!;
  let form: URLSearchParams;
  try { form = await readAuthForm(request); }
  catch { return NextResponse.json({ error: "invalid_form" }, { status: 400, headers: AUTH_HEADERS }); }
  const next = safeReturnPath(form.get("next"));
  const back = (reason: string, clear = false) => {
    const url = new URL("/sign-in", origin);
    url.searchParams.set("reason", reason);
    url.searchParams.set("next", next);
    const response = NextResponse.redirect(url, { status: 303, headers: AUTH_HEADERS });
    if (clear) clearFlow(response);
    return response;
  };
  const email = request.cookies.get(EMAIL_COOKIE)?.value;
  const nonce = request.cookies.get(FLOW_COOKIE)?.value;
  // Only the browser that asked holds both cookies (for ten minutes); anywhere else the parent is told to ask again here.
  if (!validEmail(email) || !/^[a-f0-9]{64}$/.test(nonce ?? "")) return back("code-no-request");
  const code = readSignInCode(form.get("code"));
  if (!code) return back("code-invalid");
  let providerAcceptedOtp = false;
  try {
    const client = getAuthClient();
    const db = getDb();
    if (!client || !db) return back("unavailable");
    let token: string | undefined;
    // A store-review account is never kept signed in: its access must end when review sign-in is switched off.
    let renewToken: string | undefined;
    const reviewer = reviewerAccount(email);
    if (reviewer) {
      // A store-review account (lib/auth/reviewer.ts): a fixed code from server settings, a real provider session,
      // and a lockout after five wrong codes at that account. Locked, wrong and unknown all look the same from outside.
      const attempt = await reserveReviewerAttempt(db, reviewer.slot);
      if (attempt === null || !isReviewerCode(email, code)) return back("code-invalid");
      token = (await reviewerAccessToken(client, db, reviewer.email)) ?? undefined;
      if (!token) return back("unavailable");
      await reviewerRightCode(db, reviewer.slot, attempt);
    } else if (reviewerSignInOver(email)) {
      return back("code-invalid");
    } else {
      // Counted for the address and the visitor before the provider is asked. One that can't be counted isn't checked.
      if (!await mayTryCode(db, request.headers, email)) return back("code-wait");
      const { data, error } = await client.auth.verifyOtp({ email, token: code, type: "email" });
      // A wrong or expired code keeps this browser's request, so a typo can be fixed within the ten minutes.
      if (error) return back(isTemporaryEmailFailure(error) ? "unavailable" : "code-invalid");
      token = data?.session?.access_token;
      // An answer without a sign-in in it proves nothing, so the code may still work (roll-44 Q02 J01-3).
      if (typeof token !== "string" || !token) return back("unavailable");
      await giveBack(db, request.headers, email, "code");
      if (request.cookies.get(KEEP_COOKIE)?.value === "1") renewToken = data.session!.refresh_token;
    }
    providerAcceptedOtp = true;
    const result = await completeSignIn(request, client, db, token, email, new URL(next, origin), renewToken);
    return typeof result === "string" ? back(result, true) : result;
  } catch { return back("unavailable", providerAcceptedOtp); }
}
