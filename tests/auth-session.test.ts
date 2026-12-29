import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as callback } from "../app/auth/callback/route";
import { POST as enterCode } from "../app/auth/code/route";
import { POST as requestLink } from "../app/auth/request/route";
import { POST as signOut } from "../app/auth/sign-out/route";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ensureAdultIdentity, getAuthClient, resolveAdultSession, verifyProviderIdentity,
  type IdentityStore, type SessionIo,
} from "../lib/auth/session";
import { appOrigin, cookieOptions, EMAIL_COOKIE, FLOW_COOKIE, isTemporaryEmailFailure, isTemporarySessionFailure, safeReturnPath, tokenExpiry } from "../lib/auth/policy";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

const NOW = Date.parse("2026-10-31T09:00:00Z");
const adult = { id: "app-adult", auth_subject: "provider-adult", email: "adult@example.test", is_admin: false };
/** A database in which this adult has bought nothing. */
const nothingBought = { from: () => ({ select: () => ({ eq: () => ({ data: [], error: null, eq: async () => ({ data: [], error: null }) }) }) }) } as unknown as SupabaseClient;
const token = (exp = NOW / 1000 + 3600, extra = {}) =>
  `header.${Buffer.from(JSON.stringify({ exp, ...extra })).toString("base64url")}.untrusted-signature`;
function io(): SessionIo {
  return {
    verify: vi.fn().mockResolvedValue({ id: adult.auth_subject, email: adult.email }),
    findAdult: vi.fn().mockResolvedValue(adult),
    accessRows: vi.fn().mockResolvedValue({ purchases: [], subscriptions: [] }),
  };
}
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Supabase auth network deadline", () => {
  const origin = "https://keepwise.example";
  const provider = "https://supabase.example";
  const nonce = "a".repeat(64);
  const waitingCookies = `${FLOW_COOKIE}=${nonce}; ${EMAIL_COOKIE}=adult%40example.test`;
  const post = (path: string, body: string) => new NextRequest(`${origin}${path}`, { method: "POST", headers: {
    origin, cookie: waitingCookies, "content-type": "application/x-www-form-urlencoded",
  }, body });
  const cases = [
    ["email request", "/auth/v1/otp", () => requestLink(post("/auth/request", "email=adult%40example.test&adult=yes"))],
    ["email link", "/auth/v1/verify", () => callback(new NextRequest(
      `${origin}/auth/callback?state=${nonce}&token_hash=${"b".repeat(64)}&type=email`,
      { headers: { cookie: waitingCookies } },
    ))],
    ["email code", "/auth/v1/verify", () => enterCode(post("/auth/code", "code=123456"))],
    ["session identity", "/auth/v1/user", () => verifyProviderIdentity(getAuthClient()!, token())],
  ] as const;

  it.each(cases)("returns promptly when %s stalls", async (_path, endpoint, start) => {
    vi.useFakeTimers();
    vi.stubEnv("APP_URL", origin);
    vi.stubEnv("SUPABASE_URL", provider);
    vi.stubEnv("SUPABASE_ANON_KEY", "sb_publishable_synthetic_only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_synthetic_only");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(AbortSignal, "timeout").mockImplementation((milliseconds) => {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), milliseconds);
      return controller.signal;
    });
    const fetchProvider = vi.fn((input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve, reject) => {
      // The count in our own database answers. The sign-in service is what stalls.
      if (String(input).includes("/rest/v1/rpc/kwl_signin_")) return resolve(Response.json("go"));
      releaseProvider = () => reject(new DOMException("Synthetic network abort", "AbortError"));
      init?.signal?.addEventListener("abort", releaseProvider, { once: true });
    }));
    let releaseProvider = () => {};
    vi.stubGlobal("fetch", fetchProvider);
    let completed = false;
    const resultPromise = start().then(
      (response) => { completed = true; return response; },
      (error: Error) => { completed = true; return error; },
    );
    try {
      await vi.advanceTimersByTimeAsync(9000);
      expect(completed).toBe(true);
      const asked = fetchProvider.mock.calls.filter(([to]) => !String(to).includes("/rest/v1/rpc/kwl_signin_"));
      expect(asked).toHaveLength(1);
      const [input, init] = asked[0];
      expect(new URL(String(input)).pathname).toBe(endpoint);
      expect(init?.signal?.aborted).toBe(true);
      const result = await resultPromise;
      if (result instanceof Response) {
        expect(result.status).toBe(303);
        const destination = new URL(result.headers.get("location")!);
        expect(destination.searchParams.get("reason")).toBe("unavailable");
        expect(destination.searchParams.has("sent")).toBe(false);
        expect(result.headers.get("set-cookie")).toBeNull();
      } else {
        expect(result).toEqual(new Error("auth_unavailable"));
      }
    } finally {
      releaseProvider();
      await resultPromise;
    }
  });
});

