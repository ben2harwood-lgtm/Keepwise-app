import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { freshForDeletion } from "../lib/account-erasure";
import { KEEP_SECONDS, keepSecondsLeft, needsRenewal, PAY_FRESH_SECONDS, provedAt, recentlyProved, renewSession } from "../lib/auth/renewal";
import { resolveAdultSession } from "../lib/auth/session";
import { middleware } from "../middleware";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

const NOW = Date.parse("2027-01-10T09:00:00Z");
const S = NOW / 1000;
const DAY = 86_400;
const jwt = (claims: object) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const token = (proved: number, issued = S) => jwt({ iat: issued, exp: issued + 3600, amr: [{ method: "otp", timestamp: proved }] });
const OLD = token(S - 2 * DAY, S - 7200);
const answer = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const good = (proved = S - 2 * DAY) => answer(200, { access_token: token(proved), refresh_token: "next-renew-token" });

beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(NOW);
  vi.stubEnv("SUPABASE_URL", "https://supabase.example"); vi.stubEnv("SUPABASE_ANON_KEY", "sb_publishable_synthetic");
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("when the adult last proved it was them", () => {
  it("reads the sign-in time, not the renewal's", () => {
    expect(provedAt(token(S - DAY))).toBe(S - DAY);
    expect(provedAt(jwt({ iat: S, amr: [{ method: "otp", timestamp: S - DAY }, { method: "token_refresh", timestamp: S }] }))).toBe(S - DAY);
  });
  it.each([{}, { amr: [] }, { amr: "otp" }, { amr: [null, { method: "otp" }] }, { amr: [{ method: "otp", timestamp: "now" }] }])("gives nothing for %j", claims => {
    expect(provedAt(jwt({ iat: S, ...claims }))).toBeNull();
    expect(keepSecondsLeft(jwt({ iat: S, ...claims }), NOW)).toBe(0);
  });
  it("a month-old sign-in with a brand new token cannot delete the account or pay", async () => {
    const io = {
      verify: async () => ({ id: "p", email: "a@example.test" }),
      findAdult: async () => ({ id: "a", auth_subject: "p", email: "a@example.test", is_admin: false }),
      accessRows: async () => ({ purchases: [], subscriptions: [] }),
    };
    const session = await resolveAdultSession(token(S - 29 * DAY), io, NOW);
    expect(session).toMatchObject({ status: "authenticated", signedInAt: S - 29 * DAY });
    const at = session.status === "authenticated" ? session.signedInAt : undefined;
    expect(freshForDeletion(at, NOW)).toBe(false);
    expect(recentlyProved(at, PAY_FRESH_SECONDS, NOW)).toBe(false);
    expect(freshForDeletion(S - 599, NOW)).toBe(true);
    expect(freshForDeletion(S - 600, NOW)).toBe(false);
    expect(freshForDeletion(S + 5, NOW)).toBe(false);
  });
  it("a token renewed just before the 30 days end is refused once they are over", async () => {
    const io = {
      verify: async () => ({ id: "p", email: "a@example.test" }),
      findAdult: async () => ({ id: "a", auth_subject: "p", email: "a@example.test", is_admin: false }),
      accessRows: async () => ({ purchases: [], subscriptions: [] }),
    };
    const last = token(S - KEEP_SECONDS + 60);
    expect(await resolveAdultSession(last, io, NOW)).toMatchObject({ status: "authenticated", expiresAt: S + 60 });
    expect(await resolveAdultSession(last, io, NOW + 60_000)).toEqual({ status: "expired", user: null });
  });
  it("counts 30 days from the sign-in and never extends", () => {
    expect(keepSecondsLeft(token(S), NOW)).toBe(KEEP_SECONDS);
    expect(keepSecondsLeft(token(S - 29 * DAY), NOW)).toBe(DAY);
    expect(keepSecondsLeft(token(S - 30 * DAY), NOW)).toBe(0);
    expect(keepSecondsLeft(token(S + DAY), NOW)).toBe(0);
  });
});

