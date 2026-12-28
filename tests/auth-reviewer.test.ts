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
import { POST as typeCode } from "../app/auth/code/route";
import * as reviewer from "../lib/auth/reviewer";
import { isReviewerCode, isReviewerEmail, reviewerConfig } from "../lib/auth/reviewer";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

const ORIGIN = "https://keepwise.example";
const NOW = Date.parse("2026-12-20T09:00:00Z");
const DAY = 24 * 3600 * 1000;
const NONCE = "a".repeat(64);
const TOKEN = `header.${Buffer.from(JSON.stringify({ exp: NOW / 1000 + 3600 })).toString("base64url")}.signature`;
const REVIEWER = "app-review@keepwise.uk";
const CODE = "4829105736";

function form(path: string, body: string, cookie = "") {
  return new NextRequest(`${ORIGIN}${path}`, { method: "POST", headers: {
    "content-type": "application/x-www-form-urlencoded", origin: ORIGIN, ...(cookie ? { cookie } : {}),
  }, body });
}
const withCookies = (email: string) => `${FLOW_COOKIE}=${NONCE}; ${EMAIL_COOKIE}=${encodeURIComponent(email)}`;
const reasonOf = (r: Response) => new URL(r.headers.get("location")!).searchParams.get("reason");

function on(until = new Date(NOW + 30 * DAY).toISOString()) {
  vi.stubEnv("REVIEWER_EMAIL", REVIEWER); vi.stubEnv("REVIEWER_CODE", CODE); vi.stubEnv("REVIEWER_UNTIL", until);
}

beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers(); vi.setSystemTime(NOW);
  vi.stubEnv("APP_URL", ORIGIN);
  mocks.getAuthClient.mockReturnValue({ auth: { signInWithOtp: mocks.signInWithOtp, verifyOtp: mocks.verifyOtp } });
  mocks.getDb.mockReturnValue({ rpc: mocks.rpc, auth: { admin: { generateLink: mocks.generateLink, createUser: mocks.createUser } } });
  mocks.rpc.mockImplementation(async (name: string) => ({ data: name === "kws_reviewer_reserve" ? 5 : null, error: null }));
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
  it("is off unless every setting is present and valid", () => {
    expect(reviewerConfig(NOW)).toBeNull();
    on(); expect(reviewerConfig(NOW)).not.toBeNull();
    vi.stubEnv("REVIEWER_CODE", ""); expect(reviewerConfig(NOW)).toBeNull();
  });
  it.each(["someone@gmail.com", "x@keepwise.uk.evil.test", "ab@keepwise.uk", "a b@keepwise.uk"])("only ever accepts our own domain: %s", (email) => {
    on(); vi.stubEnv("REVIEWER_EMAIL", email); expect(reviewerConfig(NOW)).toBeNull();
  });
  it.each(["123456", "12345678901", "48291057ab", "4829 105736"])("needs a ten-digit code: %s", (code) => {
    on(); vi.stubEnv("REVIEWER_CODE", code); expect(reviewerConfig(NOW)).toBeNull();
  });
  it("switches itself off after its date and refuses a window over 45 days", () => {
    on(new Date(NOW - 1000).toISOString()); expect(reviewerConfig(NOW)).toBeNull();
    on(new Date(NOW + 46 * DAY).toISOString()); expect(reviewerConfig(NOW)).toBeNull();
    on(new Date(NOW + 45 * DAY).toISOString()); expect(reviewerConfig(NOW)).not.toBeNull();
    expect(reviewerConfig(NOW + 46 * DAY)).toBeNull();
  });
  it("matches the address in any case and the code exactly", () => {
    on();
    expect(isReviewerEmail("App-Review@KeepWise.uk", NOW)).toBe(true);
    expect(isReviewerEmail("other@keepwise.uk", NOW)).toBe(false);
    expect(isReviewerCode(REVIEWER, CODE, NOW)).toBe(true);
    expect(isReviewerCode(REVIEWER, "4829105737", NOW)).toBe(false);
    expect(isReviewerCode("other@keepwise.uk", CODE, NOW)).toBe(false);
  });
});

describe("store-review sign-in routes", () => {
  it("compares only the five admitted guesses in a concurrent burst", async () => {
    on();
    let attempts = 0;
    mocks.rpc.mockImplementation(async (name: string) => {
      if (name === "kws_reviewer_locked") return { data: false, error: null };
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
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve"]]);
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
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve"], ["kws_reviewer_reset", { p_attempt: 5 }]]);
  });
  it("never lets the fixed code sign in another address, or anyone once it has expired", async () => {
    on();
    mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: { status: 403, code: "otp_expired" } });
    expect(reasonOf(await typeCode(form("/auth/code", `code=${CODE}`, withCookies("adult@example.test"))))).toBe("code-invalid");
    vi.setSystemTime(NOW + 31 * DAY);
    expect(reasonOf(await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER))))).toBe("code-invalid");
    expect(mocks.generateLink).not.toHaveBeenCalled();
  });
  it("is unavailable, not signed in, if the provider cannot make a session", async () => {
    on();
    mocks.generateLink.mockResolvedValue({ data: null, error: { message: "down" } });
    mocks.createUser.mockResolvedValue({ error: { message: "down" } });
    const response = await typeCode(form("/auth/code", `code=${CODE}`, withCookies(REVIEWER)));
    expect(reasonOf(response)).toBe("unavailable");
    expect(mocks.rpc.mock.calls).toEqual([["kws_reviewer_reserve"]]);
    expect(setBy(response, "session")).toBeUndefined();
  });
});