describe("scoped provider logout", () => {
  it("aborts a hung Supabase logout and clears this browser's cookies", async () => {
    vi.useFakeTimers();
    const origin = "https://keepwise.example";
    const provider = "https://supabase.example";
    const key = "sb_secret_synthetic_only";
    const browserToken = token();
    vi.stubEnv("APP_URL", origin);
    vi.stubEnv("SUPABASE_URL", provider);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", key);
    let releaseProvider = () => {};
    const fetchProvider = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((resolve) => {
      releaseProvider = () => resolve(new Response(null, { status: 204 }));
      init?.signal?.addEventListener("abort", releaseProvider, { once: true });
    }));
    vi.stubGlobal("fetch", fetchProvider);
    let completed = false;
    const responsePromise = signOut(new NextRequest(`${origin}/auth/sign-out`, { method: "POST", body: `owner=${HERE.id}`, headers: {
      origin, cookie: `${HERE.current}; ${HERE.session}=${browserToken}; ${FLOW_COOKIE}=made-up; ${EMAIL_COOKIE}=made-up`, "content-type": "application/x-www-form-urlencoded",
    } })).then((response) => { completed = true; return response; });
    try {
      await vi.advanceTimersByTimeAsync(2000);
      expect(completed).toBe(true);
      expect(fetchProvider).toHaveBeenCalledTimes(1);
      const [url, options] = fetchProvider.mock.calls[0];
      expect(String(url)).toBe(`${provider}/auth/v1/logout?scope=local`);
      expect(new Headers(options?.headers).get("apikey")).toBe(key);
      expect(new Headers(options?.headers).get("authorization")).toBe(`Bearer ${browserToken}`);
      expect(options?.signal?.aborted).toBe(true);
      const response = await responsePromise;
      expect(response.status).toBe(303);
      for (const name of [HERE.session, FLOW_COOKIE, EMAIL_COOKIE]) expect(response.cookies.get(name)?.maxAge).toBe(0);
    } finally {
      releaseProvider();
      await responsePromise;
    }
  });
});

