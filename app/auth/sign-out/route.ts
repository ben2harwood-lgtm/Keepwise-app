import { NextRequest, NextResponse } from "next/server";
import { adultTag } from "../../../lib/household/adult-tag";
import { revokeProviderSession, tokenAdult } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { tokenToRevoke } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, sameOriginPost } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Longer than a working provider needs. Signing out here never waits for one that is down. */
const WHO_MS = 1500;

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const go = (path: string) => NextResponse.redirect(new URL(path, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const form = await readAuthForm(request).catch(() => new URLSearchParams());
  const [owner, press] = [form.get("owner"), form.get("press")];
  let confirmed = "";
  try {
    const token = await tokenToRevoke(request.cookies) ?? undefined;
    if (token && owner) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const adult = await Promise.race([tokenAdult(token), new Promise<null>(resolve => { timer = setTimeout(resolve, WHO_MS, null); })])
        .catch(() => null).finally(() => clearTimeout(timer));
      // Someone else has signed in here since the page was made. Show them who that is, and sign nobody out (R73 J01-2).
      if (adult && adultTag(adult) !== owner) return go("/sign-in");
      if (adult) confirmed = `&adult=${encodeURIComponent(owner)}`;
    }
    await revokeProviderSession(token);
  } catch { /* Clearing this browser must not depend on provider availability. */ }
  // The press made in the tab that asked, repeated so that only its own answer clears the plans there.
  const response = go(`/sign-in?signed_out=1${press && /^[a-f0-9]{32}$/.test(press) ? `&press=${press}${confirmed}` : ""}`);
  clearSession(response);
  response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response);
  return response;
}
