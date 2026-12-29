import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
const mocks = vi.hoisted(() => ({ session: vi.fn(), client: vi.fn(), verify: vi.fn(), db: vi.fn(), cookie: undefined as string | undefined, held: true }));
// Sharing is held off in this build (lib/sync/held.ts); one test lifts the hold to describe the release that opens it.
vi.mock("../lib/sync/held", () => ({ sharingHeld: () => mocks.held }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: mocks.session, getAuthClient: mocks.client, verifyProviderIdentity: mocks.verify }));
vi.mock("../lib/db", () => ({ getDb: mocks.db }));
vi.mock("next/headers", () => ({ cookies: () => ({ getAll: () => [], get: () => mocks.cookie ? { value: mocks.cookie } : undefined }) }));
import { adultTag } from "../lib/household/adult-tag";
import { POST } from "../app/auth/delete-account/route";
import Page from "../app/account/delete/page";
import { deleteProviderUser, eraseAccount, erasureReceipt, ERASURE_COOKIE, finishErasure, receiptHash } from "../lib/account-erasure";
import { DELETED_COPIES, DELETION_COPIES, SHARED_COPIES } from "../lib/deletion-copies";
import { isLaunchPath } from "../lib/launch";
import { claimSignedOff } from "../lib/trust/claims";
import { cookiesOf, setBy } from "./helpers/sign-in-cookies";
const HERE = cookiesOf("adult");
const APP = "https://example.test";
const SUBJECT = "00000000-0000-4000-8000-000000000001";
const receipt = "a".repeat(64);
let job: { subject: string | null } | null;
let provider: ReturnType<typeof vi.fn>;
let rpc: ReturnType<typeof vi.fn>;
let db: SupabaseClient;
let acknowledgementFails = false;
const pendingIntent = { id: "server-intent", tier: "system", amount_pence: 7900, currency: "GBP",
  price_id: "price_fixture", session_id: "cs_test_fixture", created_at: "2026-11-01T00:00:00Z", provider_context: null };
let pending: (typeof pendingIntent)[];
// As the page made for this adult sends it.
const OWNER = `&owner=${encodeURIComponent(adultTag("server-adult"))}`;
function request(body = "confirm=delete", origin: string | null = APP, cookie = "") {
  return new NextRequest(`${APP}/auth/delete-account`, { method: "POST", body: body + OWNER, headers: {
    "content-type": "application/x-www-form-urlencoded", ...(origin ? { origin } : {}), cookie,
  } });
}
beforeEach(() => {
  vi.stubEnv("ERASURE_RECEIPT_SECRET", "x".repeat(32));
  vi.stubEnv("APP_URL", APP); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "made-up-server-key");
  acknowledgementFails = false;
  pending = [];
  job = { subject: SUBJECT }; mocks.cookie = undefined;
  mocks.client.mockReturnValue({}); mocks.verify.mockResolvedValue({ id: SUBJECT });
  provider = vi.fn().mockResolvedValue({ error: null }); rpc = vi.fn().mockResolvedValue({ error: null });
  db = { rpc, auth: { admin: { deleteUser: provider } }, from: (table: string) => ({
    select: () => ({ eq: () => ({
      data: [], error: null,
      is: () => ({ eq: () => ({ is: async () => ({ data: pending, error: null }) }) }),
      single: async () => ({ data: { auth_subject: SUBJECT }, error: null }),
      maybeSingle: async () => ({ data: table === "kwe_erasure_jobs" ? job : null, error: null }),
    }) }),
    update: (value: { subject: null }) => ({ eq: async () => {
      if (acknowledgementFails) return { error: { message: "database_down" } };
      job = value; return { error: null };
    } }),
  }) } as unknown as SupabaseClient;
  mocks.db.mockReturnValue(db);
  mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user: { id: "server-adult" } });
});
afterEach(() => vi.unstubAllEnvs());

