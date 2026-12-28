import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import Page from "../app/account/delete/page";
import { POST } from "../app/auth/delete-account/route";
import { serve as middleware } from "../middleware";
import { adultTag } from "../lib/household/adult-tag";
import { freshForDeletion } from "../lib/account-erasure";

const mocks = vi.hoisted(() => ({ db: vi.fn(), cancel: vi.fn(), session: vi.fn() }));
vi.mock("../lib/auth/session", () => ({ authConfigured: () => true, getAdultSession: mocks.session }));
vi.mock("../lib/db", () => ({ getDb: mocks.db }));
vi.mock("../lib/notices/acknowledgement", () => ({ requestCancellation: mocks.cancel }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: () => ({ get: () => undefined, getAll: () => [] }) }));
const origin = "https://fixture.example";
const period = "2030-06-01T23:30:00Z";
const user = { id: "adult", hasPaidPurchase: true };
const rpc = vi.fn();
let subs: Record<string, unknown>[];
let payments: Record<string, unknown>[];
beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("ERASURE_RECEIPT_SECRET", "r".repeat(32));
  mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user });
  mocks.cancel.mockResolvedValue(true);
  rpc.mockResolvedValue({ data: { due: null, pending: false } });
  subs = [{ id: "own", user_id: user.id, plan: "family-year", status: "active", current_period_end: period }];
  payments = [];
  mocks.db.mockReturnValue({ rpc, from: (table: string) => ({ select: () => ({ eq: () => ({
    data: table === "billing_subscriptions" ? subs : payments,
    single: async () => ({ data: { auth_subject: "subject" } }),
  }) }) }) });
});
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
const page = async () => renderToStaticMarkup(await Page({}));
const submit = (confirm: string, extra = {}) => POST(new NextRequest(origin + "/auth/delete-account", {
  method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ confirm, owner: adultTag(user.id), ...extra }),
}));

for (const ua of ["Safari", "KeepWiseApp/1 (ios)", "KeepWiseApp/1 (android)"]) {
  it.each(["active", "cancelling", "paused", "unpaid", "incomplete", "past_due", "ended", "none"])(
    ua + " offers the correct deletion action for %s", async status => {
      const headers = { "user-agent": ua };
      expect(middleware(new NextRequest(origin + "/account/delete", { headers })).status).toBe(200);
      expect(middleware(new NextRequest(origin + "/auth/delete-account", { method: "POST", headers })).status).toBe(200);
      if (status === "none") {
        subs = [];
        mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user: { ...user, hasPaidPurchase: false } });
      }
      else if (status === "ended") Object.assign(subs[0], { status: "canceled", ended_at: "2025-01-01" });
      else if (status === "cancelling") subs[0].cancel_at_period_end = true;
      else subs[0].status = status;
      const html = await page();
      expect(html).not.toMatch(/£|data-kw-buy|checkout\/system/);
      if (status === "active" || status === "cancelling") {
        expect(html).toContain(status === "active" ? "set to renew" : "will not renew");
        expect(html).toContain("Delete my account when my membership ends on 2 June 2030");
        expect(html).not.toContain("Permanently delete my account");
        rpc.mockResolvedValueOnce({ data: status === "active" });
        expect((await submit("queue", { period })).headers.get("location")).toContain("state=queued");
        expect(rpc).toHaveBeenCalledWith("kwe_queue_deletion", expect.objectContaining({ adult: "adult", sub: "own", period_end: period }));
        expect(mocks.cancel).toHaveBeenCalledTimes(status === "active" ? 1 : 0);
      } else if (status === "ended" || status === "none") {
        expect(html).toContain(status === "ended" ? "membership has ended" : "no membership");
        expect(html).toContain("Permanently delete my account");
      } else {
        expect(html).toContain(status.replace("_", " "));
        expect(html).toContain("End my membership now and continue");
        expect(html).not.toContain("Permanently delete my account");
        expect((await submit("end-now")).headers.get("location")).toContain("state=ending");
        expect(mocks.cancel).toHaveBeenCalledWith(expect.anything(), "adult", expect.objectContaining({ status }), "end-now", null, expect.any(Date));
      }
    });
}