describe("verified adult session", () => {
  it("distinguishes absent, expired and malformed sessions without a provider call", async () => {
    const deps = io();
    expect((await resolveAdultSession(null, deps, NOW)).status).toBe("absent");
    expect((await resolveAdultSession(token(NOW / 1000), deps, NOW)).status).toBe("expired");
    expect((await resolveAdultSession("made-up-cookie", deps, NOW)).status).toBe("invalid");
    expect(deps.verify).not.toHaveBeenCalled();
  });
  it("never trusts forged future-expiry or admin claims in a cookie", async () => {
    const deps = io();
    vi.mocked(deps.verify).mockResolvedValue(null);
    const jwt = token(undefined, { sub: adult.auth_subject, is_admin: true });
    expect(await resolveAdultSession(jwt, deps, NOW)).toEqual({ status: "invalid", user: null });
    expect(deps.verify).toHaveBeenCalledWith(jwt);
    expect(deps.findAdult).not.toHaveBeenCalled();
  });
  it("ends a reviewer's sign-in on the next page once review sign-in is off, and nobody else's (roll-113 G02 J01-7)", async () => {
    const reviewer = "review-apple4821@keepwise.uk";
    vi.stubEnv("REVIEWER_NONE_EMAIL", reviewer); vi.stubEnv("REVIEWER_NONE_CODE", "4829105736");
    const status = async (email: string) => {
      const deps = io();
      vi.mocked(deps.verify).mockResolvedValue({ id: adult.auth_subject, email });
      return (await resolveAdultSession(token(), deps, NOW)).status;
    };
    vi.stubEnv("REVIEWER_SIGN_IN", "1");
    expect(await status(reviewer)).toBe("authenticated");
    // Its slot has moved to a new address.
    expect(await status("review-older48210@keepwise.uk")).toBe("invalid");
    vi.stubEnv("REVIEWER_SIGN_IN", "");
    expect(await status(reviewer)).toBe("invalid");
    expect(await status("hello@keepwise.uk")).toBe("authenticated");
    expect(await status(adult.email)).toBe("authenticated");
  });
  it("binds app identity to the verified subject, never the supplied email", async () => {
    const deps = io();
    vi.mocked(deps.findAdult).mockResolvedValue({ ...adult, auth_subject: "someone-else" });
    expect((await resolveAdultSession(token(), deps, NOW)).status).toBe("invalid");
    expect(deps.findAdult).toHaveBeenCalledWith(adult.auth_subject);
    expect(deps.accessRows).not.toHaveBeenCalled();
  });
  it("reports an unlinked identity without granting access", async () => {
    const deps = io();
    vi.mocked(deps.findAdult).mockResolvedValue(null);
    expect(await resolveAdultSession(token(), deps, NOW)).toEqual({ status: "unlinked", user: null });
  });
  it("authenticates an unpaid adult without granting paid/current access or metadata admin", async () => {
    const result = await resolveAdultSession(token(undefined, { is_admin: true }), io(), NOW);
    expect(result.status).toBe("authenticated");
    expect(result.user).toEqual({ id: adult.id, email: adult.email, isAdmin: false, hasPaidPurchase: false, isCurrent: false });
  });
  it("reads paid/current state only from matching System rows", async () => {
    const deps = io();
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [
      { user_id: "other", tier: "system", status: "paid", updates_until: "2027-10-31" },
      { user_id: adult.id, tier: "concierge", status: "paid", updates_until: "2027-10-31" },
      { user_id: adult.id, tier: "system", status: "refunded", updates_until: "2027-10-31" },
    ], subscriptions: [] });
    expect((await resolveAdultSession(token(), deps, NOW)).user?.hasPaidPurchase).toBe(false);
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [
      { user_id: adult.id, tier: "system", status: "paid", updates_until: "2026-10-31" },
    ], subscriptions: [] });
    expect((await resolveAdultSession(token(), deps, NOW)).user).toMatchObject({ hasPaidPurchase: true, isCurrent: true });
  });
  it("keeps paid access when updates lapse, and requires a current active renewal", async () => {
    const deps = io();
    const purchases = [{ user_id: adult.id, tier: "system", status: "paid", updates_until: "2025-10-31" }];
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases, subscriptions: [] });
    expect((await resolveAdultSession(token(), deps, NOW)).user).toMatchObject({ hasPaidPurchase: true, isCurrent: false });
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases, subscriptions: [
      { user_id: adult.id, status: "active", current_period_end: "2027-10-31T00:00:00Z" },
    ] });
    expect((await resolveAdultSession(token(), deps, NOW)).user?.isCurrent).toBe(true);
  });
  it("fails closed on provider or database outages", async () => {
    const deps = io();
    vi.mocked(deps.verify).mockRejectedValue(new Error("private provider message"));
    expect(await resolveAdultSession(token(), deps, NOW)).toEqual({ status: "unavailable", user: null });
    const other = io();
    vi.mocked(other.accessRows).mockRejectedValue(new Error("private DB details"));
    expect(await resolveAdultSession(token(), other, NOW)).toEqual({ status: "unavailable", user: null });
  });
  it("calls only a refusal an invalid session: a redirect, limit or fault is an outage", async () => {
    const client = (status: number, code?: string) => ({ auth: { getUser: async () => ({ data: { user: null }, error: { status, code } }) } }) as unknown as SupabaseClient;
    for (const [status, code] of [[401, "bad_jwt"], [403, "bad_jwt"], [403, "session_not_found"], [404, "user_not_found"]] as const) {
      expect(await verifyProviderIdentity(client(status, code), token())).toBeNull();
    }
    for (const status of [302, 408, 429, 503]) await expect(verifyProviderIdentity(client(status), token())).rejects.toThrow("auth_unavailable");
    for (const error of [{}, ...[0, 302, 408, 429, 500, 503].map(status => ({ status }))]) {
      expect(isTemporaryEmailFailure(error)).toBe(true); expect(isTemporarySessionFailure(error)).toBe(true);
    }
    for (const [status, code] of [[400, "otp_expired"], [403, "otp_expired"], [422, "otp_expired"], [403, "user_banned"]] as const) {
      expect(isTemporaryEmailFailure({ status, code })).toBe(false);
    }
    // About our key or an existing sign-in, never about the emailed code, and the other way round (R69 J01-2).
    for (const code of ["bad_jwt", "session_not_found", "session_expired"]) {
      expect(isTemporaryEmailFailure({ status: 403, code }), code).toBe(true);
      expect(isTemporarySessionFailure({ status: 403, code }), code).toBe(false);
    }
    expect(isTemporaryEmailFailure({ name: "AuthSessionMissingError", status: 400 })).toBe(true);
    expect(isTemporarySessionFailure({ name: "AuthSessionMissingError", status: 400 })).toBe(false);
    expect(isTemporarySessionFailure({ status: 403, code: "otp_expired" })).toBe(true);
  });
  it("treats a 4xx that names no refusal of the credential as an outage (A02 J01-8, A07 J21-1)", async () => {
    const client = (error: object) => ({ auth: { getUser: async () => ({ data: { user: null }, error }) } }) as unknown as SupabaseClient;
    // A readable 401 about our key, a gateway's JSON 403, a timeout, and codes about something else.
    for (const error of [{ status: 401 }, { status: 403 }, { status: 401, code: "no_authorization" }, { status: 408, code: "bad_jwt" },
      { status: 400, code: "validation_failed" }, { status: 403, code: "" }, { status: 400, code: 400 }]) {
      expect(isTemporaryEmailFailure(error), JSON.stringify(error)).toBe(true); expect(isTemporarySessionFailure(error), JSON.stringify(error)).toBe(true);
      await expect(verifyProviderIdentity(client(error), token())).rejects.toThrow("auth_unavailable");
    }
  });
  it("requires provider-confirmed email and ignores user-supplied verification metadata", async () => {
    const getUser = vi.fn().mockResolvedValue({ data: { user: {
      id: adult.auth_subject, email: adult.email, email_confirmed_at: null, is_anonymous: false, phone: "",
      user_metadata: { email_verified: true, is_admin: true },
    } }, error: null });
    const client = { auth: { getUser } } as unknown as SupabaseClient;
    expect(await verifyProviderIdentity(client, token())).toBeNull();
    getUser.mockResolvedValue({ data: { user: {
      id: adult.auth_subject, email: adult.email, email_confirmed_at: "2026-10-31T08:00:00Z", is_anonymous: false, phone: "",
      user_metadata: { is_admin: true },
    } }, error: null });
    expect(await verifyProviderIdentity(client, token())).toEqual({ id: adult.auth_subject, email: adult.email });
    expect(getUser).toHaveBeenCalledWith(token());
  });
  it("an answer that names no user is an outage, never an ended sign-in (Astra Q11 J01-4)", async () => {
    const says = (user: unknown) => ({ auth: { getUser: async () => ({ data: { user }, error: null }) } }) as unknown as SupabaseClient;
    for (const user of [null, {}, [], { id: "" }, { id: adult.auth_subject }, { email: adult.email }, { id: 7, email: adult.email },
      // Half an answer, or one whose parts aren't what they should be (roll-44 Q02 J01-4).
      { id: adult.auth_subject, email: adult.email }, { id: adult.auth_subject, email: adult.email, email_confirmed_at: "2026-10-31T08:00:00Z" },
      ...[true, 1, "yes"].map((email_confirmed_at) => ({ id: adult.auth_subject, email: adult.email, email_confirmed_at, is_anonymous: false, phone: "" })),
      { id: adult.auth_subject, email: adult.email, email_confirmed_at: "2026-10-31T08:00:00Z", is_anonymous: false, phone: 7 },
      // Without the phone, a phone check can't be told from an email one (roll-80 Q06 J01-1).
      ...[{}, { phone: null }, { phone: "", phone_confirmed_at: 7 }].map((phone) => ({ id: adult.auth_subject, email: adult.email, email_confirmed_at: "2026-10-31T08:00:00Z", is_anonymous: false, ...phone }))]) {
      await expect(verifyProviderIdentity(says(user), token()), JSON.stringify(user)).rejects.toThrow("auth_unavailable");
      const deps = { ...io(), verify: (jwt: string) => verifyProviderIdentity(says(user), jwt) };
      expect((await resolveAdultSession(token(), deps, NOW)).status).toBe("unavailable");
    }
    // Whole answers about an account that may not come in are still refused.
    const whole = { id: adult.auth_subject, email: adult.email, email_confirmed_at: "2026-10-31T08:00:00Z", is_anonymous: false, phone: "" };
    expect(await verifyProviderIdentity(says(whole), token())).not.toBeNull();
    for (const no of [{ email_confirmed_at: undefined }, { is_anonymous: true }, { email: "", is_anonymous: true }]) {
      expect(await verifyProviderIdentity(says({ ...whole, ...no }), token()), JSON.stringify(no)).toBeNull();
    }
  });
  it("refuses an account that has a phone, whose texted code would look like an emailed one (Astra Q11 J01-5)", async () => {
    const says = (extra: object) => ({ auth: { getUser: async () => ({ data: { user: { id: adult.auth_subject, email: adult.email,
      email_confirmed_at: "2026-10-31T08:00:00Z", is_anonymous: false, phone: "", ...extra } }, error: null }) } }) as unknown as SupabaseClient;
    for (const extra of [{ phone: "447700900000" }, { phone: "", phone_confirmed_at: "2026-10-31T08:59:00Z" }]) {
      expect(await verifyProviderIdentity(says(extra), token())).toBeNull();
    }
    expect(readFileSync("docs/launch/HOSTED_SETUP_NOTES.md", "utf8")).toContain("Keep the Phone provider off");
  });
});