describe("adult account erasure", () => {
  it.each([null, "https://foreign.test"])("refuses foreign/missing origin before any mutation", async origin => {
    expect((await POST(request("confirm=delete", origin))).status).toBe(403);
    expect(rpc).not.toHaveBeenCalled(); expect(provider).not.toHaveBeenCalled();
  });
  it.each(["", "confirm=no", "confirm=delete&user_id=somebody-else"])("requires deliberate confirmation and accepts no browser account ID", async body => {
    expect((await POST(request(body))).headers.get("location")).toContain("state=confirm");
    expect(rpc).not.toHaveBeenCalled();
  });
  it("refuses unsigned adults without a server-issued recovery receipt", async () => {
    mocks.session.mockResolvedValue({ status: "invalid", user: null });
    expect((await POST(request())).status).toBe(401); expect(rpc).not.toHaveBeenCalled();
  });
  it("takes identity from the server, deletes provider user, signs out and repeats harmlessly", async () => {
    const response = await POST(request("confirm=delete", APP, `${HERE.current}; ${HERE.session}=made-up`));
    expect(rpc).toHaveBeenCalledWith("kwe_erase_account", { subject: SUBJECT, receipt_hash: receiptHash(erasureReceipt(SUBJECT)), terminal_proofs: [] });
    expect(provider).toHaveBeenCalledWith(SUBJECT);
    expect(response.headers.get("location")).toContain("state=done");
    expect(setBy(response, "session")?.value).toBe("");
    expect(job?.subject).toBeNull();
    mocks.session.mockResolvedValue({ status: "invalid", user: null });
    expect((await POST(request("confirm=delete", APP, `${ERASURE_COOKIE}=${erasureReceipt(SUBJECT)}`))).headers.get("location")).toContain("state=done");
    expect(provider).toHaveBeenCalledTimes(1);
  });
  it("holds in-progress payments without calling the provider or setting a receipt", async () => {
    rpc.mockResolvedValue({ error: { code: "P0001", message: "payment_in_progress" } });
    const response = await POST(request());
    expect(response.headers.get("location")).toContain("state=payment");
    expect(response.cookies.get(ERASURE_COOKIE)).toBeUndefined(); expect(provider).not.toHaveBeenCalled();
  });
  it("holds a live membership, sends the adult to their account page, and sets no receipt", async () => {
    rpc.mockResolvedValue({ error: { code: "P0001", message: "subscription_live" } });
    const response = await POST(request());
    expect(response.headers.get("location")).toContain("state=membership");
    expect(response.cookies.get(ERASURE_COOKIE)).toBeUndefined(); expect(provider).not.toHaveBeenCalled();
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ state: "membership" }) }));
    expect(html).toContain("Nothing has been deleted"); expect(html).toContain('href="/account"');
    expect(html).toContain("cancel your renewal");
  });
  it("sends only an exactly bound terminal proof to the atomic erasure function", async () => {
    pending = [pendingIntent];
    const proof = vi.fn(async () => pendingIntent.session_id);
    await eraseAccount(db, "server-adult", SUBJECT, receipt, proof);
    expect(proof).toHaveBeenCalledWith(expect.objectContaining({ id: pendingIntent.id, sessionId: pendingIntent.session_id, amountPence: 7900 }));
    expect(rpc).toHaveBeenCalledWith("kwe_erase_account", { subject: SUBJECT, receipt_hash: receiptHash(receipt),
      terminal_proofs: [{ intent: pendingIntent.id, provider_session: pendingIntent.session_id }] });
  });
  it.each(["open", "processing", "unknown", "wrong-session"])("makes no database changes when checkout is %s", async state => {
    pending = [pendingIntent];
    const proof = vi.fn(async () => {
      if (state === "wrong-session") return "cs_test_other";
      throw Error(state);
    });
    await expect(eraseAccount(db, "server-adult", SUBJECT, receipt, proof)).rejects.toThrow("payment_in_progress");
    expect(rpc).not.toHaveBeenCalled(); expect(provider).not.toHaveBeenCalled();
  });
  it("sets aside a checkout that never reached Stripe, and holds if the database says it might have", async () => {
    pending = [{ ...pendingIntent, session_id: null as unknown as string }];
    const proof = vi.fn();
    rpc.mockResolvedValueOnce({ error: { message: "intent_recovery_required" } });
    await expect(eraseAccount(db, "server-adult", SUBJECT, receipt, proof)).rejects.toThrow("payment_in_progress");
    expect(rpc.mock.calls).toEqual([["kws_retire_unstarted", { intent: pendingIntent.id }]]);
    await eraseAccount(db, "server-adult", SUBJECT, receipt, proof);
    expect(rpc).toHaveBeenLastCalledWith("kwe_erase_account", expect.objectContaining({ terminal_proofs: [] }));
    expect(proof).not.toHaveBeenCalled();
  });
  it("refuses unproven checkout on the route without issuing a retry receipt, and explains recovery truthfully", async () => {
    pending = [pendingIntent];
    vi.stubEnv("BILLING_MODE", "");
    const response = await POST(request());
    expect(response.headers.get("location")).toContain("state=payment");
    expect(response.cookies.get(ERASURE_COOKIE)).toBeUndefined();
    expect(rpc).not.toHaveBeenCalled(); expect(provider).not.toHaveBeenCalled();
    const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ state: "payment" }) }));
    expect(html).toContain("cannot yet confirm"); expect(html).toContain("retry here"); expect(html).toContain("contact support");
    expect(html).not.toContain("A payment is still in progress.");
  });
  it("never claims completion on provider failure, and retries after the adult is unlinked", async () => {
    provider.mockResolvedValueOnce({ error: { code: "unexpected_failure" } });
    const failed = await POST(request());
    expect(failed.headers.get("location")).toContain("state=retry");
    expect(job?.subject).toBe(SUBJECT);
    const ticket = failed.cookies.get(ERASURE_COOKIE)!;
    expect(failed.headers.get("set-cookie")).toContain("HttpOnly");
    mocks.session.mockResolvedValue({ status: "unlinked", user: null });
    const retry = await POST(request("confirm=delete", APP, `${ERASURE_COOKIE}=${ticket.value}`));
    expect(retry.headers.get("location")).toContain("state=done"); expect(job?.subject).toBeNull();
    // The account's row has gone by now. The receipt still says whose it was, so their plans here can go (Q12 J01-6).
    const press = "c".repeat(32);
    const again = await POST(request(`confirm=delete&press=${press}`, APP, `${ERASURE_COOKIE}=${ticket.value}`));
    expect(new URL(again.headers.get("location")!).searchParams.get("adult")).toBe(adultTag("server-adult"));
    // A receipt that never knew names nobody, and a refusal repeats the press so that only its own tab stops waiting.
    const unnamed = await POST(request(`confirm=delete&press=${press}`, APP, `${ERASURE_COOKIE}=${erasureReceipt(SUBJECT)}`));
    expect(unnamed.headers.get("location")).toBe(`${APP}/account/delete?state=done&press=${press}`);
    const refused = await POST(request(`confirm=no&press=${press}`));
    expect(refused.headers.get("location")).toBe(`${APP}/account/delete?state=confirm&press=${press}`);
  });
  it("recovers a lost first response using the still-verified provider session", async () => {
    mocks.session.mockResolvedValue({ status: "unlinked", user: null });
    const response = await POST(request("confirm=delete", APP, `${HERE.current}; ${HERE.session}=old-provider-token`));
    expect(mocks.verify).toHaveBeenCalledWith(mocks.client(), "old-provider-token");
    expect(response.headers.get("location")).toContain("state=done");
    expect(rpc).not.toHaveBeenCalled(); expect(provider).toHaveBeenCalledWith(SUBJECT);
  });
  it("does not retry another adult's receipt over a verified unlinked session", async () => {
    mocks.session.mockResolvedValue({ status: "unlinked", user: null });
    const response = await POST(request("confirm=delete", APP, `${HERE.current}; ${HERE.session}=old-provider-token; ${ERASURE_COOKIE}=${receipt}`));
    expect(response.status).toBe(401);
    expect(provider).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("a receipt left here by someone else's deletion never stops this adult, and is replaced by their own", async () => {
    const response = await POST(request("confirm=delete", APP, `${ERASURE_COOKIE}=${receipt}`));
    expect(response.headers.get("location")).toContain("state=done");
    expect(rpc).toHaveBeenCalledWith("kwe_erase_account", expect.objectContaining({ subject: SUBJECT, receipt_hash: receiptHash(erasureReceipt(SUBJECT)) }));
    expect(response.cookies.get(ERASURE_COOKIE)?.value).toContain(erasureReceipt(SUBJECT));
  });
  it("allows a retry when the receipt and still-verified unlinked session agree", async () => {
    mocks.session.mockResolvedValue({ status: "unlinked", user: null });
    const response = await POST(request("confirm=delete", APP, `${HERE.current}; ${HERE.session}=old-provider-token; ${ERASURE_COOKIE}=${erasureReceipt(SUBJECT)}`));
    expect(response.headers.get("location")).toContain("state=done");
    expect(provider).toHaveBeenCalledWith(SUBJECT);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("does not use a receipt over a session that cannot be checked", async () => {
    mocks.session.mockResolvedValue({ status: "unavailable", user: null });
    const response = await POST(request("confirm=delete", APP, `${HERE.current}; ${HERE.session}=unknown; ${ERASURE_COOKIE}=${receipt}`));
    expect(response.headers.get("location")).toContain("state=retry");
    expect(provider).not.toHaveBeenCalled();
  });
  it("does not announce completion when acknowledging provider deletion fails", async () => {
    acknowledgementFails = true;
    const response = await POST(request());
    expect(response.headers.get("location")).toContain("state=retry");
    expect(job?.subject).toBe(SUBJECT);
  });
  describe("the address on Resend's list", () => {
    const entry = "e169aa45-1ecf-4183-9955-b1499d5701d3", email = "parent@example.test";
    const resend = (...answers: [number, object][]) => { const asked: string[] = []; vi.stubEnv("RESEND_SUPPRESSIONS_KEY", "re_madeup_key");
      vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { asked.push(`${init.method} ${url.split("/suppressions/")[1]}`); const [status, body] = answers.shift()!; return Response.json(body, { status }); });
      return asked; };
    const erase = () => eraseAccount(db, "server-adult", SUBJECT, receipt, undefined, email);
    afterEach(() => vi.unstubAllGlobals());
    it("is looked up first, stored by its id with the deletion, and removed after it", async () => {
      const asked = resend([200, { object: "suppression", id: entry, email }], [200, { object: "suppression", id: entry, deleted: true }]);
      rpc.mockImplementation(async (name: string, args: { entries?: string[] }) => ({ data: name === "kwe_unheld_entries" ? args.entries : null, error: null }));
      await erase(); expect(asked).toEqual(["GET parent%40example.test", `DELETE ${entry}`]);
      expect(rpc.mock.calls.map(c => c[0])).toEqual(["kwe_erase_noted", "kwe_unheld_entries", "kwe_suppressions_removed"]);
      expect(rpc.mock.calls[0][1]).toMatchObject({ subject: SUBJECT, at: null, entry }); expect(JSON.stringify(rpc.mock.calls)).not.toContain(email);
    });
    it("deletes nothing while Resend can't be reached, and goes on when our key is the problem", async () => {
      resend([503, {}]); await expect(erase()).rejects.toThrow("suppression_unknown"); expect(rpc).not.toHaveBeenCalled();
      const said = vi.spyOn(console, "error").mockImplementation(() => {});
      resend([401, { name: "restricted_api_key" }]); await erase(); expect(rpc).toHaveBeenCalledWith("kwe_erase_account", expect.anything());
      expect(said).toHaveBeenCalledWith("suppression_lookup_refused"); said.mockRestore();
    });
    it("removes nothing at Resend when the database refuses the deletion", async () => {
      const asked = resend([200, { object: "suppression", id: entry, email }]); rpc.mockResolvedValue({ error: { code: "P0001", message: "subscription_live" } });
      await expect(erase()).rejects.toThrow("subscription_live"); expect(asked).toHaveLength(1);
    });
  });
  it("never tells anyone to clear the site's data without saying what else goes with it (Astra roll-44 Q04 J01-6)", () => {
    expect(DELETION_COPIES).not.toMatch(/site-data settings|[Cc]lear this site/);
    if (!claimSignedOff("CLM-400-109")) expect(DELETED_COPIES).not.toMatch(/site-data settings|[Cc]lear this site/);
    else {
      // Approved (CLM-400-109): the line that says to clear this site's data goes on, at once, to say what else that removes
      // and to save a copy first.
      expect(DELETED_COPIES.match(/[Cc]lear this site/g)).toHaveLength(1);
      const after = DELETED_COPIES.slice(DELETED_COPIES.search(/[Cc]lear this site/));
      expect(after).toMatch(/^clear this site’s data in your browser settings\. That removes everything KeepWise has saved in this browser profile, including anything saved before signing in or by someone else who uses it\. Save a copy of anything you or they still need first\./);
    }
  });
  it("does not take an unclear database answer for a refusal", async () => {
    rpc.mockResolvedValue({ error: { code: "", message: "lost after subscription_live" } });
    await expect(eraseAccount(db, "server-adult", SUBJECT, receipt)).rejects.toThrow("erasure_unavailable");
  });
  it("does not announce completion when the acknowledgement changed no job", async () => {
    const ignored = { ...db, from: (table: string) => ({ ...db.from(table), update: () => ({ eq: async () => ({ error: null }) }) }) } as unknown as SupabaseClient;
    await expect(finishErasure(ignored, receipt)).rejects.toThrow("erasure_unavailable");
  });
  it("does not finish a forged receipt, and treats only provider user_not_found as an idempotent success", async () => {
    job = null;
    await expect(finishErasure(db, receipt)).rejects.toThrow("erasure_unavailable");
    provider.mockResolvedValue({ error: { status: 404, code: "user_not_found" } });
    await expect(deleteProviderUser(db, SUBJECT)).resolves.toBeUndefined();
    provider.mockResolvedValue({ error: { status: 302, code: "user_not_found" } }); // a redirect's body
    await expect(deleteProviderUser(db, SUBJECT)).rejects.toThrow();
    provider.mockResolvedValue({ error: { status: 404, code: "other_error" } });
    await expect(deleteProviderUser(db, SUBJECT)).rejects.toThrow();
  });
  it("has a plain confirmation page, switched off until its release, with no fixed width or account identifier input", async () => {
    // No deletion queued, and (once CLM-400-174 lets the page ask) no unused gift: kws_gifts_for answers an empty list.
    rpc.mockImplementation(async (name: string) => name === "kws_gifts_for" ? { data: [], error: null } : { data: { pending: false, due: null }, error: null });
    const html = renderToStaticMarkup(await Page({}));
    expect(html).toContain('action="/auth/delete-account"'); expect(html).toContain('type="checkbox"');
    // Google Play checks that this page names the app, including before sign-in.
    mocks.session.mockResolvedValueOnce({ status: "absent", user: null });
    for (const page of [html, renderToStaticMarkup(await Page({}))]) {
      expect(page).toContain(DELETION_COPIES);
      expect(page).toContain("Delete your KeepWise account");
      expect(page).toContain("This deletes your account for the KeepWise app on iPhone and Android and for keepwise.uk.");
    }
    expect(html).toContain("six years"); expect(html).toContain("Request any refund first");
    expect(html).toContain("Access ends straight away"); expect(html).toContain("We don’t send a separate email about the deletion.");
    expect(html).not.toMatch(/name="(user_id|subject|email)"|width:375px/);
    // ULT-M1 card: the parked launch-list change stays prohibited; the release owner (lane S2) adds these paths.
    expect(isLaunchPath("/account/delete")).toBe(false);
    expect(isLaunchPath("/auth/delete-account")).toBe(true); // under the existing /auth prefix
  });
  it("does not trust a done query parameter as evidence of completion", async () => {
    mocks.session.mockResolvedValue({ status: "absent", user: null });
    expect(renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ state: "done" }) }))).not.toContain("Your account has been deleted");
    mocks.cookie = receipt; job = { subject: null };
    const done = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ state: "done" }) }));
    expect(done).toContain("Your account has been deleted"); expect(done).toContain(DELETED_COPIES);
    // Only the address above clears this browser, so the finished page is never shown anywhere else.
    await expect(Page({})).rejects.toMatchObject({ digest: expect.stringContaining("/account/delete?state=done") });
    mocks.session.mockResolvedValue({ status: "unlinked", user: null });
    expect(renderToStaticMarkup(await Page({}))).not.toContain("Your account has been deleted");
  });
});

