import { NextRequest, type NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Two sign-ins can finish in one browser at the same time. Neither request carries the other's cookies, so both answers
 * leave theirs. One record says which sign-in this browser uses, and nothing ever falls back to another one
 * (Astra roll-44 Q02 J01-1, Q03 J01-3).
 */
const APP = "https://keepwise.example";
const mocks = vi.hoisted(() => ({ verifyProviderIdentity: vi.fn(), ensureAdultIdentity: vi.fn(), identityStore: vi.fn(), revokeProviderSession: vi.fn() }));
vi.mock("../lib/auth/session", () => mocks);
import { completeSignIn } from "../lib/auth/complete";
import { belongsTo, provedAt, renewSession, signInHere, signIns, tokenClaims } from "../lib/auth/renewal";
import { POST as signOut } from "../app/auth/sign-out/route";
import { adultTag } from "../lib/household/adult-tag";
import { middleware } from "../middleware";

const HOUR = 3600;
const START = Date.parse("2026-12-28T09:00:00Z");
const now = () => Math.floor(Date.now() / 1000);
/** Written into the token so that the test can tell whose it is. */
const token = (who: string, proved = now(), exp = now() + HOUR) =>
  `header.${Buffer.from(JSON.stringify({ sub: who, exp, amr: [{ method: "otp", timestamp: proved }] })).toString("base64url")}.signature`;
type Held = { value: string; ends: number };
let jar: Map<string, Held>;
/** What a browser does with an answer, whenever it arrives, and with a cookie whose time is up. */
const arrive = (response: NextResponse) => {
  for (const { name, value, maxAge } of response.cookies.getAll()) { if (maxAge === 0) jar.delete(name); else jar.set(name, { value, ends: Date.now() + maxAge! * 1000 }); }
};
const held = () => [...jar].filter(([, { ends }]) => Date.now() < ends).map(([name, { value }]) => ({ name, value }));
const send = (path: string, method = "GET", body?: string) => new NextRequest(APP + path, { method, body,
  headers: { origin: APP, "content-type": "application/x-www-form-urlencoded", cookie: held().map(({ name, value }) => `${name}=${value}`).join("; ") } });
const here = () => { const found = signInHere({ getAll: held }); return found && ["a", "b"].find((who) => belongsTo(found, adultTag(who))); };
const signIn = async (who: string, keep: boolean) => {
  mocks.verifyProviderIdentity.mockResolvedValueOnce({ id: `sub-${who}`, email: `${who}@example.test` });
  mocks.ensureAdultIdentity.mockResolvedValueOnce({ id: who });
  const answer = await completeSignIn(send("/auth/callback"), {} as never, {} as never, token(who), `${who}@example.test`, new URL("/library", APP), keep ? `${who}-renew-token` : undefined);
  if (typeof answer === "string") throw new Error(answer);
  return answer;
};
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(START);
  jar = new Map();
  for (const [name, value] of [["APP_URL", APP], ["SUPABASE_URL", "https://supabase.example"], ["SUPABASE_ANON_KEY", "sb_publishable_synthetic"], ["KEEPWISE_RELEASE", "r1"]]) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", vi.fn(async (_: unknown, init?: RequestInit) => {
    const who = JSON.parse(String(init?.body)).refresh_token[0] as string;
    return Response.json({ access_token: token(who, START / 1000), refresh_token: `${who}-renew-again` });
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("two sign-ins that finish together", () => {
  // Kept for 30 days, or an hour: whichever is asked first, and whichever answer comes last.
  const orders = [["a", "b"], ["b", "a"]].flatMap(([first, second]) => [true, false].flatMap((swapped) => [[true, false], [false, true]].map(
    ([keepFirst, keepSecond]) => ({ first, second, last: swapped ? first : second, keepFirst, keepSecond }))));
  it.each(orders)("asked $first then $second, last answer $last (kept: $keepFirst, $keepSecond): only that one, now and once it ends", async ({ first, second, last, keepFirst, keepSecond }) => {
    const one = await signIn(first, keepFirst);
    vi.setSystemTime(Date.now() + 1500);
    const two = await signIn(second, keepSecond);
    for (const answer of last === second ? [one, two] : [two, one]) arrive(answer);
    expect(signIns({ getAll: held })).toHaveLength(2);
    expect(here()).toBe(last);
    // The next page removes what the other one left.
    arrive(await middleware(send("/library")));
    expect(signIns({ getAll: held }).map(({ id }) => belongsTo({ id }, adultTag(last)))).toEqual([true]);
    vi.setSystemTime(Date.now() + 2 * HOUR * 1000);
    arrive(await middleware(send("/library")));
    expect(here()).toBe((last === first ? keepFirst : keepSecond) ? last : null);
  });
  it("does not go back to the kept one when the later one ends, even if no page was opened in between", async () => {
    const kept = await signIn("a", true);
    const short = await signIn("b", false);
    arrive(kept); arrive(short);
    vi.setSystemTime(Date.now() + 2 * HOUR * 1000);
    expect(here()).toBeNull();
    const response = await middleware(send("/library"));
    expect(fetch).not.toHaveBeenCalled(); expect(response.headers.get("x-middleware-request-cookie") ?? "").not.toMatch(/kw_adult_(session|renew|kept)/);
    arrive(response);
    expect(signIns({ getAll: held })).toEqual([]);
  });
  it("does not go back to the kept one when the later one signs out", async () => {
    const kept = await signIn("a", true);
    const short = await signIn("b", false);
    arrive(kept); arrive(short);
    const late = send("/auth/sign-out", "POST", `owner=${encodeURIComponent(adultTag("b"))}`);
    arrive(await signOut(late));
    expect(here()).toBeNull(); expect(signIns({ getAll: held })).toEqual([]);
    // Nor when the older answer had not arrived yet: it was then the last sign-in to reach this browser, asked for here.
    arrive(kept); expect(here()).toBe("a");
  });
  it("lets no late renewal of a replaced sign-in, nor a late sign-out of it, touch the one in use", async () => {
    arrive(await signIn("a", true));
    vi.setSystemTime(Date.now() + 2 * HOUR * 1000);
    const renewal = await middleware(send("/library"));
    const ended = await signOut(send("/auth/sign-out", "POST", `owner=${encodeURIComponent(adultTag("a"))}`));
    const next = await signIn("b", false);
    arrive(next); arrive(renewal);
    expect(here()).toBe("b");
    arrive(ended);
    expect(here()).toBe("b");
    vi.setSystemTime(Date.now() + 2 * HOUR * 1000);
    expect(here()).toBeNull();
  });
});

it("names no account in the record", async () => {
  arrive(await signIn("a", true));
  const { value } = jar.get("kw_adult_current")!;
  expect(value).toMatch(/^[a-f0-9]{20}$/);
  expect(signIns({ getAll: held })[0].id.slice(20)).not.toBe(""); expect(value).not.toContain(signIns({ getAll: held })[0].id.slice(20));
});

it("ends no renewal over an answer that doesn't say how long it lasts (roll-44 Q02 J01-7)", async () => {
  for (const exp of [undefined, "soon", now() - 5]) {
    // Proved more than 30 days ago, which on its own would end it.
    const strange = `header.${Buffer.from(JSON.stringify({ exp, amr: [{ method: "otp", timestamp: now() - 31 * 86_400 }] })).toString("base64url")}.signature`;
    expect(provedAt(strange)).not.toBeNull(); expect(tokenClaims(strange)).not.toBeNull();
    const call = vi.fn(async () => Response.json({ access_token: strange, refresh_token: "next-renew-token" })); vi.stubGlobal("fetch", call);
    expect((await renewSession("some-renew-token")).status).toBe("unavailable");
    expect(call).toHaveBeenCalledTimes(1); // Asked for the renewal, and ended nothing at the provider.
  }
});
