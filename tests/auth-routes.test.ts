import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { EMAIL_COOKIE, FLOW_COOKIE } from "../lib/auth/policy";
import { ERASURE_COOKIE } from "../lib/account-erasure";

const mocks = vi.hoisted(() => ({
  getAuthClient: vi.fn(), verifyProviderIdentity: vi.fn(), ensureAdultIdentity: vi.fn(),
  identityStore: vi.fn(), revokeProviderSession: vi.fn(), tokenAdult: vi.fn(), getDb: vi.fn(),
  signInWithOtp: vi.fn(), verifyOtp: vi.fn(), rpc: vi.fn(),
}));
vi.mock("../lib/auth/session", () => mocks);
vi.mock("../lib/db", () => ({ getDb: mocks.getDb }));
import { POST as requestLink } from "../app/auth/request/route";
import { GET as callback } from "../app/auth/callback/route";
import { POST as signOut } from "../app/auth/sign-out/route";
import { POST as signOutEverywhere } from "../app/auth/sign-out-everywhere/route";
import { adultTag } from "../lib/household/adult-tag";
import { KEEP_COOKIE } from "../lib/auth/renewal";
import { POST as typeCode } from "../app/auth/code/route";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("app-adult");

const ORIGIN = "https://keepwise.example";
/** As the account page's forms carry it: the adult the page was made for. */
const OWNER = `owner=${encodeURIComponent(adultTag("app-adult"))}`;
const NONCE = "a".repeat(64);
const HASH = "b".repeat(64);
const NOW = Date.parse("2026-10-31T09:00:00Z");
const TOKEN = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 + 3600 })).toString("base64url")}.signature`;
function post(path: string, body = "", origin: string | null = ORIGIN) {
  return new NextRequest(`${ORIGIN}${path}`, { method: "POST", headers: {
    "content-type": "application/x-www-form-urlencoded", ...(origin ? { origin } : {}),
    cookie: `${HERE.current}; ${HERE.session}=${TOKEN}`,
  }, body });
}
function link(cookie = NONCE, state = NONCE, extra = "", email: string | null = "adult@example.test") {
  const cookies = [cookie && `${FLOW_COOKIE}=${cookie}`, email && `${EMAIL_COOKIE}=${encodeURIComponent(email)}`].filter(Boolean);
  return new NextRequest(`${ORIGIN}/auth/callback?state=${state}&token_hash=${HASH}&type=email${extra}`, {
    headers: cookies.length ? { cookie: cookies.join("; ") } : {},
  });
}
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(NOW);
  vi.stubEnv("APP_URL", ORIGIN);
  mocks.getAuthClient.mockReturnValue({ auth: { signInWithOtp: mocks.signInWithOtp, verifyOtp: mocks.verifyOtp } });
  mocks.getDb.mockReturnValue({ rpc: mocks.rpc });
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "kwl_signin_reserve" ? "go" : null, error: null })); mocks.identityStore.mockReturnValue({});
  mocks.signInWithOtp.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: TOKEN } }, error: null });
  mocks.verifyProviderIdentity.mockResolvedValue({ id: "verified-adult", email: "adult@example.test" });
  mocks.ensureAdultIdentity.mockResolvedValue({ id: "app-adult", auth_subject: "verified-adult" });
  mocks.revokeProviderSession.mockResolvedValue(undefined);
  mocks.tokenAdult.mockResolvedValue("app-adult");
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("magic-link request (provider fixtures, no real email)", () => {
  it.each([null, "https://evil.test"])("rejects missing/foreign origin before requesting email", async (origin) => {
    const response = await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes", origin));
    expect(response.status).toBe(403); expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("requires adult self-attestation and a bounded email form", async () => {
    expect((await requestLink(post("/auth/request", "email=adult%40example.test"))).status).toBe(400);
    expect((await requestLink(post("/auth/request", "x=" + "x".repeat(4096)))).status).toBe(400);
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });
  it("binds the return link to a short-lived HttpOnly nonce and never puts email in a redirect", async () => {
    const response = await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes&next=%2Flibrary%2Ffirst-phone"));
    expect(response.status).toBe(303);
    const sent = mocks.signInWithOtp.mock.calls[0][0];
    const redirect = new URL(sent.options.emailRedirectTo);
    expect(redirect.origin).toBe(ORIGIN); expect(redirect.pathname).toBe("/auth/callback");
    expect(redirect.searchParams.get("state")).toMatch(/^[a-f0-9]{64}$/);
    expect(response.cookies.get(FLOW_COOKIE)?.value).toBe(redirect.searchParams.get("state"));
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);
    expect(response.headers.get("set-cookie")).toMatch(/Secure/);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=600/);
    expect(response.headers.get("location")).not.toContain("example.test");
  });
  it("does not report a sent request when configuration/provider is unavailable", async () => {
    mocks.getAuthClient.mockReturnValue(null);
    const response = await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes"));
    const destination = new URL(response.headers.get("location")!);
    expect(destination.searchParams.get("reason")).toBe("unavailable");
    expect(destination.searchParams.has("sent")).toBe(false);
    expect(response.cookies.get(FLOW_COOKIE)).toBeUndefined();
  });
});

describe("one-use provider callback (fixtures)", () => {
  it.each([["", NONCE], [NONCE, "c".repeat(64)]])("rejects scanners/wrong-browser links before consuming a token", async (cookie, state) => {
    const response = await callback(link(cookie, state));
    expect(new URL(response.headers.get("location")!).searchParams.get("reason")).toBe("invalid");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
  });
  it.each([null, "malformed"])("requires the browser's request email cookie before verifying a link", async (email) => {
    const response = await callback(link(NONCE, NONCE, "", email));
    expect(reasonOf(response)).toBe("invalid");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it("rejects an authoritative provider identity for a different address before linking an account", async () => {
    mocks.verifyProviderIdentity.mockResolvedValueOnce({ id: "other-adult", email: "another@example.test" });
    const response = await callback(link());
    expect(reasonOf(response)).toBe("invalid");
    expect(mocks.ensureAdultIdentity).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
    expect(response.cookies.get(FLOW_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(EMAIL_COOKIE)?.maxAge).toBe(0);
    expect(response.headers.get("location")).not.toContain("another");
  });
  it("allows the provider to normalize the case of the requested email", async () => {
    const response = await callback(link(NONCE, NONCE, "", "Adult@Example.Test"));
    expect(setBy(response, "session")?.value).toBe(TOKEN);
  });
  it("verifies token and identity, consumes nonce, sets bounded secure cookie and strips secret/referrer data", async () => {
    const response = await callback(link(NONCE, NONCE, "&next=https%3A%2F%2Fevil.test"));
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: HASH, type: "email" });
    expect(mocks.verifyProviderIdentity).toHaveBeenCalledWith(mocks.getAuthClient(), TOKEN);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/library`);
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(setBy(response, "session")?.value).toBe(TOKEN);
    expect(response.cookies.get(FLOW_COOKIE)?.value).toBe("");
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=lax/i);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=3600/);
    expect(response.headers.get("location")).not.toContain(HASH);
  });
  it("does not mint a cookie for reused/rejected provider tokens", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { message: "private token details", status: 403, code: "otp_expired" } });
    const response = await callback(link());
    expect(setBy(response, "session")).toBeUndefined();
    expect(response.headers.get("location")).not.toContain("private");
  });
  it.each([0, 429, 503])("keeps the waiting browser on temporary verify status %s", async (status) => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status } });
    const response = await callback(link());
    expect(reasonOf(response)).toBe("unavailable");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it.each([{ status: 401, message: "Invalid API key" }, { status: 403, message: "Forbidden" }, { status: 408 }])(
    "keeps the waiting browser when the answer is not a refusal of the link: %j (A02 J01-8)", async (error) => {
      mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error });
      const response = await callback(link());
      expect(reasonOf(response)).toBe("unavailable");
      expect(response.headers.get("set-cookie")).toBeNull();
    });
  it.each(["", "&token_hash=", "&token_hash=short", `&token_hash=${HASH.slice(0, 10)}%20`])("a damaged link leaves the emailed code usable (R69 J01-3): %s", async damaged => {
    for (const type of ["email", "recovery", ""]) {
      const response = await callback(new NextRequest(`${ORIGIN}/auth/callback?state=${NONCE}${type ? `&type=${type}` : ""}${damaged}`, { headers: { cookie: link().headers.get("cookie")! } }));
      expect(new URL(response.headers.get("location")!).searchParams.get("reason")).toBe("invalid");
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });
  it("a link the provider can't find keeps the emailed code usable, but a refused account ends the request (Astra Q11 J01-3)", async () => {
    for (const [code, kept] of [["otp_expired", true], ["user_banned", false]] as const) {
      mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status: 403, code } });
      const response = await callback(link());
      expect(reasonOf(response)).toBe("invalid");
      expect(response.headers.get("set-cookie") === null, code).toBe(kept);
    }
  });
  it("keeps the waiting browser until a provider token has been accepted", async () => {
    mocks.verifyOtp.mockRejectedValueOnce(new Error("verify did not complete"));
    expect((await callback(link())).headers.get("set-cookie")).toBeNull();
    mocks.verifyProviderIdentity.mockRejectedValueOnce(new Error("identity unavailable"));
    const response = await callback(link());
    expect(reasonOf(response)).toBe("unavailable");
    expect(response.cookies.get(FLOW_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(EMAIL_COOKIE)?.maxAge).toBe(0);
  });
  it("does not claim an existing email-only account", async () => {
    mocks.ensureAdultIdentity.mockResolvedValue(null);
    const response = await callback(link());
    expect(new URL(response.headers.get("location")!).searchParams.get("reason")).toBe("link-required");
    expect(setBy(response, "session")).toBeUndefined();
  });
  it("denies expired tokens and failed authoritative identity verification", async () => {
    mocks.verifyProviderIdentity.mockResolvedValue(null);
    expect(setBy((await callback(link())), "session")).toBeUndefined();
    const expired = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 - 1 })).toString("base64url")}.signature`;
    mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: expired } }, error: null });
    expect(setBy((await callback(link())), "session")).toBeUndefined();
  });
});

function codePost(body: string, cookies: Record<string, string> = { [FLOW_COOKIE]: NONCE, [EMAIL_COOKIE]: "adult@example.test" },
  origin: string | null = ORIGIN) {
  const cookie = Object.entries(cookies).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; ");
  return new NextRequest(`${ORIGIN}/auth/code`, { method: "POST", headers: {
    "content-type": "application/x-www-form-urlencoded", ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}),
  }, body });
}
const reasonOf = (response: Response) => new URL(response.headers.get("location")!).searchParams.get("reason");

describe("emailed code typed in the browser that asked (cross-device sign-in)", () => {
  it("keeps the asked-for address in a short-lived HttpOnly cookie for /auth only", async () => {
    const response = await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes"));
    const cookie = response.cookies.get(EMAIL_COOKIE);
    expect(cookie?.value).toBe("adult@example.test");
    expect(cookie?.path).toBe("/auth"); expect(cookie?.httpOnly).toBe(true); expect(cookie?.maxAge).toBe(600);
    expect(response.headers.get("location")).not.toContain("example.test");
  });
  it("signs in with the code, the cookie's address and the provider's email type", async () => {
    const response = await typeCode(codePost("code=123+456&next=%2Fcheckout%2Fsystem"));
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ email: "adult@example.test", token: "123456", type: "email" });
    expect(mocks.verifyProviderIdentity).toHaveBeenCalledWith(mocks.getAuthClient(), TOKEN);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/checkout/system`);
    expect(setBy(response, "session")?.value).toBe(TOKEN);
    expect(response.cookies.get(FLOW_COOKIE)?.value).toBe("");
    expect(response.cookies.get(EMAIL_COOKIE)?.value).toBe("");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it.each([null, "https://evil.test"])("rejects a missing or foreign origin before asking the provider", async (origin) => {
    expect((await typeCode(codePost("code=123456", undefined, origin))).status).toBe(403);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
  it.each([
    [{}], [{ [EMAIL_COOKIE]: "adult@example.test" }], [{ [FLOW_COOKIE]: NONCE }], [{ [FLOW_COOKIE]: NONCE, [EMAIL_COOKIE]: "not-an-email" }],
  ])("refuses a browser that did not ask for the email", async (cookies) => {
    const response = await typeCode(codePost("code=123456", cookies));
    expect(reasonOf(response)).toBe("code-no-request");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
  });
  it.each(["", "12345", "12345678901", "abcdef", "123456%3Cscript%3E"])("refuses a malformed code %j without asking the provider", async (code) => {
    expect(reasonOf(await typeCode(codePost(`code=${code}`)))).toBe("code-invalid");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });
  it("keeps the request on a wrong code so a typo can be fixed, and mints nothing", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { message: "private token details", status: 403, code: "otp_expired" } });
    const response = await typeCode(codePost("code=000000"));
    expect(reasonOf(response)).toBe("code-invalid");
    expect(setBy(response, "session")).toBeUndefined();
    expect(response.cookies.get(FLOW_COOKIE)).toBeUndefined();
    expect(response.headers.get("location")).not.toContain("private");
  });
  it.each([{ status: 401, message: "Invalid API key" }, { status: 403, message: "Forbidden" }, { status: 408 }])(
    "says the service is unavailable, not that the code is wrong, for %j (A02 J01-8)", async (error) => {
      mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error });
      const response = await typeCode(codePost("code=123456"));
      expect(reasonOf(response)).toBe("unavailable");
      expect(response.headers.get("set-cookie")).toBeNull();
    });
  it.each([0, 429, 503])("keeps the waiting browser on temporary code status %s", async (status) => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status } });
    const response = await typeCode(codePost("code=123456"));
    expect(reasonOf(response)).toBe("unavailable");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
  it("clears the waiting browser if identity fails after OTP verification", async () => {
    mocks.verifyProviderIdentity.mockRejectedValueOnce(new Error("identity unavailable"));
    const response = await typeCode(codePost("code=123456"));
    expect(reasonOf(response)).toBe("unavailable");
    expect(response.cookies.get(FLOW_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(EMAIL_COOKIE)?.maxAge).toBe(0);
  });
  it("rejects an authoritative provider identity for a different address after a code is verified", async () => {
    mocks.verifyProviderIdentity.mockResolvedValueOnce({ id: "other-adult", email: "another@example.test" });
    const response = await typeCode(codePost("code=123456"));
    expect(reasonOf(response)).toBe("invalid");
    expect(mocks.ensureAdultIdentity).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
    expect(response.cookies.get(FLOW_COOKIE)?.maxAge).toBe(0);
    expect(response.cookies.get(EMAIL_COOKIE)?.maxAge).toBe(0);
    expect(response.headers.get("location")).not.toContain("another");
  });
  it("does not claim an existing email-only account and ends the request", async () => {
    mocks.ensureAdultIdentity.mockResolvedValue(null);
    const response = await typeCode(codePost("code=123456"));
    expect(reasonOf(response)).toBe("link-required");
    expect(setBy(response, "session")).toBeUndefined();
    expect(response.cookies.get(EMAIL_COOKIE)?.value).toBe("");
  });
  it("reports unavailable, not a wrong code, when the provider is down", async () => {
    mocks.getAuthClient.mockReturnValue(null);
    expect(reasonOf(await typeCode(codePost("code=123456")))).toBe("unavailable");
  });
});