it("points to the existing fast refund and does not trust a stale date or an injected owner", async () => {
  payments = [{ subscription_id: "own", paid_at: new Date().toISOString(), cancel_info_at: new Date().toISOString() }];
  expect(await page()).toContain("14-day refund window");
  expect((await submit("queue", { period: "2031-01-01" })).headers.get("location")).toContain("state=membership");
  expect((await submit("queue", { period, adult: "other" })).headers.get("location")).toContain("state=confirm");
  expect(mocks.cancel).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledTimes(1);
});
it("shows durable scheduled deletion, holds recovery and allows withdrawal", async () => {
  subs = [];
  rpc.mockResolvedValueOnce({ data: { due: period, pending: true } });
  const html = await page();
  expect(html).toContain("finishing your cancellation");
  expect(html).toContain("Cancel scheduled deletion");
  expect(html).not.toContain("Permanently delete my account");
  rpc.mockResolvedValueOnce({ data: true });
  expect((await submit("unqueue")).headers.get("location")).toContain("state=cancelled");
  expect(rpc).toHaveBeenCalledWith("kwe_cancel_deletion", { adult: "adult" });
});
it("holds unfinished billing even without a scheduled deletion", async () => {
  subs = [];
  rpc.mockResolvedValueOnce({ data: { due: null, pending: true } });
  expect(await page()).not.toContain("Permanently delete my account");
});
it("shows only the public request route in rollback", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "1");
  const html = await page();
  expect(html).toContain("mailto:");
  expect(html).not.toMatch(/<form|href="\/sign-in/);
});
it("accepts only the first ten minutes", () => {
  expect(freshForDeletion(1000, 1599999)).toBe(true);
  for (const issued of [undefined, 1000, 1601]) expect(freshForDeletion(issued, 1600000)).toBe(false);
});

it("shows the scheduled date and withdrawal on Account without a query flag", async () => {
  rpc.mockResolvedValueOnce({ data: { due: period, pending: false } });
  const { default: Account } = await import("../app/account/page");
  const html = renderToStaticMarkup(await Account({}));
  expect(html).toContain("2 June 2030");
  expect(html).toContain("Cancel scheduled deletion");
  expect(html).toContain('value="unqueue"');
});

it("does not show destructive controls on a stale sign-in and offers email reauthentication", async () => {
  mocks.session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000) - 601, user });
  const html = await page();
  expect(html).toContain("/sign-in?next=/account/delete");
  expect(html).not.toContain('value="queue"');
  expect((await submit("queue", { period })).headers.get("location")).toBe(origin + "/sign-in?next=/account/delete");
  expect(mocks.cancel).not.toHaveBeenCalled();
  const { default: SignIn } = await import("../app/sign-in/page");
  const signIn = renderToStaticMarkup(await SignIn({ searchParams: Promise.resolve({ next: "/account/delete" }) }));
  expect(signIn).toContain('action="/auth/request"');
  expect(signIn).toContain('name="next" value="/account/delete"');
});

it("changes nothing for an adult the page was not made for (R73 J01-2)", async () => {
  for (const [confirm, extra] of [["delete", {}], ["queue", { period }], ["end-now", {}], ["unqueue", {}]] as const) {
    for (const owner of [adultTag("someone-else"), ""]) expect((await submit(confirm, { ...extra, owner })).headers.get("location")).toBe(origin + "/account/delete?state=confirm");
  }
  expect(rpc).not.toHaveBeenCalled(); expect(mocks.cancel).not.toHaveBeenCalled();
  expect(await page()).toContain(`name="owner" value="${adultTag(user.id)}"`);
});
