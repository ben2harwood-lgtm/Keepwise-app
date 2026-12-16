import { NextRequest, NextResponse } from "next/server";
import { revokeProviderSession } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { appOrigin, AUTH_HEADERS, cookieOptions, EMAIL_COOKIE, FLOW_COOKIE, sameOriginPost, SESSION_COOKIE } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  try { await revokeProviderSession(request.cookies.get(SESSION_COOKIE)?.value); }
  catch { /* Clearing this browser must not depend on provider availability. */ }
  const response = NextResponse.redirect(new URL("/sign-in?signed_out=1", appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  response.cookies.set(FLOW_COOKIE, "", cookieOptions(0, "/auth"));
  response.cookies.set(EMAIL_COOKIE, "", cookieOptions(0, "/auth"));
  return response;
}
