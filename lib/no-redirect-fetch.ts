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
 *
 * Any other failure (not 2xx) whose body is not a JSON object naming an error is given one: {code: "http_<status>"}
 * with the same status. The database client otherwise reads JSON `null` (or false, 0, "") as no error, an empty 404
 * as a successful 204 and a 404 holding an array as a successful 200, so a write that never happened would look done.
 * A real error object passes through as it came. Every 2xx answer passes through untouched, empty ones included.
 */
export const REDIRECT_REFUSED = "redirect_refused";

export const isRedirect = (response: Response) =>
  response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400);

export async function fetchWithoutRedirects(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, { ...init, redirect: "manual" });
  if (!isRedirect(response)) return response.ok ? response : withErrorBody(response);
  await response.body?.cancel().catch(() => undefined);
  return new Response(JSON.stringify({ code: REDIRECT_REFUSED, message: `${REDIRECT_REFUSED}: ${response.status}` }),
    { status: 502, statusText: "Bad Gateway", headers: { "content-type": "application/json" } });
}

const ERROR_FIELDS = ["message", "msg", "error", "error_description", "code", "error_code"];

/** A failure whose body is not a JSON object naming its error gets one, so no client can read it as a success. */
async function withErrorBody(response: Response): Promise<Response> {
  const text = await response.text().catch(() => "");
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  const genuine = typeof body === "object" && body !== null && !Array.isArray(body) &&
    ERROR_FIELDS.some((key) => typeof (body as Record<string, unknown>)[key] === "string");
  const headers = new Headers(response.headers);
  if (genuine) return new Response(text, { status: response.status, statusText: response.statusText, headers });
  for (const name of ["content-length", "content-encoding"]) headers.delete(name);
  headers.set("content-type", "application/json");
  const code = `http_${response.status}`;
  return new Response(JSON.stringify({ code, message: `${code}: the service answered with no error details` }),
    { status: response.status, statusText: response.statusText, headers });
}