describe("verified-subject account provisioning", () => {
  const identity = { id: adult.auth_subject, email: adult.email };
  it("does not take over an existing email-only record after an insert collision", async () => {
    const store: IdentityStore = { find: vi.fn().mockResolvedValue(null), insert: vi.fn().mockResolvedValue(null) };
    expect(await ensureAdultIdentity(identity, store)).toBeNull();
    expect(vi.mocked(store.find).mock.calls).toEqual([[identity.id], [identity.id]]);
    expect(store.insert).toHaveBeenCalledWith(identity);
  });
  it("reuses an existing subject and tolerates only same-subject creation races", async () => {
    const store: IdentityStore = {
      find: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(adult),
      insert: vi.fn().mockResolvedValue(null),
    };
    expect(await ensureAdultIdentity(identity, store)).toEqual(adult);
    vi.mocked(store.find).mockResolvedValue(adult);
    vi.mocked(store.insert).mockClear();
    expect(await ensureAdultIdentity(identity, store)).toEqual(adult);
    expect(store.insert).not.toHaveBeenCalled();
  });
});

describe("auth request policy", () => {
  it("returns invitees to the founding form without passing along codes or allowing subpaths", () => {
    expect(safeReturnPath("/founding")).toBe("/founding");
    expect(safeReturnPath("/founding?code=private#token")).toBe("/founding");
    expect(safeReturnPath("/founding/extra")).toBe("/library");
    // One receipt by its reference, and nothing else after it.
    const receipt = "/account/receipt?purchase=12345678-1234-4234-8234-123456789abc";
    expect(safeReturnPath(receipt)).toBe(receipt);
    for (const wrong of ["/account/receipt?purchase=other", `${receipt}&next=x`, `${receipt}#x`, `//evil.test${receipt}`, `${receipt}\n`, "/account/receipt"]) {
      expect(safeReturnPath(wrong), wrong).toBe("/library");
    }
  });
  it.each(["https://evil.test", "//evil.test", "/\\evil.test", "/%2f%2fevil.test", "/admin/blocks", "/auth/callback?token_hash=x",
    "/checkout/stay-current", "/plan/other", "/planning"])(
    "rejects unsafe or unsupported return paths: %s", (path) => expect(safeReturnPath(path)).toBe("/library"),
  );
  it("keeps supported paths but strips all query and fragment values", () => {
    expect(safeReturnPath("/library/first-phone?answers=private#token")).toBe("/library/first-phone");
    expect(safeReturnPath("/checkout/system")).toBe("/checkout/system");
    expect(safeReturnPath("/plan?answers=private")).toBe("/plan");
  });
  it("requires an explicit HTTPS application origin in production", () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("APP_URL", "http://localhost:3000");
    expect(appOrigin()).toBeNull();
    vi.stubEnv("APP_URL", "https://keepwise.example");
    expect(appOrigin()).toBe("https://keepwise.example");
    expect(cookieOptions(60)).toEqual({ httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 });
  });
  it("does not mistake decoding expiry for identity verification", () => {
    expect(tokenExpiry(token())).toBe(NOW / 1000 + 3600);
    expect(tokenExpiry("not-a-token")).toBeNull();
  });
});

