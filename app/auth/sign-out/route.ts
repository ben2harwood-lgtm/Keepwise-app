import { NextRequest, NextResponse } from "next/server";
import { revokeProviderSession } from "../../../lib/auth/session";
import { ERASURE_COOKIE } from "../../../lib/account-erasure";
import { belongsTo, signInHere, signIns, tokenToRevoke } from "../../../lib/auth/renewal";
import { appOrigin, AUTH_HEADERS, clearFlow, clearSession, cookieOptions, readAuthForm, readPress, sameOriginPost } from "../../../lib/auth/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sameOriginPost(request)) return NextResponse.json({ error: "request_not_allowed" }, { status: 403, headers: AUTH_HEADERS });
  const go = (path: string) => NextResponse.redirect(new URL(path, appOrigin()!), { status: 303, headers: AUTH_HEADERS });
  const form = await readAuthForm(request).catch(() => new URLSearchParams());
  const given = form.get("owner") ?? "";
  // Written into a page below, so it must be an opaque name or a sign-in's id and nothing else.
  const owner = /^(?:[A-Za-z0-9+/]{43}=|[a-f0-9]{36})$/.test(given) ? given : "";
  // The press made in the tab that asked, repeated so that only its own answer clears the plans there.
  const press = readPress(form.get("press"));
  // Only whose choices are saved in that browser, not whose page it was. It never counts as knowing who this is.
  const guess = form.has("guess");
  const here = signInHere(request.cookies);
  // Whose sign-in this is comes from the cookie's own name, so it is known even while the provider is down.
  if (here && (guess || (here.id !== owner && !belongsTo(here, owner)))) {
    // Someone else has signed in here since the page was made. Show them who that is, and sign nobody out (R73 J01-2).
    if (owner && !guess) return go(`/sign-in${press ? `?press=${press}` : ""}`);
    // The page could not say whose it was, such as when the browser check never finished. Ask once more, for the
    // sign-in that is here now, so this can't end one that begins later (Astra Q12 J01-2). Where the saved choices are
    // this same adult's, as the cookie shows, the second press may clear them too. Otherwise they stay (roll-44 Q03 J01-2).
    const field = (name: string, value: string) => `<input type="hidden" name="${name}" value="${value}">`;
    const fields = belongsTo(here, owner) && press ? field("owner", owner) + field("press", press) : field("owner", here.id);
    // This form's own Origin is checked when it is sent, and "no-referrer" would send it as "null" (Q03 J01-1).
    return new NextResponse(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Sign out</title><main><form action="/auth/sign-out" method="post">${fields}<button type="submit">Sign out</button></form></main></html>`,
      { status: 200, headers: { ...AUTH_HEADERS, "Referrer-Policy": "same-origin", "Content-Type": "text/html; charset=utf-8" } });
  }
  // Cookies a late renewal put back after an earlier sign-out sign nobody in. They are ended too.
  const ending = here ?? signIns(request.cookies)[0];
  try {
    if (ending) await revokeProviderSession(await tokenToRevoke(ending) ?? undefined);
  } catch { /* Clearing this browser must not depend on provider availability. */ }
  // Only now is it known that this adult is not signed in here: they have just been signed out, or nobody was.
  // For a guess, only that nobody is signed in here: that lets a press on "clear saved choices" go ahead, and nothing else.
  const adult = guess ? "&nobody=1" : owner.length === 44 ? `&adult=${encodeURIComponent(owner)}` : "";
  const response = go(`/sign-in?signed_out=1${press ? `&press=${press}${adult}` : ""}`);
  clearSession(response, request.cookies);
  if (request.cookies.has(ERASURE_COOKIE)) response.cookies.set(ERASURE_COOKIE, "", cookieOptions(0));
  clearFlow(response, request.cookies);
  return response;
}
