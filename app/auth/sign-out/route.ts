import { NextRequest, NextResponse } from "next/server";
import { revokeProviderSession } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { tokenToRevoke } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, sameOriginPost } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  try { await revokeProviderSession(await tokenToRevoke(request.cookies) ?? undefined); }
  catch { /* Clearing this browser must not depend on provider availability. */ }
  const response = NextResponse.redirect(new URL("/sign-in?signed_out=1", appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  clearSession(response);
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response);
  return response;
}
