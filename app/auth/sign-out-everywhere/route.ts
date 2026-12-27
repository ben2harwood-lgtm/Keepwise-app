import { NextRequest, NextResponse } from "next/server";
import { revokeProviderSession } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { RENEW_COOKIE, tokenToRevoke } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, sameOriginPost, SESSION_COOKIE } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** For a lost or shared device. Unlike plain sign-out, it only says it worked once the provider has ended every sign-in. */
export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const go = (path: string) => NextResponse.redirect(new URL(path, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  // With no sign-in here there is nothing to end the others with, so it has not worked.
  if (!request.cookies.has(SESSION_COOKIE) && !request.cookies.has(RENEW_COOKIE)) return go("/sign-in?reason=still-signed-in&next=/account");
  // Made for this press in the tab that asked (components/household/BrowserBoundary.tsx). Repeated only on success.
  const press = await readAuthForm(request).then(form => form.get("press"), () => null);
  const token = await tokenToRevoke(request.cookies);
  if (!token || !(await revokeProviderSession(token, "global"))) return go("/account?result=still-signed-in");
  const response = go(`/sign-in?signed_out=everywhere${press && /^[a-f0-9]{32}$/.test(press) ? `&press=${press}` : ""}`);
  clearSession(response);
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response);
  return response;
}
