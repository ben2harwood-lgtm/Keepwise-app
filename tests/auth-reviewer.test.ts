import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { EMAIL_COOKIE, FLOW_COOKIE } from "../lib/auth/policy";

const mocks = vi.hoisted(() => ({
  getAuthClient: vi.fn(), verifyProviderIdentity: vi.fn(), ensureAdultIdentity: vi.fn(), identityStore: vi.fn(),
  revokeProviderSession: vi.fn(), getDb: vi.fn(), signInWithOtp: vi.fn(), verifyOtp: vi.fn(),
  generateLink: vi.fn(), createUser: vi.fn(), rpc: vi.fn(),
}));
vi.mock("../lib/auth/session", () => mocks);
vi.mock("../lib/db", () => ({ getDb: mocks.getDb }));
import { POST as requestLink } from "../app/auth/request/route";
import { GET as openLink } from "../app/auth/callback/route";
import { POST as typeCode } from "../app/auth/code/route";
import * as reviewer from "../lib/auth/reviewer";
import { isReviewerAddress, isReviewerCode, isReviewerEmail, isReviewPurchaser, reviewerAccount, reviewerAddresses } from "../lib/auth/reviewer";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

const ORIGIN = "https://keepwise.example";
const NOW = Date.parse("2026-12-20T09:00:00Z");
const DAY = 24 * 3600 * 1000;
const NONCE = "a".repeat(64);
const TOKEN = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 + 3600 })).toString("base64url")}.signature`;
// Made-up addresses and codes: the real ones live only in Worker secrets.
const REVIEWER = "review-apple4821@keepwise.uk";
const CODE = "4829105736";
const EXPIRED = "review-expired4821@keepwise.uk", EXPIRED_CODE = "5930216847";
const ACTIVE = "review-active4821@keepwise.uk", ACTIVE_CODE = "6041327958";

function form(path: string, body: string, cookie = "") {
  return new NextRequest(`${ORIGIN}${path}`, { method: "POST", headers: {
    "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...(cookie ? { cookie } : {}),
  }, body });
}
const withCookies = (email: string) => `${FLOW_COOKIE}=${NONCE}; ${EMAIL_COOKIE}=${encodeURIComponent(email)}`;
const reasonOf = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("reason");

/** The three accounts set, and review sign-in switched on (unless told otherwise). */
function on(signIn = "1") {
  vi.stubEnv("REVIEWER_NONE_EMAIL", REVIEWER); vi.stubEnv("REVIEWER_NONE_CODE", CODE);
  vi.stubEnv("REVIEWER_EXPIRED_EMAIL", EXPIRED); vi.stubEnv("REVIEWER_EXPIRED_CODE", EXPIRED_CODE);
  vi.stubEnv("REVIEWER_ACTIVE_EMAIL", ACTIVE); vi.stubEnv("REVIEWER_ACTIVE_CODE", ACTIVE_CODE);
  vi.stubEnv("REVIEWER_SIGN_IN", signIn);
}

beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(NOW);
  vi.stubEnv("APP_URL", ORIGIN); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
  mocks.getAuthClient.mockReturnValue({ auth: { signInWithOtp: mocks.signInWithOtp, verifyOtp: mocks.verifyOtp } });
  mocks.getDb.mockReturnValue({ rpc: mocks.rpc, auth: { admin: { generateLink: mocks.generateLink, createUser: mocks.createUser } } });
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "kws_reviewer_reserve" ? 5 : name === "kwl_signin_reserve" ? "go" : null, error: null }));
  mocks.identityStore.mockReturnValue({});
  mocks.signInWithOtp.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: TOKEN } }, error: null });
  mocks.generateLink.mockResolvedValue({ data: { properties: { hashed_token: "h".repeat(40) } }, error: null });
  mocks.createUser.mockResolvedValue({ error: null });
  mocks.verifyProviderIdentity.mockResolvedValue({ id: "verified", email: REVIEWER });
  mocks.ensureAdultIdentity.mockResolvedValue({ id: "app-adult", auth_subject: "verified" });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("store-review sign-in settings", () => {
  it("is off unless the switch is exactly 1, and each account needs its own address and code", () => {
    expect(reviewerAccount(REVIEWER)).toBeNull();
    on(""); expect(reviewerAccount(REVIEWER)).toBeNull();
    for (const value of ["true", "yes", "on", " 1x", "0"]) { on(value); expect(reviewerAccount(REVIEWER), value).toBeNull(); }
    on(); expect(reviewerAccount(REVIEWER)).toEqual({ slot: "none", email: REVIEWER, code: CODE });
    expect(reviewerAccount(EXPIRED)?.slot).toBe("expired");
    expect(reviewerAccount(ACTIVE)?.slot).toBe("active");
    vi.stubEnv("REVIEWER_EXPIRED_CODE", ""); expect(reviewerAccount(EXPIRED)).toBeNull();
    expect(reviewerAccount(REVIEWER)).not.toBeNull();
  });
  it("has no end date: an account still works years later while the switch is on", () => {
    on(); vi.setSystemTime(NOW + 3 * 365 * DAY);
    expect(isReviewerEmail(ACTIVE)).toBe(true);
    expect(isReviewerCode(ACTIVE, ACTIVE_CODE)).toBe(true);
  });
  it.each(["someone@gmail.com", "x@keepwise.uk.evil.test", "hello@keepwise.uk", "app-review@keepwise.uk", "review-short@keepwise.uk", "review-with space1@keepwise.uk"])("only ever signs in review-<random> on our own domain: %s", (email) => {
    on(); vi.stubEnv("REVIEWER_NONE_EMAIL", email);
    expect(reviewerAccount(email)).toBeNull();
    expect(isReviewerCode(email, CODE)).toBe(false);
    // The bar on real payments is wider: any address of ours in a setting, even a mistyped one.
    expect(isReviewerAddress(email)).toBe(email.endsWith("@keepwise.uk"));
  });
  it("bars an old reviewer address from real payments after its slot has moved on, and with no setting at all", () => {
    on(); expect(isReviewerAddress("review-older4821@keepwise.uk")).toBe(true);
    for (const name of ["REVIEWER_NONE_EMAIL", "REVIEWER_EXPIRED_EMAIL", "REVIEWER_ACTIVE_EMAIL"]) vi.stubEnv(name, "");
    expect(isReviewerAddress(REVIEWER)).toBe(true); expect(isReviewerAddress("hello@keepwise.uk")).toBe(false);
  });
  it.each(["123456", "12345678901", "48291057ab", "4829 105736"])("needs a ten-digit code: %s", (code) => {
    on(); vi.stubEnv("REVIEWER_NONE_CODE", code); expect(reviewerAccount(REVIEWER)).toBeNull();
  });
  it("refuses an address set for two accounts, for both", () => {
    on(); vi.stubEnv("REVIEWER_ACTIVE_EMAIL", EXPIRED);
    expect(reviewerAccount(EXPIRED)).toBeNull();
    expect(reviewerAddresses().map(a => a.slot)).toEqual(["none"]);
    expect(isReviewerAddress(EXPIRED)).toBe(true); // Still barred from real payments.
  });
  it("refuses a code set for two accounts, for both", () => {
    on(); vi.stubEnv("REVIEWER_ACTIVE_CODE", ` ${EXPIRED_CODE} `);
    expect([REVIEWER, EXPIRED, ACTIVE].map(email => reviewerAccount(email)?.slot)).toEqual(["none", undefined, undefined]);
  });
  it("matches the address in any case and each account's own code exactly", () => {
    on();
    expect(isReviewerEmail("Review-Apple4821@KeepWise.uk")).toBe(true);
    expect(isReviewerEmail("other@keepwise.uk")).toBe(false);
    expect(isReviewerCode(REVIEWER, CODE)).toBe(true);
    expect(isReviewerCode(REVIEWER, "4829105737")).toBe(false);
    expect(isReviewerCode(REVIEWER, ACTIVE_CODE)).toBe(false);
    expect(isReviewerCode(ACTIVE, CODE)).toBe(false);
    expect(isReviewerCode("other@keepwise.uk", CODE)).toBe(false);
  });
  it("only the never-had and expired accounts may start a test purchase", () => {
    on();
    expect([REVIEWER, EXPIRED, ACTIVE, "other@keepwise.uk"].map(isReviewPurchaser)).toEqual([true, true, false, false]);
    on(""); expect([REVIEWER, EXPIRED].map(isReviewPurchaser)).toEqual([false, false]);
  });
  it("bars every reviewer address from real payments for good, switch on or off, and the older single address too", () => {
    on(""); vi.stubEnv("REVIEWER_NONE_CODE", ""); vi.stubEnv("REVIEWER_EXPIRED_CODE", ""); vi.stubEnv("REVIEWER_ACTIVE_CODE", "");
    expect([REVIEWER, EXPIRED, ACTIVE].map(isReviewerAddress)).toEqual([true, true, true]);
    expect(isReviewerAddress("Review-Active4821@KeepWise.uk ")).toBe(true);
    expect(isReviewerAddress("adult@example.test")).toBe(false);
    expect(isReviewerAddress("")).toBe(false);
    vi.stubEnv("REVIEWER_EMAIL", "old-review@keepwise.uk");
    expect(isReviewerAddress("old-review@keepwise.uk")).toBe(true);
    expect(isReviewerEmail("old-review@keepwise.uk")).toBe(false);
  });
});

describe("store-review sign-in routes", () => {
  it("compares only the five admitted guesses in a concurrent burst", async () => {
    on();
    let attempts = 0;
    mocks.rpc.mockImplementation(async (name: string) => {
      return { data: name === "kws_reviewer_reserve" && attempts < 5 ? ++attempts : null, error: null };
    });
    const compare = vi.spyOn(reviewer, "isReviewerCode");
    try {
      const responses = await Promise.all(Array.from({ length: 12 }, () =>
        typeCode(form("/auth/code", "code=4829105737", withCookies(REVIEWER)))));
      expect(compare).toHaveBeenCalledTimes(5);
      expect(responses.every(r => reasonOf(r) === "code-invalid")).toBe(true);
      expect(mocks.rpc).toHaveBeenCalledTimes(12);
      expect(mocks.generateLink).not.toHaveBeenCalled();
    } finally { compare.mockRestore(); }
  });
  it("sends no email for the review address but still starts the browser's request", async () => {
    on();
    const response = await requestLink(form("/auth/request", `email=${encodeURIComponent(REVIEWER)}&adult=yes`));
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
    expect(response.cookies.get(EMAIL_COOKIE)?.value).toBe(REVIEWER);
    expect(new URL(response.headers.get("location")!).searchParams.get("sent")).toBe("1");
  });
  it("still emails every other address, even with the review sign-in on", async () => {
    on();
    await requestLink(form("/auth/request", "email=adult%40example.test&adult=yes"));
    expect(mocks.signInWithOtp).toHaveBeenCalledTimes(1);
  });
  it("signs the reviewer in with the fixed code through a real provider session", async () => {
    on();
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(mocks.generateLink).toHaveBeenCalledWith({ type: "magiclink", email: REVIEWER });
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: "h".repeat(40), type: "email" });
    expect(mocks.verifyProviderIdentity).toHaveBeenCalledWith(mocks.getAuthClient(), TOKEN);
    expect(setBy(response, "session")?.value).toBe(TOKEN);
  });
  it("creates the review account if it was deleted, so the deletion test can be repeated", async () => {
    on();
    mocks.generateLink.mockResolvedValueOnce({ data: null, error: { message: "not found" } })
      .mockResolvedValueOnce({ data: { properties: { hashed_token: "h".repeat(40) } }, error: null });
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(mocks.createUser).toHaveBeenCalledWith({ email: REVIEWER, email_confirm: true });
    expect(setBy(response, "session")?.value).toBe(TOKEN);
  });
  it("treats a wrong code for the review address like any wrong code, and counts it", async () => {
    on();
    const response = await typeCode(form("/auth/code", "code=4829105737", withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("code-invalid");
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve", { p_slot: "none" }]]);
    expect(mocks.generateLink).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
  });
  it("refuses even the right code while locked, and does not touch the provider", async () => {
    on();
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("code-invalid");
    expect(mocks.generateLink).not.toHaveBeenCalled();
    expect(setBy(response, "session")).toBeUndefined();
  });
  it.each([
    ["the counter errors", async () => ({ data: null, error: { message: "down" } })],
    ["the counter throws", async () => { throw new Error("down"); }],
    ["the counter returns nothing", async () => ({ data: null, error: null })],
    ["the counter returns a boolean instead of a reservation", async () => ({ data: false, error: null })],
    ["the counter returns a reservation with an error", async () => ({ data: 5, error: { message: "down" } })],
  ])("fails closed when %s", async (_name, impl) => {
    on();
    mocks.rpc.mockImplementation(impl as never);
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("code-invalid");
    expect(mocks.generateLink).not.toHaveBeenCalled();
  });
  it("accepts a correct fifth code and clears the count through its reservation", async () => {
    on();
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(setBy(response, "session")?.value).toBe(TOKEN);
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve", { p_slot: "none" }], ["kws_reviewer_reset", { p_slot: "none", p_attempt: 5 }], ["kwa_mark_reviewer", { adult: "app-adult" }]]);
  });
  it("remembers the account itself, and signs nobody in when that can't be written down", async () => {
    on();
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "kws_reviewer_reserve" ? 5 : null, error: name === "kwa_mark_reviewer" ? { message: "down" } : null }));
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("unavailable"); expect(setBy(response, "session")?.value || "").toBe("");
  });
  it("never lets a fixed code sign in another address or another reviewer account, or anyone once the switch is off", async () => {
    on();
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status: 403, code: "otp_expired" } });
    expect(reasonOf(await typeCode(form("/auth/code", `code=${CODE}`, withCookies("adult@example.test"))))).toBe("code-invalid");
    expect(reasonOf(await typeCode(form("/auth/code", `code=${CODE}`, withCookies(ACTIVE))))).toBe("code-invalid");
    vi.stubEnv("REVIEWER_SIGN_IN", "");
    expect(reasonOf(await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER))))).toBe("code-invalid");
    expect(mocks.generateLink).not.toHaveBeenCalled();
  });
  it("counts guesses per account: each sign-in reserves against its own account", async () => {
    on();
    await typeCode(form("/auth/code", "code=1111111111", withCookies(EXPIRED)));
    await typeCode(form("/auth/code", `code=${ACTIVE_CODE}`, withCookies(ACTIVE)));
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve", { p_slot: "expired" }],
      ["kws_reviewer_reserve", { p_slot: "active" }], ["kws_reviewer_reset", { p_slot: "active", p_attempt: 5 }]]);
    expect(mocks.generateLink).toHaveBeenCalledWith({ type: "magiclink", email: ACTIVE });
  });
  it("sends a reviewer address nothing, and signs it in no other way, once review sign-in is off, and says nothing about it (roll-113 G02 J01-7)", async () => {
    on("");
    const asked = await requestLink(form("/auth/request", `email=${encodeURIComponent(REVIEWER)}&adult=yes`));
    expect(new URL(asked.headers.get("location")!).searchParams.get("sent")).toBe("1");
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
    expect(reasonOf(await typeCode(form("/auth/code", "code=12345678", withCookies(REVIEWER))))).toBe("code-invalid");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    // An emailed link from before the switch went off.
    const link = new NextRequest(`${ORIGIN}/auth/callback?state=${NONCE}&token_hash=${"b".repeat(64)}&type=email`, { headers: { cookie: withCookies(REVIEWER) } });
    const opened = await openLink(link);
    expect(reasonOf(opened)).toBe("invalid"); expect(setBy(opened, "session")?.value || "").toBe("");
    expect(mocks.ensureAdultIdentity).not.toHaveBeenCalled();
  });
  it("says in the log when the lock couldn't be reset after a right code, and still signs in (roll-113 G01 J01-4)", async () => {
    on();
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "kws_reviewer_reserve" ? 5 : null, error: name === "kws_reviewer_reset" ? { message: "down" } : null }));
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(setBy(response, "session")?.value).toBe(TOKEN);
    expect(log.mock.calls).toEqual([["reviewer_lock_not_reset"]]);
    log.mockRestore();
  });
  it("is unavailable, not signed in, if the provider cannot make a session", async () => {
    on();
    mocks.generateLink.mockResolvedValue({ data: null, error: { message: "down" } });
    mocks.createUser.mockResolvedValue({ error: { message: "down" } });
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("unavailable");
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve", { p_slot: "none" }]]);
    expect(setBy(response, "session")).toBeUndefined();
  });
});

it("roll-92 Q03 J01-2: the deletion account signs in like the others but can never start a test purchase", async () => {
  const { REVIEWER_SLOTS, isReviewPurchaser } = await import("../lib/auth/reviewer");
  expect(REVIEWER_SLOTS).toContain("deletion");
  vi.stubEnv("REVIEWER_SIGN_IN", "1");
  vi.stubEnv("REVIEWER_DELETION_EMAIL", "review-deletion4821@keepwise.uk");
  vi.stubEnv("REVIEWER_DELETION_CODE", "4821093756");
  expect(isReviewPurchaser("review-deletion4821@keepwise.uk")).toBe(false);
});
