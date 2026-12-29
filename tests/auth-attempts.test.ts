/** Roll-113 G02 J01-2 and G12 J01-2: codes tried and emails asked for are counted before anything else happens. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { EMAIL_COOKIE, FLOW_COOKIE } from "../lib/auth/policy";

const mocks = vi.hoisted(() => ({
  getAuthClient: vi.fn(), getAdultSession: vi.fn(), authConfigured: () => true, verifyProviderIdentity: vi.fn(), ensureAdultIdentity: vi.fn(), identityStore: vi.fn(),
  getDb: vi.fn(), signInWithOtp: vi.fn(), verifyOtp: vi.fn(), rpc: vi.fn(), approved: false,
}));
vi.mock("../lib/auth/session", () => mocks);
vi.mock("../lib/db", () => ({ getDb: mocks.getDb }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, getAll: () => [] }) }));
vi.mock("../lib/trust/claims", async (original) => { const real = await original<typeof import("../lib/trust/claims")>();
  return { ...real, claimSignedOff: (id: string) => id === "CLM-400-380" ? mocks.approved : real.claimSignedOff(id) }; });
import { POST as requestLink } from "../app/auth/request/route";
import { POST as typeCode } from "../app/auth/code/route";
import SignInPage from "../app/sign-in/page";
import { KEEP_COOKIE } from "../lib/auth/renewal";
import { visitorOf } from "../lib/auth/attempts";
import { setBy } from "./helpers/sign-in-cookies";

const ORIGIN = "https://keepwise.example", NONCE = "a".repeat(64);
const TOKEN = `header.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url")}.signature`;
const post = (path: string, body: string, ip = "203.0.113.9", cookie = "") => new NextRequest(`${ORIGIN}${path}`, { method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, "cf-connecting-ip": ip, ...(cookie ? { cookie } : {}) }, body });
const waiting = (email = "adult@example.test") => `${FLOW_COOKIE}=${NONCE}; ${EMAIL_COOKIE}=${encodeURIComponent(email)}`;
const ask = (email = "adult@example.test", ip?: string, cookie = "", keep = false) => requestLink(post("/auth/request", `email=${encodeURIComponent(email)}&adult=yes${keep ? "&keep=yes" : ""}`, ip, cookie));
const type = (email?: string, ip?: string) => typeCode(post("/auth/code", "code=12345678", ip, waiting(email)));
const where = (r: Response) => Object.fromEntries(new URL(r.headers.get("location")!).searchParams);
const answers = (reserve: unknown, error: unknown = null) => mocks.rpc.mockImplementation(async (name: string) =>
  name === "kwl_signin_reserve" ? { data: reserve, error } : { data: null, error: null });
const counted = (n = 0) => mocks.rpc.mock.calls[n][1] as Record<string, string | number | null>;

beforeEach(() => {
  vi.stubEnv("APP_URL", ORIGIN); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  mocks.approved = false;
  mocks.getAuthClient.mockReturnValue({ auth: { signInWithOtp: mocks.signInWithOtp, verifyOtp: mocks.verifyOtp } });
  mocks.getDb.mockReturnValue({ rpc: mocks.rpc });
  mocks.getAdultSession.mockResolvedValue({ status: "absent", user: null });
  mocks.signInWithOtp.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: TOKEN } }, error: null });
  mocks.verifyProviderIdentity.mockResolvedValue({ id: "verified", email: "adult@example.test" });
  mocks.ensureAdultIdentity.mockResolvedValue({ id: "app-adult", auth_subject: "verified" });
  answers("go");
});
afterEach(() => { vi.clearAllMocks(); vi.restoreAllMocks(); vi.unstubAllEnvs(); });

describe("codes", () => {
  it("counts a code before the provider sees it, and gives the count back once it was right", async () => {
    mocks.verifyOtp.mockImplementation(async () => {
      expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual(["kwl_signin_reserve"]);
      return { data: { session: { access_token: TOKEN } }, error: null };
    });
    expect(setBy(await type(), "session")?.value).toBe(TOKEN);
    expect(mocks.rpc.mock.calls.map(([name]) => name)).toEqual(["kwl_signin_reserve", "kwl_signin_give_back"]);
    expect(counted(1)).toEqual({ p_kind: "code", p_address: counted().p_address, p_visitor: counted().p_visitor });
  });
  it("keeps the count of a wrong code", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status: 403, code: "otp_expired" } });
    expect(where(await type()).reason).toBe("code-invalid");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it("sends only keyed hashes, the same for an address however it is typed, and never the address or the visitor", async () => {
    await type("Adult@Example.test"); await ask("adult@example.test");
    const sent = JSON.stringify(mocks.rpc.mock.calls);
    expect(sent).not.toMatch(/example\.test|203\.0\.113/i);
    expect(counted().p_address).toMatch(/^[0-9a-f]{64}$/); expect(counted().p_visitor).toMatch(/^[0-9a-f]{64}$/);
    const asked = mocks.rpc.mock.calls.find(([, args]) => args.p_kind === "email")![1];
    expect(asked.p_address).toBe(counted().p_address); expect(asked.p_visitor).toBe(counted().p_visitor);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "another-key"); mocks.rpc.mockClear(); await ask();
    expect(counted().p_address).not.toBe(asked.p_address);
  });
  it("checks no code once they are used up, or when it can't be counted", async () => {
    answers("stop");
    expect(where(await type()).reason).toBe("code-wait");
    for (const [data, error] of [[null, null], ["go", { message: "down" }], [true, null], ["wait", null]]) {
      answers(data, error);
      expect(where(await type()).reason).toBe("unavailable");
    }
    mocks.rpc.mockRejectedValue(new Error("down"));
    expect(where(await type()).reason).toBe("unavailable");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
  it("says to use the link once those words are approved, and until then that sign-in isn't available", async () => {
    const page = async () => renderToStaticMarkup(await SignInPage({ searchParams: Promise.resolve({ reason: "code-wait" }) }));
    expect(await page()).toContain("Sign-in is not available at the moment.");
    expect(await page()).not.toContain("Too many codes");
    mocks.approved = true;
    expect(await page()).toContain("Too many codes have been tried. Open the link in your email in this browser instead, or try a code again in an hour.");
  });
});

describe("emails", () => {
  it("sends one only after it is counted, and none once the limit is reached or it can't be counted", async () => {
    expect(where(await ask()).sent).toBe("1"); expect(mocks.signInWithOtp).toHaveBeenCalledTimes(1);
    expect(counted().p_day_total).toBeGreaterThan(0);
    mocks.signInWithOtp.mockClear();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const [data, error] of [["stop", null], [null, null], ["go", { message: "down" }]]) {
      answers(data, error);
      const response = await ask();
      expect(where(response)).toMatchObject({ reason: "unavailable" }); expect(response.headers.get("set-cookie")).toBeNull();
    }
    // Even then, "Keep me signed in" stops counting once it is unticked: an earlier code still works.
    answers("stop"); expect((await ask("adult@example.test", undefined, `${KEEP_COOKIE}=1`)).cookies.get(KEEP_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
    expect((await ask("adult@example.test", undefined, `${KEEP_COOKIE}=1`, true)).headers.get("set-cookie")).toBeNull();
    expect(log.mock.calls).toEqual(Array(3).fill(["sign_in_email_limit_reached"]));
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("sends no second email within the wait, answers the same, and leaves this browser's own request working", async () => {
    answers("wait");
    const again = await ask("adult@example.test", undefined, waiting());
    expect(where(again).sent).toBe("1"); expect(again.cookies.getAll().map(c => c.name)).toEqual([KEEP_COOKIE]);
    // The latest "Keep me signed in" choice still counts, either way (roll-120 Q02 J01-4).
    expect(again.cookies.get(KEEP_COOKIE)).toMatchObject({ value: "", maxAge: 0 });
    expect((await ask("adult@example.test", undefined, waiting(), true)).cookies.get(KEEP_COOKIE)).toMatchObject({ value: "1", maxAge: 600 });
    // Another browser can still take the code from the email that has just gone.
    const other = await ask();
    expect(where(other).sent).toBe("1"); expect(other.cookies.get(EMAIL_COOKIE)?.value).toBe("adult@example.test");
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("ends the wait when the sender refuses, so the next try is a real one", async () => {
    mocks.signInWithOtp.mockResolvedValue({ error: { message: "down" } });
    expect(where(await ask()).reason).toBe("unavailable");
    expect(mocks.rpc.mock.calls[1]).toEqual(["kwl_signin_give_back", { p_kind: "email", p_address: counted().p_address, p_visitor: counted().p_visitor }]);
  });
});

it.each([
  ["203.0.113.9", "203.0.113.9"], ["::ffff:203.0.113.9", "203.0.113.9"], ["127.0.0.1", null], ["::1", null], [null, null],
  ["2001:DB8:0:12:aaaa:bbbb:cccc:dddd", "2001:db8:0:12"], ["2001:db8:0000:0012::1", "2001:db8:0:12"], ["2001:db8::1", "2001:db8:0:0"],
])("counts %s as %s", (ip, visitor) => { expect(visitorOf(ip)).toBe(visitor); });
