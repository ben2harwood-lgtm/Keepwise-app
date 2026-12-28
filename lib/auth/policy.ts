import { randomBytes, timingSafeEqual } from "node:crypto";
import { KEEP_COOKIE, KEPT_COOKIE, RENEW_COOKIE, SESSION_COOKIE, signIns, tokenTime } from "./renewal";
import { PLAN_KEPT_COOKIE } from "../household/plan-kept-cookie";

export { SESSION_COOKIE };
export const FLOW_COOKIE = "kw_auth_flow";
/** The address this browser asked a sign-in email for, so the emailed code can be typed here (path /auth, ten minutes). */
export const EMAIL_COOKIE = "kw_auth_email";
export const FLOW_MAX_AGE = 10 * 60;
export const SESSION_MAX_AGE = 60 * 60;
export const AUTH_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "Pragma": "no-cache",
  "Referrer-Policy": "no-referrer",
} as const;

/** Never derive trusted email links or redirects from the request Host header. */
export function appOrigin(): string | null {
  const configured = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  const raw = configured ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:3000");
  try {
    const url = new URL(raw);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    if (url.protocol !== "https:" && !(process.env.NODE_ENV !== "production" &&
        url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
    return url.origin;
  } catch { return null; }
}

/** Only known destinations, including the two fixed alternatives to annual Family. */
export function safeReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.length > 512 || !value.startsWith("/") ||
      value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/library";
  try {
    const url = new URL(value, "https://keepwise.invalid");
    const path = url.pathname;
    if (value === "/account" || value === "/account/delete" || value === "/checkout/system?plan=family-month" || value === "/checkout/system?plan=plus-year") return value;
    // One receipt, by its reference alone. The page checks again whose it is.
    if (/^\/account\/receipt\?purchase=[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)) return value;
    if (url.origin !== "https://keepwise.invalid" || !/^\/[a-zA-Z0-9/_-]*$/.test(path)) return "/library";
    return path === "/library" || path.startsWith("/library/") || path === "/start" ||
      path === "/plan" || path === "/gift" || path === "/founding" || path === "/app/membership" || path === "/checkout/system" ? path : "/library";
  } catch { return "/library"; }
}

export function sameOriginPost(request: Request): boolean {
  const origin = appOrigin();
  return origin !== null && request.headers.get("origin") === origin;
}

export function cookieOptions(maxAge: number, path = "/") {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" || appOrigin()?.startsWith("https:") === true,
    path,
    maxAge,
  };
}

type CookieJar = { cookies: { set(name: string, value: string, options: ReturnType<typeof cookieOptions>): unknown } };
type AskingJar = { has(name: string): boolean; getAll(): { name: string; value: string }[] };
/**
 * Forget every sign-in this request carried, and only those: someone may have signed in here while the answer was on
 * its way (Astra Q12 J01-11). The renewal cookie always goes with the session, or it would bring it back.
 */
export function dropSignIns(response: CookieJar, asked: AskingJar): void {
  for (const { id } of signIns(asked)) {
    response.cookies.set(`${SESSION_COOKIE}-${id}`, "", cookieOptions(0));
    response.cookies.set(`${RENEW_COOKIE}-${id}`, "", cookieOptions(0));
    response.cookies.set(`${KEPT_COOKIE}-${id}`, "", cookieOptions(0));
  }
}
/** Signing out or deleting the account. */
export function clearSession(response: CookieJar, asked: AskingJar): void {
  dropSignIns(response, asked);
  // Signing out clears the plan in this browser, so there is nothing left to restore here.
  if (asked.has(PLAN_KEPT_COOKIE)) response.cookies.set(PLAN_KEPT_COOKIE, "", cookieOptions(0));
}
/** Forget an unfinished sign-in request. With asked, only one that the request carried, as above. */
export function clearFlow(response: CookieJar, asked?: AskingJar): void {
  for (const name of [FLOW_COOKIE, EMAIL_COOKIE, KEEP_COOKIE]) {
    if (!asked || asked.has(name)) response.cookies.set(name, "", cookieOptions(0, "/auth"));
  }
}