describe("KW-S2 auto-renewing membership access", () => {
  const withWindow = (access_starts: string, access_ends: string) => {
    const deps = io();
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [], subscriptions: [], membership: { access_starts, access_ends } });
    return deps;
  };
  it("a founding member who paid before 18 Jan 2027 is a member but not yet in the library", async () => {
    const { hasLibraryAccess, hasCurrentEntitlement } = await import("../lib/access");
    const user = (await resolveAdultSession(token(), withWindow("2027-01-18T00:00:00Z", "2028-01-18T00:00:00Z"), NOW)).user!;
    expect(user).toMatchObject({ hasPaidPurchase: true, isCurrent: false, accessStartsAt: "2027-01-18T00:00:00.000Z",
      accessEndsAt: "2028-01-18T00:00:00.000Z" });
    expect(hasLibraryAccess(user)).toBe(false); expect(hasCurrentEntitlement(user)).toBe(false);
  });
  it("opens inside the window and closes at its end", async () => {
    const { hasLibraryAccess } = await import("../lib/access");
    const inside = (await resolveAdultSession(token(), withWindow("2026-10-01T00:00:00Z", "2027-10-01T00:00:00Z"), NOW)).user!;
    expect(inside.isCurrent).toBe(true); expect(hasLibraryAccess(inside)).toBe(true);
    const ended = (await resolveAdultSession(token(), withWindow("2025-10-01T00:00:00Z", "2026-10-30T00:00:00Z"), NOW)).user!;
    expect(ended.isCurrent).toBe(false); expect(hasLibraryAccess(ended)).toBe(false);
  });
  it("an adult with no membership of their own uses the household's window, marked as shared", async () => {
    const { hasLibraryAccess } = await import("../lib/access");
    const deps = io();
    vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [], subscriptions: [], membership: null,
      household: { access_starts: "2026-10-01T00:00:00Z", access_ends: "2027-10-01T00:00:00Z" } });
    const user = (await resolveAdultSession(token(), deps, NOW)).user!;
    // Not their own payment: they can still buy, and are never told to renew someone else's membership.
    expect(user).toMatchObject({ hasPaidPurchase: false, isCurrent: true, viaHousehold: true, accessEndsAt: "2027-10-01T00:00:00.000Z" });
    expect(hasLibraryAccess(user)).toBe(true);
    const { purchaseStanding } = await import("../lib/billing/standing");
    expect(await purchaseStanding(user, nothingBought)).toBe("none");
  });
  it("an open household window covers an adult whose own membership ended; an open own window always wins", async () => {
    const { hasLibraryAccess } = await import("../lib/access");
    const at = (membership: { access_starts: string; access_ends: string }, household: { access_starts: string; access_ends: string }) => {
      const deps = io(); vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [], subscriptions: [], membership, household });
      return resolveAdultSession(token(), deps, NOW);
    };
    const ended = { access_starts: "2025-10-01T00:00:00Z", access_ends: "2026-10-30T00:00:00Z" };
    const open = { access_starts: "2026-10-01T00:00:00Z", access_ends: "2027-10-01T00:00:00Z" };
    const covered = (await at(ended, open)).user!;
    expect(covered).toMatchObject({ viaHousehold: true, hasPaidPurchase: true, ownAccessEndsAt: "2026-10-30T00:00:00.000Z" });
    expect(hasLibraryAccess(covered)).toBe(true);
    // Their own billing standing reads their own ended membership, never the partner's later end date.
    const { purchaseStanding } = await import("../lib/billing/standing");
    expect(await purchaseStanding(covered, nothingBought)).toBe("ended");
    const { ownEndsAt } = await import("../lib/access");
    expect(ownEndsAt(covered)).toBe("2026-10-30T00:00:00.000Z");
    // A paid membership that has not started yet (founding) while a partner's is open: still a member.
    const waiting = (await at({ access_starts: "2027-01-18T00:00:00Z", access_ends: "2028-01-18T00:00:00Z" }, open)).user!;
    expect(waiting.viaHousehold).toBe(true); expect(await purchaseStanding(waiting, null)).toBe("member");
    const ownOpen = (await at({ access_starts: "2026-09-01T00:00:00Z", access_ends: "2027-11-01T00:00:00Z" }, open)).user!;
    expect(ownOpen.viaHousehold).toBeUndefined(); expect(ownOpen.accessEndsAt).toBe("2027-11-01T00:00:00.000Z");
    // Both ended: the adult sees their own standing, not the household's.
    const bothEnded = (await at(ended, { access_starts: "2025-01-01T00:00:00Z", access_ends: "2026-01-01T00:00:00Z" })).user!;
    expect(bothEnded.viaHousehold).toBeUndefined(); expect(hasLibraryAccess(bothEnded)).toBe(false);
  });
  it("an ended household window gives no access, and an unreadable one is ignored", async () => {
    const { hasLibraryAccess } = await import("../lib/access");
    const at = (household: { access_starts: string; access_ends: string }) => {
      const deps = io(); vi.mocked(deps.accessRows).mockResolvedValue({ purchases: [], subscriptions: [], membership: null, household });
      return resolveAdultSession(token(), deps, NOW);
    };
    const ended = (await at({ access_starts: "2025-10-01T00:00:00Z", access_ends: "2026-10-30T00:00:00Z" })).user!;
    expect(hasLibraryAccess(ended)).toBe(false);
    const junk = (await at({ access_starts: "nope", access_ends: "2027-10-01T00:00:00Z" })).user!;
    expect(junk.hasPaidPurchase).toBe(false); expect(junk.viaHousehold).toBeUndefined();
  });
  it("an unreadable window is ignored rather than trusted", async () => {
    const user = (await resolveAdultSession(token(), withWindow("not a date", "2027-10-01T00:00:00Z"), NOW)).user!;
    expect(user.hasPaidPurchase).toBe(false);
  });
});

it("never takes a token's issue time as proof of the email address (R69 J01-5)", async () => {
  const seconds = NOW / 1000;
  for (const claims of [{ iat: seconds }, { iat: seconds, amr: [] }, { iat: seconds, amr: [{ method: "token_refresh", timestamp: seconds }] },
    { iat: seconds, amr: [{ method: "password", timestamp: seconds }] }]) {
    const session = await resolveAdultSession(token(undefined, claims), io(), NOW);
    expect(session.status).toBe("authenticated");
    expect(session).not.toHaveProperty("signedInAt");
  }
  // A new code gives a new token that says so, and the same adult can then go on.
  const jwt = token(undefined, { iat: seconds, amr: [{ method: "otp", timestamp: seconds - 5 }] });
  expect(await resolveAdultSession(jwt, io(), NOW)).toMatchObject({ status: "authenticated", signedInAt: seconds - 5 });
  expect(await resolveAdultSession(jwt, { ...io(), verify: async () => null }, NOW)).toEqual({ status: "invalid", user: null });
});
