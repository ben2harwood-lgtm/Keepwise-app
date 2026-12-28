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
  getAll: () => [...jar].map(([name, value]) => ({ name, value })), 
  has: (name: string) => jar.has(name), get: (name: string) => jar.has(name) ? { name, value: jar.get(name)! } : undefined,
}) }));

import { POST as signOut } from "../app/auth/sign-out/route";
import { renewCookieValue, signInHere } from "../lib/auth/renewal";
import { getAdultSession } from "../lib/auth/session";
import { browserSession } from "../lib/household/browser-session";
import { middleware } from "../middleware";
import { adultTag } from "../lib/household/adult-tag";
import { cookiesOf } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult-a");

const MARK = "0123456789abcdef".repeat(2);
const now = () => Math.floor(Date.now() / 1000);
const token = (exp: number) => `header.${Buffer.from(JSON.stringify({ iat: exp - 3600, exp, amr: [{ method: "otp", timestamp: now() - 7200 }] })).toString("base64url")}.signature`;
const send = (path: string, method = "GET") => new NextRequest(APP + path, { method,
  ...(method === "POST" && { body: `owner=${encodeURIComponent(adultTag("adult-a"))}` }),
  headers: { origin: APP, "content-type": "application/x-www-form-urlencoded", cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") } });
/** What a browser does with an answer, whenever it arrives. */
const arrive = (response: NextResponse) => {
  for (const { name, value, maxAge } of response.cookies.getAll()) { if (maxAge === 0) jar.delete(name); else jar.set(name, value); }
};

let answerRenewal: () => void;
let asked: string[];
beforeEach(() => {
  jar.clear(); asked = []; jar.set("kw_adult_current", HERE.mark);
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
  jar.set(HERE.session, token(now() - 1));
  jar.set(HERE.renew, renewCookieValue(MARK, "renew-token"));
  jar.set(HERE.kept, MARK);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

async function crossSignOut() {
  const background = middleware(send("/library"));
  await vi.waitFor(() => expect(asked).toHaveLength(1));
  const signedOut = await signOut(send("/auth/sign-out", "POST"));
  expect(signedOut.headers.get("location")).toBe(`${APP}/sign-in?signed_out=1`);
  expect(asked.some(url => url.includes("/logout"))).toBe(true);
  arrive(signedOut);
  expect([...jar.keys()]).toEqual(["kw_adult_current"]);
  answerRenewal();
  arrive(await background);
  // The late answer does put a working session back. That is the whole problem.
  expect(jar.get(HERE.renew)).toContain("next-renew-token"); expect(jar.has(HERE.session)).toBe(true);
}

it("stays signed out when a background renewal is answered after a sign-out the provider never confirmed", async () => {
  await crossSignOut();
  asked = [];
  expect((await getAdultSession()).status).toBe("absent");
  expect(await browserSession()).toBeNull();
  expect(asked).toEqual([]);
  arrive(await middleware(send("/account")));
  expect([...jar.keys()]).toEqual(["kw_adult_current"]); expect(asked).toEqual([]);
});
it("ends the late sign-in at the provider when the adult signs out again", async () => {
  await crossSignOut();
  asked = [];
  arrive(await signOut(send("/auth/sign-out", "POST")));
  expect(asked.some(url => url.includes("/logout"))).toBe(true); expect([...jar.keys()]).toEqual(["kw_adult_current"]);
});
it("still renews and reads a sign-in nobody ended", async () => {
  answerRenewal();
  arrive(await middleware(send("/library")));
  expect(jar.get(HERE.renew)).toBe(renewCookieValue(MARK, "next-renew-token")); expect(jar.get(HERE.kept)).toBe(MARK);
  asked = [];
  await getAdultSession();
  expect(asked.some(url => url.includes("/user"))).toBe(true);
});
/** B signs in while an answer about A is still on its way (Astra Q12 J01-11). */
const B = cookiesOf("adult-b", 1_700_000_100_000);
it.each(["sign-out", "a renewal", "a refused renewal"])("never touches a sign-in that began while %s was on its way", async (what) => {
  if (what === "sign-out") {
    jar.set(HERE.session, token(now() + 3600));
    const late = await signOut(send("/auth/sign-out", "POST"));
    jar.clear(); jar.set("kw_adult_current", B.mark); jar.set(B.session, token(now() + 3600));
    arrive(late);
  } else {
    if (what === "a refused renewal") vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error_code: "session_not_found" }, { status: 400 })));
    else answerRenewal();
    const late = await middleware(send("/library"));
    jar.clear(); jar.set("kw_adult_current", B.mark); jar.set(B.session, token(now() + 3600));
    arrive(late);
  }
  expect(jar.has(B.session)).toBe(true);
  expect(signInHere({ getAll: () => [...jar].map(([name, value]) => ({ name, value })) })?.id).toBe(B.id);
});
it("signs nobody out for a page made for someone else, even with the provider down, and asks when the page can't say (Q12 J01-2)", async () => {
  jar.clear(); jar.set("kw_adult_current", B.mark); jar.set(B.session, token(now() + 3600));
  const other = await signOut(send("/auth/sign-out", "POST"));
  expect(other.headers.get("location")).toBe(`${APP}/sign-in`);
  const unnamed = await signOut(new NextRequest(`${APP}/auth/sign-out`, { method: "POST", headers: { origin: APP, cookie: `${B.current}; ${B.session}=${jar.get(B.session)}` } }));
  expect(unnamed.status).toBe(200); expect(await unnamed.text()).toContain(`name="owner" value="${B.id}"`);
  for (const answer of [other, unnamed]) expect(answer.headers.get("set-cookie")).toBeNull();
  expect(asked).toEqual([]);
});