export function newFlowNonce(): string { return randomBytes(32).toString("hex"); }
export function matchesFlowNonce(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received || !/^[a-f0-9]{64}$/.test(expected) || !/^[a-f0-9]{64}$/.test(received)) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(received));
}

/** The emailed sign-in code: digits only, spaces allowed while typing. */
export function readSignInCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 20) return null;
  const code = value.replace(/\s+/g, "");
  return /^[0-9]{6,10}$/.test(code) ? code : null;
}

/**
 * The sign-in service's codes that refuse the credential itself (supabase.com/docs/guides/auth/debugging/error-codes).
 * An emailed code or link: wrong, expired or used, or the account is gone or blocked. `bad_jwt` isn't here, because it
 * would be about our own key.
 */
const EMAIL_REFUSALS: ReadonlySet<string> = new Set(["otp_expired", "user_not_found", "user_banned"]);
/** A sign-in we already hold: the token is bad, or its session or user is gone. */
const SESSION_REFUSALS: ReadonlySet<string> = new Set(["bad_jwt", "session_not_found", "session_expired", "user_not_found", "user_banned"]);

type AuthFailure = { name?: string; status?: number; code?: unknown };
/**
 * Supabase can return transport and service failures, and redirects we don't follow, instead of throwing them. Only a
 * 4xx that names one of the codes above is a refusal. Everything else is temporary: no status (an answer it can't
 * read), a timeout (408), a limit (429), a fault (5xx), and a 4xx without such a code, such as a readable 401 about our
 * key or a gateway's JSON 403, so a sign-in request is never spent on our own or the network's fault.
 */
const refusedWith = (codes: ReadonlySet<string>, error: AuthFailure) =>
  error.status !== undefined && error.status >= 400 && error.status < 500 && error.status !== 408 &&
  error.status !== 429 && typeof error.code === "string" && codes.has(error.code);

/** For an emailed code or link. */
export const isTemporaryEmailFailure = (error: AuthFailure): boolean => !refusedWith(EMAIL_REFUSALS, error);
/**
 * For an existing sign-in. Supabase's client turns session_not_found (signed out on another device) into an error with
 * this name and no code. A timeout, limit or fault never gets that name: createAuthClient (./session.ts) sees to it.
 */
export const isTemporarySessionFailure = (error: AuthFailure): boolean =>
  error.name !== "AuthSessionMissingError" && !refusedWith(SESSION_REFUSALS, error);

export function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Only use token times after getUser has verified this exact token. */
export function tokenExpiry(token: string): number | null {
  return tokenTime(token, "exp");
}

/** The random value of one press, which only the tab that made it knows (components/household/BrowserBoundary.tsx). */
export const readPress = (value: string | null): string | null => value && /^[a-f0-9]{32}$/.test(value) ? value : null;

/** Bounded plain HTML-form payload; don't read arbitrary uploads into memory. */
export async function readAuthForm(request: Request): Promise<URLSearchParams> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    throw new Error("invalid_form");
  }
  return new URLSearchParams(new TextDecoder("utf-8", { fatal: true }).decode(await readBounded(request)));
}
/**
 * The same, and multipart/form-data too: mail apps may send a one-click unsubscribe as either (RFC 8058 section 3.2).
 * Text fields only, within the same limit.
 */
export async function readMailForm(request: Request): Promise<URLSearchParams> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data")) return readAuthForm(request);
  const body = await readBounded(request);
  const fields = new URLSearchParams();
  for (const [name, value] of await new Response(body, { headers: { "content-type": type } }).formData()) {
    if (typeof value !== "string") throw new Error("invalid_form");
    fields.append(name, value);
  }
  return fields;
}
async function readBounded(request: Request): Promise<Buffer<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid_form");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    length += result.value.byteLength;
    if (length > 4096) { await reader.cancel(); throw new Error("invalid_form"); }
    chunks.push(result.value);
  }
  return Buffer.concat(chunks);
}