it.each(["expired", "absent", "authenticated"])("returns %s or stale sessions to fresh sign-in before confirming", async status => {
  mocks.session.mockResolvedValue({ status, user: { id: "server-adult" }, signedInAt: Math.floor(Date.now()/1000) - 601 });
  const response = await POST(request());
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(APP + "/sign-in?next=/account/delete");
  expect(rpc).not.toHaveBeenCalled();
  expect(provider).not.toHaveBeenCalled();
});

it("requires a separate receipt secret even when the service key is available", () => {
  for (const key of [undefined, "x".repeat(31)]) {
    vi.stubEnv("ERASURE_RECEIPT_SECRET", key);
    expect(() => erasureReceipt(SUBJECT)).toThrow("erasure_unavailable");
  }
  vi.stubEnv("ERASURE_RECEIPT_SECRET", "y".repeat(32));
  const before = erasureReceipt(SUBJECT);
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "changed");
  expect(erasureReceipt(SUBJECT)).toBe(before);
});

it("retires even unbound pending checkouts only in explicit off mode", async () => {
  vi.stubEnv("BILLING_MODE", "off");
  pending = [{ ...pendingIntent, session_id: null as unknown as string }];
  const proof = vi.fn();
  await eraseAccount(db, "server-adult", SUBJECT, receipt, proof);
  expect(proof).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith("kwe_erase_account", expect.objectContaining({
    terminal_proofs: [{ intent: pendingIntent.id, provider_session: null, billing_off: true }],
  }));
});

