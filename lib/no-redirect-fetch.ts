/**
 * The one fetch our server-side Supabase clients (lib/db.ts, lib/auth/session.ts) send requests with. A redirect is
 * never followed, because it would carry the service key or a sign-in token to another address, and it is never handed
 * to the client library either: the library reads a redirect's body as its answer, so a 302 whose body is JSON `null`
 * comes back with no error and looks like a write that worked.
 *
 * So a redirect is replaced by a 502 gateway failure. Both libraries read that as a failed request whatever the
 * original body said: the database client as an error, the sign-in client as a retryable outage (never as a wrong
 * code or an ended session). Neither retries a 502, so one request stays one request. Throwing instead would make the
 * database client retry reads with back-off.
 */
export const REDIRECT_REFUSED = "redirect_refused";

export const isRedirect = (response: Response) =>
  response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400);

export async function fetchWithoutRedirects(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, { ...init, redirect: "manual" });
  if (!isRedirect(response)) return response;
  await response.body?.cancel().catch(() => undefined);
  return new Response(JSON.stringify({ code: REDIRECT_REFUSED, message: `${REDIRECT_REFUSED}: ${response.status}` }),
    { status: 502, statusText: "Bad Gateway", headers: { "content-type": "application/json" } });
}