it("keeps the waiting browser when the provider says yes but sends no sign-in (roll-44 Q02 J01-3)", async () => {
  for (const data of [{}, { session: null }, { session: {} }, { session: { access_token: 7 } }]) {
    mocks.verifyOtp.mockResolvedValue({ data, error: null });
    for (const response of [await callback(link()), await typeCode(codePost("code=123456"))]) {
      expect(reasonOf(response)).toBe("unavailable");
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  }
});
it("drops the previous adult's erasure receipt on both successful sign-in paths", async () => {
  for (const response of [await callback(link()), await typeCode(codePost("code=123456"))]) {
    expect(setBy(response, "session")?.value).toBe(TOKEN);
    expect(response.cookies.get(ERASURE_COOKIE)).toMatchObject({ value: "", maxAge: 0, path: "/" });
  }
});

describe("sign out", () => {
  it("rejects a cross-origin sign-out request", async () => {
    expect((await signOut(post("/auth/sign-out", "", "https://evil.test"))).status).toBe(403);
    expect(mocks.revokeProviderSession).not.toHaveBeenCalled();
  });
  it("clears this browser even if provider revocation fails", async () => {
    mocks.revokeProviderSession.mockRejectedValue(new Error("private provider details"));
    const carried = `${HERE.current}; ${HERE.session}=${TOKEN}; ${ERASURE_COOKIE}=${"e".repeat(64)}; ${FLOW_COOKIE}=${NONCE}`;
    const response = await signOut(new NextRequest(`${ORIGIN}/auth/sign-out`, { method: "POST", body: OWNER, headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded", cookie: carried } }));
    expect(response.cookies.get(ERASURE_COOKIE)).toMatchObject({ value: "", maxAge: 0, path: "/" });
    expect(response.status).toBe(303);
    expect(setBy(response, "session")?.value).toBe("");
    expect(response.cookies.get(FLOW_COOKIE)?.value).toBe("");
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/);
    expect(response.headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=1`);
  });
  it("signs out everywhere only when the provider confirms it", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "made-up-service-key");
    mocks.revokeProviderSession.mockResolvedValueOnce(false);
    const failed = await signOutEverywhere(post("/auth/sign-out-everywhere", OWNER));
    expect(failed.headers.get("location")).toBe(`${ORIGIN}/account?result=still-signed-in`);
    expect(failed.headers.get("set-cookie")).toBeNull();
    mocks.revokeProviderSession.mockResolvedValueOnce(true);
    const press = "0123456789abcdef".repeat(2);
    const done = await signOutEverywhere(post("/auth/sign-out-everywhere", `${OWNER}&press=${press}`));
    expect(mocks.revokeProviderSession).toHaveBeenLastCalledWith(TOKEN, "global");
    const landed = new URL(done.headers.get("location")!);
    expect(landed.pathname + landed.search).toBe(`/sign-in?signed_out=everywhere&press=${press}&adult=${encodeURIComponent(adultTag("app-adult"))}`);
    // Anything else in that field is dropped, and with no sign-in here nothing has been ended (A05 J03-5, A06 J01-4).
    for (const body of ["", "press=x%26next%3Dhttps://evil.test"]) {
      mocks.revokeProviderSession.mockResolvedValueOnce(true);
      expect((await signOutEverywhere(post("/auth/sign-out-everywhere", `${OWNER}&${body}`))).headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=everywhere`);
    }
    const nobody = new NextRequest(`${ORIGIN}/auth/sign-out-everywhere`, { method: "POST", headers: { origin: ORIGIN } });
    expect((await signOutEverywhere(nobody)).headers.get("location")).toBe(`${ORIGIN}/sign-in?reason=still-signed-in&next=/account`);
    expect(setBy(done, "session")?.maxAge).toBe(0); expect(setBy(done, "renew")?.maxAge).toBe(0); expect(setBy(done, "kept")?.maxAge).toBe(0);
    expect((await signOutEverywhere(post("/auth/sign-out-everywhere", "", "https://evil.test"))).status).toBe(403);
  });
  it("never signs out an adult the page was not made for (R73 J01-2)", async () => {
    mocks.revokeProviderSession.mockResolvedValue(true);
    mocks.tokenAdult.mockResolvedValue("app-other");
    for (const body of [OWNER, ""]) {
      const everywhere = await signOutEverywhere(post("/auth/sign-out-everywhere", body));
      expect(everywhere.headers.get("location")).toBe(`${ORIGIN}/account?result=still-signed-in`);
      expect(everywhere.headers.get("set-cookie")).toBeNull();
    }
    const here = await signOut(post("/auth/sign-out", `owner=${encodeURIComponent(adultTag("app-other"))}`));
    expect(here.headers.get("location")).toBe(`${ORIGIN}/sign-in`); expect(here.headers.get("set-cookie")).toBeNull();
    mocks.tokenAdult.mockRejectedValue(new Error("auth_unavailable"));
    expect((await signOutEverywhere(post("/auth/sign-out-everywhere", OWNER))).headers.get("location")).toBe(`${ORIGIN}/account?result=still-signed-in`);
    expect(mocks.revokeProviderSession).not.toHaveBeenCalled();
    // Clearing this browser never waits for a provider that is down.
    expect((await signOut(post("/auth/sign-out", `${OWNER}&press=${"c".repeat(32)}`))).headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=1&press=${"c".repeat(32)}&adult=${encodeURIComponent(adultTag("app-adult"))}`);
  });
  it("asks again, without the provider, when the page could only guess the adult from choices saved by another", async () => {
    mocks.tokenAdult.mockRejectedValue(new Error("auth_unavailable"));
    const asked = await signOut(post("/auth/sign-out", `owner=${encodeURIComponent(adultTag("app-other"))}&guess=1`));
    expect(asked.status).toBe(200); expect(asked.headers.get("set-cookie")).toBeNull();
    const id = /name="owner" value="([^"]+)"/.exec(await asked.text())![1];
    const done = await signOut(post("/auth/sign-out", `owner=${id}`));
    expect(done.headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=1`);
    expect(setBy(done, "session")?.value).toBe("");
  });
  it("shows the second button for a guess even when the choices saved here are the same adult's, and lets it clear them (roll-44 Q03 J01-2)", async () => {
    const press = "c".repeat(32);
    const asked = await signOut(post("/auth/sign-out", `${OWNER}&guess=1&press=${press}`));
    expect(asked.status).toBe(200); expect(asked.headers.get("set-cookie")).toBeNull();
    // Its own form must carry the site's address, which "no-referrer" would replace with "null" (roll-44 Q03 J01-1).
    expect(asked.headers.get("referrer-policy")).toBe("same-origin");
    const page = await asked.text();
    expect(page).toContain(`name="owner" value="${adultTag("app-adult")}"`); expect(page).toContain(`name="press" value="${press}"`);
    expect(mocks.revokeProviderSession).not.toHaveBeenCalled();
    expect((await signOut(post("/auth/sign-out", `${OWNER}&press=${press}`))).headers.get("location")).toContain(`&press=${press}&adult=`);
    // Another adult's saved choices: the second press signs out and carries nothing that clears them.
    const other = await (await signOut(post("/auth/sign-out", `owner=${encodeURIComponent(adultTag("app-other"))}&guess=1&press=${press}`))).text();
    expect(other).toContain(`value="${HERE.id}"`); expect(other).not.toContain(press);
  });
  it("never repeats a guessed name as the one who signed out when nobody was signed in (roll-44 Q03 J01-2)", async () => {
    const press = "c".repeat(32);
    const nobody = (body: string) => signOut(new NextRequest(`${ORIGIN}/auth/sign-out`, { method: "POST", body, headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded" } }));
    expect((await nobody(`${OWNER}&guess=1&press=${press}`)).headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=1&press=${press}&nobody=1`);
    expect((await nobody(`owner=${encodeURIComponent('"><script>')}&press=${press}`)).headers.get("location")).toBe(`${ORIGIN}/sign-in?signed_out=1&press=${press}`);
  });
  describe("after the hour is over, with only the renewal cookie left", () => {
    const FRESH = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 + 3600, amr: [{ method: "otp", timestamp: NOW / 1000 - 7200 }] })).toString("base64url")}.signature`;
    const kept = (path: string) => new NextRequest(`${ORIGIN}${path}`, { method: "POST", body: OWNER, headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded", cookie: `${HERE.current}; ${HERE.renew}=${"0123456789abcdef".repeat(2)}.renew-token; ${HERE.kept}=${"0123456789abcdef".repeat(2)}` } });
    const provider = (status: number) => vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ access_token: FRESH, refresh_token: "next-renew-token" }), { status })));
    beforeEach(() => { vi.stubEnv("SUPABASE_URL", "https://supabase.example"); vi.stubEnv("SUPABASE_ANON_KEY", "sb_publishable_synthetic"); });
    afterEach(() => vi.unstubAllGlobals());
    it.each([["/auth/sign-out", signOut, []], ["/auth/sign-out-everywhere", signOutEverywhere, ["global"]]] as const)(
      "%s ends the sign-in at the provider and never sends the renewed cookies", async (path, route, scope) => {
        provider(200); mocks.revokeProviderSession.mockResolvedValue(true);
        const response = await route(kept(path));
        expect(mocks.revokeProviderSession).toHaveBeenCalledWith(FRESH, ...scope);
        expect(setBy(response, "session")).toMatchObject({ value: "", maxAge: 0 });
        expect(setBy(response, "renew")).toMatchObject({ value: "", maxAge: 0 });
        expect(response.headers.get("set-cookie")).not.toMatch(/next-renew-token|signature/);
      });
    it.each([503, 400])("never says it signed out everywhere when the provider answers %i", async status => {
      provider(status);
      const response = await signOutEverywhere(kept("/auth/sign-out-everywhere"));
      expect(response.headers.get("location")).toBe(`${ORIGIN}/account?result=still-signed-in`);
      expect(mocks.revokeProviderSession).not.toHaveBeenCalled();
    });
  });
});

describe("Keep me signed in", () => {
  const PROVED = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 + 3600, amr: [{ method: "otp", timestamp: NOW / 1000 }] })).toString("base64url")}.signature`;
  const waiting = { [FLOW_COOKIE]: NONCE, [EMAIL_COOKIE]: "adult@example.test" };
  beforeEach(() => { mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: PROVED, refresh_token: "renew-token" } }, error: null }); });
  it("remembers the tick for ten minutes, and forgets an earlier one when it is not ticked", async () => {
    const ticked = await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes&keep=yes"));
    expect(ticked.cookies.get(KEEP_COOKIE)).toMatchObject({ value: "1", path: "/auth", maxAge: 600, httpOnly: true });
    expect((await requestLink(post("/auth/request", "email=adult%40example.test&adult=yes"))).cookies.get(KEEP_COOKIE)?.maxAge).toBe(0);
  });
  it("keeps the renewal token only when ticked, for 30 days, out of reach of scripts", async () => {
    const kept = await typeCode(codePost("code=123456", { ...waiting, [KEEP_COOKIE]: "1" }));
    const mark = setBy(kept, "kept")!;
    expect(mark).toMatchObject({ value: expect.stringMatching(/^[a-f0-9]{32}$/), httpOnly: true, secure: true, sameSite: "lax", maxAge: 30 * 86_400 });
    expect(setBy(kept, "renew")).toMatchObject({ value: `${mark.value}.renew-token`, httpOnly: true, secure: true, sameSite: "lax", maxAge: 30 * 86_400 });
    expect(kept.cookies.get(KEEP_COOKIE)?.maxAge).toBe(0);
    const not = await typeCode(codePost("code=123456", waiting));
    expect(setBy(not, "session")?.value).toBe(PROVED);
    for (const part of ["renew", "kept"] as const) expect(setBy(not, part)).toBeUndefined();
  });
  it("falls back to an hour when the provider does not say when the adult signed in", async () => {
    mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: TOKEN, refresh_token: "renew-token" } }, error: null });
    expect(setBy((await typeCode(codePost("code=123456", { ...waiting, [KEEP_COOKIE]: "1" }))), "renew")).toBeUndefined();
  });
});
