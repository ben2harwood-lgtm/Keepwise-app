import { NextRequest, NextResponse } from "next/server";
import { getDb } from "../../../lib/db";
import { getAuthClient } from "../../../lib/auth/session";
import { completeSignIn } from "../../../lib/auth/complete";
import {
  appOrigin, AUTH_HEADERS, clearFlow, EMAIL_COOKIE, FLOW_COOKIE, isTemporaryEmailFailure, matchesFlowNonce, safeReturnPath, validEmail,
} from "../../../lib/auth/policy";
import { KEEP_COOKIE } from "../../../lib/auth/renewal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = appOrigin();
  if (!origin) return NextResponse.json({ error: "sign_in_unavailable" }, { status: 503, headers: AUTH_HEADERS });
  const params = request.nextUrl.searchParams;
  const next = safeReturnPath(params.get("next"));
  const failure = (reason: "invalid" | "unavailable" | "link-required", consumeNonce = false) => {
    const url = new URL("/sign-in", origin);
    url.searchParams.set("reason", reason);
    url.searchParams.set("next", next);
    const response = NextResponse.redirect(url, { status: 303, headers: AUTH_HEADERS });
    if (consumeNonce) clearFlow(response);
    return response;
  };
  // Check the browser-bound nonce BEFORE verification. Email scanners do not
  // have this cookie, so they cannot consume a user's one-use provider token.
  // A link opened in another browser lands here too; the same email's code still works where it was asked for.
  const email = request.cookies.get(EMAIL_COOKIE)?.value;
  if (!validEmail(email) || !matchesFlowNonce(request.cookies.get(FLOW_COOKIE)?.value, params.get("state"))) return failure("invalid");
  const tokenHash = params.get("token_hash");
  if (params.get("type") !== "email" || !tokenHash || !/^[A-Za-z0-9_=-]{20,1024}$/.test(tokenHash)) {
    // Nothing was checked, so the code in the same email still works. Keep this browser's request for it (R69 J01-3).
    return failure("invalid");
  }
  let providerAcceptedOtp = false;
  try {
    const client = getAuthClient();
    const db = getDb();
    if (!client || !db) return failure("unavailable");
    const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
    // otp_expired is also the answer to a link damaged on the way, and the code in the same email may still work. Keep
    // this browser's request until its own ten minutes end (Astra Q11 J01-3).
    if (error) return isTemporaryEmailFailure(error) ? failure("unavailable") : failure("invalid", error.code !== "otp_expired");
    // An answer without a sign-in in it proves nothing, so the code in the same email may still work (roll-44 Q02 J01-3).
    if (typeof data?.session?.access_token !== "string" || !data.session.access_token) return failure("unavailable");
    providerAcceptedOtp = true;
    const result = await completeSignIn(request, client, db, data.session.access_token, email, new URL(next, origin),
      request.cookies.get(KEEP_COOKIE)?.value === "1" ? data.session.refresh_token : undefined);
    return typeof result === "string" ? failure(result, true) : result;
  } catch { return failure("unavailable", providerAcceptedOtp); }
}