describe("renewing with the provider", () => {
  it("only when the hour is over and the adult asked to stay signed in", () => {
    expect(needsRenewal(OLD, "renew-token", NOW)).toBe(true);
    expect(needsRenewal(undefined, "renew-token", NOW)).toBe(true);
    expect(needsRenewal(token(S), "renew-token", NOW)).toBe(false);
    expect(needsRenewal(OLD, undefined, NOW)).toBe(false);
  });
  it.each([400, 401, 403])("a %i means it has ended", async status => {
    vi.stubGlobal("fetch", answer(status, { code: status, error_code: "refresh_token_not_found", msg: "Invalid Refresh Token" }));
    expect(await renewSession("renew-token")).toEqual({ status: "ended" });
    // The same status from a firewall page, or about our own key, is not about this sign-in.
    for (const body of ["<p>Blocked</p>", JSON.stringify({ message: "Invalid API key", hint: "Check your key" }), JSON.stringify({ error: "blocked" }), "",
      JSON.stringify({ error_code: "" }), JSON.stringify({ code: status, error_code: "over_request_rate_limit" })]) {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));
      expect(await renewSession("renew-token")).toEqual({ status: "unavailable" });
    }
  });
  it.each([400, 401, 403])("a %i ends it only for an answer that finishes this token (A02 J01-7)", async status => {
    for (const code of ["refresh_token_not_found", "refresh_token_already_used", "session_not_found", "session_expired", "user_banned"]) {
      vi.stubGlobal("fetch", answer(status, { code: status, error_code: code, msg: "No" }));
      expect(await renewSession("renew-token"), code).toEqual({ status: "ended" });
      // The 2024-01-01 format names the code `code`.
      vi.stubGlobal("fetch", answer(status, { code, message: "No" }));
      expect(await renewSession("renew-token"), `${code} as code`).toEqual({ status: "ended" });
    }
    vi.stubGlobal("fetch", answer(status, { error: "invalid_grant", error_description: "Invalid Refresh Token" }));
    expect(await renewSession("renew-token")).toEqual({ status: "ended" });
    for (const body of [{ error_code: "" }, { error_code: "validation_failed" }, { error_code: "over_request_rate_limit" },
      { error_code: "bad_jwt" }, { code: "unexpected_failure" }, { error: "invalid_client" }, { code: status, msg: "No" }]) {
      vi.stubGlobal("fetch", answer(status, body));
      expect(await renewSession("renew-token"), JSON.stringify(body)).toEqual({ status: "unavailable" });
    }
  });
  it.each([429, 500, 503])("a %i keeps the cookie for next time", async status => {
    vi.stubGlobal("fetch", answer(status)); expect(await renewSession("renew-token")).toEqual({ status: "unavailable" });
  });
  it("ends when the 30 days are over, and ends what the provider has just renewed", async () => {
    const call = good(S - 30 * DAY); vi.stubGlobal("fetch", call);
    expect(await renewSession("renew-token")).toEqual({ status: "ended" });
    const [url, init] = call.mock.calls[1] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://supabase.example/auth/v1/logout?scope=local");
    expect(init).toMatchObject({ method: "POST", headers: { Authorization: `Bearer ${token(S - 30 * DAY)}` } });
  });
  it.each([
    ["no sign-in time", jwt({ iat: S, exp: S + 3600 })], ["a sign-in time in the future", token(S + DAY)],
    ["only a renewal", jwt({ iat: S, exp: S + 3600, amr: [{ method: "token_refresh", timestamp: S }] })],
    ["no end", jwt({ iat: S, amr: [{ method: "otp", timestamp: S - DAY }] })], ["an end already past", token(S - DAY, S - 7200)],
    ["no readable token", "madeup"],
  ])("refuses an answer with %s, without signing anyone out (R69 J01-4)", async (_, access_token) => {
    const call = answer(200, { access_token, refresh_token: "next-renew-token" }); vi.stubGlobal("fetch", call);
    expect(await renewSession("renew-token")).toEqual({ status: "unavailable" });
    expect(call).toHaveBeenCalledOnce();
  });
  it("never sends the token over plain http in production", async () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("SUPABASE_URL", "http://localhost:1");
    const call = good(); vi.stubGlobal("fetch", call);
    expect(await renewSession("renew-token")).toEqual({ status: "unavailable" }); expect(call).not.toHaveBeenCalled();
  });
});