it("never takes billing being off as proof about a checkout Stripe knows", async () => {
  vi.stubEnv("BILLING_MODE", "off");
  pending = [pendingIntent];
  await expect(eraseAccount(db, "server-adult", SUBJECT, receipt)).rejects.toThrow("payment_in_progress");
  expect(rpc).not.toHaveBeenCalled();
});

it("replays a lost completion redirect from its one-hour receipt without a second erase", async () => {
  const response = await POST(request());
  const ticket = response.cookies.get(ERASURE_COOKIE)!;
  expect(ticket).toMatchObject({ maxAge: 3600, httpOnly: true, path: "/" });
  mocks.session.mockResolvedValue({ status: "absent", user: null });
  const replay = await POST(request("confirm=delete", APP, `${ERASURE_COOKIE}=${ticket.value}`));
  expect(replay.headers.get("location")).toContain("state=done");
  expect(provider).toHaveBeenCalledTimes(1);
  expect(rpc).toHaveBeenCalledTimes(1);
});

it("fails closed on an absent receipt key before initiating erasure", async () => {
  vi.stubEnv("ERASURE_RECEIPT_SECRET", undefined);
  const response = await POST(request());
  expect(response.headers.get("location")).toContain("state=retry");
  expect(response.cookies.get(ERASURE_COOKIE)).toBeUndefined();
  expect(rpc).not.toHaveBeenCalled();
  expect(provider).not.toHaveBeenCalled();
});

it("tells an adult who shares a plan which browsers keep it", async () => {
  rpc.mockResolvedValue({ data: { pending: false, due: null }, error: null });
  expect(renderToStaticMarkup(await Page({}))).not.toContain(SHARED_COPIES);
  vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("LAUNCH_ALL", "1");
  // Held off: no browser can share, so the page says nothing about shared copies.
  expect(renderToStaticMarkup(await Page({}))).not.toContain(SHARED_COPIES);
  mocks.held = false;
  try { expect(renderToStaticMarkup(await Page({}))).toContain(SHARED_COPIES); } finally { mocks.held = true; }
});
