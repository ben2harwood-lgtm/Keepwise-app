import { randomBytes, timingSafeEqual } from "node:crypto";
import { KEEP_COOKIE, KEPT_COOKIE, RENEW_COOKIE, SESSION_COOKIE, tokenTime } from "./renewal";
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
    if (url.origin !== "https://keepwise.invalid" || !/^\/[a-zA-Z0-9/_-]*$/.test(path)) return "/library";
    return path === "/library" || path.startsWith("/library/") || path === "/start" ||
      path === "/plan" || path === "/gift" || path === "/founding" || path === "/checkout/system" ? path : "/library";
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
/** Forget the sign-in on this browser. The renewal cookie always goes with the session, or it would bring it back. */
export function clearSession(response: CookieJar): void {
  response.cookies.set(SESSION_COOKIE, "", cookieOptions(0));
  response.cookies.set(RENEW_COOKIE, "", cookieOptions(0));
  response.cookies.set(KEPT_COOKIE, "", cookieOptions(0));
  // Signing out clears the plan in this browser, so there is nothing left to restore here.
  response.cookies.set(PLAN_KEPT_COOKIE, "", cookieOptions(0));
}
/** Forget an unfinished sign-in request. */
export function clearFlow(response: CookieJar): void {
  for (const name of [FLOW_COOKIE, EMAIL_COOKIE, KEEP_COOKIE]) response.cookies.set(name, "", cookieOptions(0, "/auth"));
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
 * The sign-in service's codes that refuse the credential itself (supabase.com/docs/guides/auth/debugging/error-codes):
 * the emailed code or link is wrong, expired or used; the token is bad or its session or user is gone.
 */
export const CREDENTIAL_REFUSALS = new Set([
  "otp_expired", "bad_jwt", "session_not_found", "session_expired", "user_not_found", "user_banned",
  "refresh_token_not_found", "refresh_token_already_used",
]);

/**
 * Supabase can return transport and service failures, and redirects we don't follow, instead of throwing them. Only a
 * 4xx that names one of CREDENTIAL_REFUSALS is a refusal. Everything else is temporary: no status (an answer it can't
 * read), a timeout (408), a limit (429), a fault (5xx), and a 4xx without such a code, such as a readable 401 about our
 * key or a gateway's JSON 403, so a sign-in request is never spent on our own or the network's fault.
 * Its client turns session_not_found (signed out on another device) into an error with that name and no code.
 */
export function isTemporaryAuthFailure(error: { name?: string; status?: number; code?: unknown }): boolean {
  if (error.name === "AuthSessionMissingError") return false;
  const refusal = error.status !== undefined && error.status >= 400 && error.status < 500 && error.status !== 408 &&
    error.status !== 429 && typeof error.code === "string" && CREDENTIAL_REFUSALS.has(error.code);
  return !refusal;
}

export function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** Only use token times after getUser has verified this exact token. */
export function tokenExpiry(token: string): number | null {
  return tokenTime(token, "exp");
}

/** Bounded plain HTML-form payload; don't read arbitrary uploads into memory. */
export async function readAuthForm(request: Request): Promise<URLSearchParams> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/x-www-form-urlencoded")) {
    throw new Error("invalid_form");
  }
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
  return new URLSearchParams(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}
