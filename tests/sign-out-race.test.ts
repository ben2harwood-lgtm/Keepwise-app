import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

/**
 * A page the browser fetches in the background can be renewing the sign-in while the adult signs out. If the provider
 * is slow, its answer arrives after the sign-out has cleared the cookies and puts working ones back.
 */
const APP = "https://keepwise.example";
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_noStore: () => undefined }));
vi.mock("next/headers", () => ({ cookies: async () => ({
  has: (name: string) => jar.has(name), get: (name: string) => jar.has(name) ? { name, value: jar.get(name)! } : undefined,
}) }));

import { POST as signOut } from "../app/auth/sign-out/route";
import { KEPT_COOKIE, RENEW_COOKIE, renewCookieValue, SESSION_COOKIE } from "../lib/auth/renewal";
import { getAdultSession } from "../lib/auth/session";
import { browserSession } from "../lib/household/browser-session";
import { middleware } from "../middleware";

const MARK = "0123456789abcdef".repeat(2);
const now = () => Math.floor(Date.now() / 1000);
const token = (exp: number) => `header.${Buffer.from(JSON.stringify({ iat: exp - 3600, exp, amr: [{ method: "otp", timestamp: now() - 7200 }] })).toString("base64url")}.signature`;
const send = (path: string, method = "GET") => new NextRequest(APP + path, { method,
  headers: { origin: APP, cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") } });
/** What a browser does with an answer, whenever it arrives. */
const arrive = (response: NextResponse) => {
  for (const { name, value, maxAge } of response.cookies.getAll()) { if (maxAge === 0) jar.delete(name); else jar.set(name, value); }
};

let answerRenewal: () => void;
let asked: string[];
beforeEach(() => {
  jar.clear(); asked = [];
  for (const [name, value] of [["APP_URL", APP], ["SUPABASE_URL", "https://supabase.example"], ["SUPABASE_ANON_KEY", "sb_publishable_synthetic"],
    ["SUPABASE_SERVICE_ROLE_KEY", "sb_secret_synthetic"], ["KEEPWISE_RELEASE", "r1"]]) vi.stubEnv(name, value);
  const slow = new Promise<void>(resolve => { answerRenewal = resolve; });
  let renewals = 0;
  vi.stubGlobal("fetch", vi.fn(async (input: URL | string | Request) => {
    const url = String(input instanceof Request ? input.url : input); asked.push(url);
    if (!url.includes("/token?")) throw new Error("the provider does not answer");
    if (renewals++ === 0) await slow;
    return new Response(JSON.stringify({ access_token: token(now() + 3600), refresh_token: "next-renew-token" }), { status: 200 });
  }));
  jar.set(SESSION_COOKIE, token(now() - 1));
  jar.set(RENEW_COOKIE, renewCookieValue(MARK, "renew-token"));
  jar.set(KEPT_COOKIE, MARK);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function crossSignOut() {
  const background = middleware(send("/library"));
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  const signedOut = await signOut(send("/auth/sign-out", "POST"));
  expect(signedOut.headers.get("location")).toBe(`${APP}/sign-in?signed_out=1`);
  expect(asked.some(url => url.includes("/logout"))).toBe(true);
  arrive(signedOut);
  expect(jar.size).toBe(0);
  answerRenewal();
  arrive(await background);
  // The late answer does put a working session back. That is the whole problem.
  expect(jar.get(RENEW_COOKIE)).toContain("next-renew-token"); expect(jar.has(SESSION_COOKIE)).toBe(true);
}

it("stays signed out when a background renewal is answered after a sign-out the provider never confirmed", async () => {
  await crossSignOut();
  asked = [];
  expect((await getAdultSession()).status).toBe("absent");
  expect(await browserSession()).toBeNull();
  expect(asked).toEqual([]);
  arrive(await middleware(send("/account")));
  expect(jar.size).toBe(0); expect(asked).toEqual([]);
});
it("ends the late sign-in at the provider when the adult signs out again", async () => {
  await crossSignOut();
  asked = [];
  arrive(await signOut(send("/auth/sign-out", "POST")));
  expect(asked.some(url => url.includes("/logout"))).toBe(true); expect(jar.size).toBe(0);
});
it("still renews and reads a sign-in nobody ended", async () => {
  answerRenewal();
  arrive(await middleware(send("/library")));
  expect(jar.get(RENEW_COOKIE)).toBe(renewCookieValue(MARK, "next-renew-token")); expect(jar.get(KEPT_COOKIE)).toBe(MARK);
  asked = [];
  await getAdultSession();
  expect(asked.some(url => url.includes("/user"))).toBe(true);
});
