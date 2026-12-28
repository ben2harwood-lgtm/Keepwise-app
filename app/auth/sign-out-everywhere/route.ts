import { NextRequest, NextResponse } from "next/server";
import { adultTag } from "../../../lib/household/adult-tag";
import { revokeProviderSession, tokenAdult } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { signInHere, tokenToRevoke } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, readPress, sameOriginPost } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** For a lost or shared device. Unlike plain sign-out, it only says it worked once the provider has ended every sign-in. */
export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const go = (path: string) => NextResponse.redirect(new URL(path, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  // Made for this press in the tab that asked (components/household/BrowserBoundary.tsx). Repeated in every answer, so
  // that tab, and no other, knows what became of it.
  const form = await readAuthForm(request).catch(() => new URLSearchParams());
  const press = readPress(form.get("press"));
  const pressed = press ? `&press=${press}` : "";
  const here = signInHere(request.cookies);
  // With no sign-in here there is nothing to end the others with, so it has not worked.
  if (!here) return go(`/sign-in?reason=still-signed-in&next=/account${pressed}`);
  const token = await tokenToRevoke(here);
  // The page was made for one adult, and another may have signed in here since. Only that adult's sign-ins are ended, and
  // the check is on the very token used to end them (R73 J01-2).
  const adult = token ? await tokenAdult(token).catch(() => null) : null;
  if (!token || !adult || form.get("owner") !== adultTag(adult) || !(await revokeProviderSession(token, "global"))) return go(`/account?result=still-signed-in${pressed}`);
  const response = go(`/sign-in?signed_out=everywhere${press ? `${pressed}&adult=${encodeURIComponent(adultTag(adult))}` : ""}`);
  clearSession(response, request.cookies);
  if (request.cookies.has(ERASURE_COOKIE)) response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response, request.cookies);
  return response;
}