describe("middleware", () => {
  const MARK = "0123456789abcdef".repeat(2);
  const KEPT = { [HERE.renew]: `${MARK}.renew-token`, [HERE.kept]: MARK };
  const visit = (path: string, cookies: Record<string, string>, method = "GET") => middleware(new NextRequest(`https://keepwise.example${path}`, { method,
    headers: { cookie: Object.entries({ kw_adult_current: HERE.mark, ...cookies }).map(([k, v]) => `${k}=${v}`).join("; ") } }));
  it("renews before the page runs, and hands the page the new session", async () => {
    vi.stubGlobal("fetch", good());
    const response = await visit("/library", { [HERE.session]: OLD, ...KEPT, other: "kept" });
    const seen = response.headers.get("x-middleware-request-cookie")!;
    expect(seen).toContain(`${HERE.session}=${token(S - 2 * DAY)}`); expect(seen).toContain("other=kept"); expect(seen).not.toContain(OLD);
    expect(setBy(response, "session")).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600 });
    expect(setBy(response, "renew")).toMatchObject({ value: `${MARK}.next-renew-token`, httpOnly: true, secure: true, maxAge: 28 * DAY });
    expect(response.headers.get("set-cookie")).not.toContain(HERE.kept);
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("forgets both cookies when the sign-in was ended elsewhere", async () => {
    vi.stubGlobal("fetch", answer(400, { error_code: "refresh_token_not_found" }));
    const response = await visit("/library", { [HERE.session]: OLD, ...KEPT });
    expect(setBy(response, "session")?.maxAge).toBe(0); expect(setBy(response, "renew")?.maxAge).toBe(0); expect(setBy(response, "kept")?.maxAge).toBe(0);
    expect(response.headers.get("x-middleware-request-cookie") ?? "").not.toMatch(/kw_adult_(session|renew|kept)/);
  });
  it("changes nothing while the provider is down", async () => {
    vi.stubGlobal("fetch", answer(503));
    expect((await visit("/library", { ...KEPT })).headers.get("set-cookie")).toBeNull();
  });
  it("after an answer it can't use, keeps the old cookie, gives no session, and works again on the next good answer (R69 J01-4)", async () => {
    vi.stubGlobal("fetch", answer(200, { access_token: jwt({ iat: S, exp: S + 3600 }), refresh_token: "next-renew-token" }));
    for (const path of ["/library", "/sign-in"]) {
      const response = await visit(path, { ...KEPT });
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(response.headers.get("x-middleware-request-cookie") ?? "").not.toContain(HERE.session);
    }
    vi.stubGlobal("fetch", good());
    // The cookie's date still comes from the first sign-in, so the wait never adds to the 30 days.
    expect(setBy((await visit("/library", { ...KEPT })), "renew")).toMatchObject({ value: `${MARK}.next-renew-token`, maxAge: 28 * DAY });
    // If the provider then says the old token is spent, the adult signs in again.
    vi.stubGlobal("fetch", answer(400, { error_code: "refresh_token_already_used" }));
    expect(setBy((await visit("/library", { ...KEPT })), "renew")?.maxAge).toBe(0);
  });
  it.each(["/account", "/account/delete", "/api/account/membership", "/checkout/system", "/gift", "/plan", "/sign-in"])("renews for %s", async path => {
    const call = good(); vi.stubGlobal("fetch", call);
    await visit(path, { ...KEPT }); expect(call).toHaveBeenCalledOnce();
  });
  it("renews on a public page only when its browser check posts back, never on the shared copy", async () => {
    const call = good(); vi.stubGlobal("fetch", call);
    expect((await visit("/start", { ...KEPT })).headers.get("set-cookie")).toBeNull();
    expect(call).not.toHaveBeenCalled();
    await visit("/start", { ...KEPT }, "POST"); expect(call).toHaveBeenCalledOnce();
  });
  it.each(["/", "/guides", "/privacy", "/accountant", "/icon.png", "/auth/code", "/auth/callback", "/auth/sign-out", "/auth/sign-out-everywhere",
    "/auth/delete-account", "/not-a-page"])("does not renew for %s", async path => {
    const call = good(); vi.stubGlobal("fetch", call);
    await visit(path, { ...KEPT }); expect(call).not.toHaveBeenCalled();
  });
  it("does not renew without the tick, or while the hour lasts", async () => {
    const call = good(); vi.stubGlobal("fetch", call);
    await visit("/library", { [HERE.session]: OLD }); await visit("/library", { [HERE.session]: token(S), ...KEPT });
    expect(call).not.toHaveBeenCalled();
  });
  it.each([["no mark", {}], ["another sign-in's mark", { [HERE.kept]: "f".repeat(32) }]])("removes cookies a late renewal put back: %s", async (_, mark) => {
    const call = good(); vi.stubGlobal("fetch", call);
    const response = await visit("/library", { [HERE.session]: token(S), [HERE.renew]: `${MARK}.renew-token`, ...mark });
    expect(call).not.toHaveBeenCalled(); expect(response.headers.get("x-middleware-request-cookie") ?? "").not.toMatch(/kw_adult_(session|renew|kept)/);
    for (const name of [HERE.session, HERE.renew, HERE.kept]) expect(response.cookies.get(name)?.maxAge).toBe(0);
  });
  it("leaves a public page's shared copy without cookies then too", async () => {
    expect((await visit("/start", { [HERE.renew]: `${MARK}.renew-token` })).headers.get("set-cookie")).toBeNull();
  });
});
