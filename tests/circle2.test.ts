// KW-CIRCLE2: Circle phase 2 gating, request checks and reminders (database rules: tests-db/circle2.test.ts).
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import { circle2Enabled, circlePayer, circleTester } from "../lib/circle/entitlement";
import { checkNames, circle2Copy, circle2Limits, drillKinds, planActions, readCircle2Request, ukDate } from "../lib/circle/phase2";
import { guestActions } from "../lib/circle/plan";
import { drillReminder, sendDrillReminders } from "../lib/circle/reminders";
import { readUnsubscribe, unsubscribeQuery } from "../lib/notices/tokens";
import type { EmailMessage } from "../lib/notices/provider";
import { POST as unsubscribePost } from "../app/api/notices/unsubscribe/route";
import { POST as dailyRun } from "../app/api/ops/notices/route";
import * as provider from "../lib/notices/provider";
import { circle2Action } from "../app/circle/action2";
import { tokenHash } from "../lib/sync/server";
import Page from "../app/circle/page";

const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), origin: vi.fn() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: mocks.session }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: mocks.rpc }) }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: mocks.origin }) }));

const adult = { id: crypto.randomUUID(), email: "adult@example.test", hasPaidPurchase: true, isCurrent: true };
const origin = "http://localhost:3000";
const member = { status: "member", role: "payer", phase: "active", seat: 1, household: 1, adults: 1, households: 1,
  shared: [], tasks: [], reminders: false, drills: [], checkins: [] };
const tomorrow = () => ukDate(new Date(Date.now() + 86_400_000));
beforeEach(() => {
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("CIRCLE_TEST_ADULTS", adult.email);
  vi.stubEnv("CIRCLE_PHASE2", "1");
  mocks.origin.mockReturnValue(origin);
  mocks.session.mockResolvedValue({ status: "authenticated", user: adult });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

describe("switch", () => {
  it("is off by default, needs exactly 1, and never opens without the phase 1 gates", async () => {
    vi.stubEnv("CIRCLE_PHASE2", undefined);
    expect(circle2Enabled()).toBe(false);
    for (const value of ["", "0", "true", "yes", " 1"]) {
      vi.stubEnv("CIRCLE_PHASE2", value);
      expect(circle2Enabled(), value).toBe(false);
    }
    vi.stubEnv("CIRCLE_PHASE2", "1");
    expect(circle2Enabled()).toBe(true);
    for (const [name, value] of [["CIRCLE_TEST_ADULTS", ""], ["NODE_ENV", "production"], ["KEEPWISE_RELEASE", "r0"], ["KEEPWISE_PREVIEW", "1"]]) {
      vi.stubEnv(name, value);
      expect(circle2Enabled(), name).toBe(false);
      expect(circleTester(adult.email), name).toBe(false);
      vi.stubEnv(name, name === "CIRCLE_TEST_ADULTS" ? adult.email : name === "NODE_ENV" ? "test" : "");
    }
  });

  it("keeps the phase 1 page and refuses every phase 2 call while the switch is off", async () => {
    vi.stubEnv("CIRCLE_PHASE2", undefined);
    expect(await circle2Action({ action: "state" })).toEqual({ status: "unavailable" });
    expect(mocks.session).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    const page = await Page();
    expect(page.type.name).toBe("Circle");
  });

  it("serves the phase 2 page to named testers only when on, and 404s in production", async () => {
    const page = await Page();
    expect(page.type.name).toBe("Circle2");
    expect(page.props.payer).toBe(true);
    mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "other@example.test" } });
    await expect(Page()).rejects.toThrow(/404/);
    vi.stubEnv("NODE_ENV", "production");
    await expect(Page()).rejects.toThrow(/404/);
    const status = async (path: string) => (await middleware(new NextRequest(new URL(path, origin)))).status;
    expect(await status("/circle")).toBe(404);
    vi.stubEnv("NODE_ENV", "test");
    expect(await status("/circle")).toBe(200);
    for (const path of ["/circle/plan", "/circle2", "/api/circle"]) expect(await status(path), path).toBe(404);
  });

  it("stays out of the launch list, sitemap and robots", async () => {
    const { isLaunchPath } = await import("../lib/launch");
    const { sitemapPaths } = await import("../app/sitemap");
    const robots = (await import("../app/robots")).default;
    expect(isLaunchPath("/circle")).toBe(false);
    expect(sitemapPaths()).not.toContain("/circle");
    expect(JSON.stringify(robots())).not.toContain("/circle");
  });

  it("is listed as off in the switch list and documented", () => {
    expect(readFileSync(".env.example", "utf8")).toMatch(/^CIRCLE_PHASE2=0$/m);
    expect(readFileSync("docs/CIRCLE.md", "utf8")).toContain("CIRCLE_PHASE2");
  });
});

describe("requests", () => {
  it("accepts only fixed keys and exact fields", () => {
    expect(readCircle2Request({ action: "plan", shared: ["callback", "pause"] })).toEqual({ action: "plan", args: { shared: ["callback", "pause"] } });
    expect(readCircle2Request({ action: "tasks", self: true, tasks: [] })).toEqual({ action: "tasks", args: { self: "true", tasks: [] } });
    expect(readCircle2Request({ action: "drill", seat: "3", kind: "pause", due: tomorrow() }))
      .toEqual({ action: "drill", args: { seat: "3", kind: "pause", due: tomorrow() } });
    for (const bad of [
      { action: "plan", shared: ["Call Gran on Sunday"] }, { action: "plan", shared: ["callback", "callback"] },
      { action: "tasks", seat: "3", self: true, tasks: [] }, { action: "tasks", seat: "1", tasks: [] }, { action: "tasks", tasks: [] },
      { action: "drill", seat: "3", kind: "visit", due: tomorrow() }, { action: "drill", seat: "3", kind: "pause", due: "2020-01-01" },
      { action: "drill", seat: "3", kind: "pause", due: "2099-02-30" }, { action: "drill", seat: "3", kind: "pause", due: tomorrow(), note: "x" },
      { action: "checkin", name: "child-phone" }, { action: "checkin", name: "code-word", on: "2026-01-01" },
      { action: "invite", household: "5", consent: true }, { action: "invite", household: "2" }, { action: "invite", household: "2", consent: "yes" },
      { action: "accept", token: "short", consent: true }, { action: "accept", token: "a".repeat(43) },
      { action: "create" }, { action: "remove", seat: "1" }, { action: "remove", seat: 3 }, { action: "reminders", on: "true" },
      { action: "undrill", id: "1" }, { action: "state", email: "x@example.test" }, { action: "message", text: "hi" }, null, [], "state",
    ]) expect(readCircle2Request(bad), JSON.stringify(bad)).toBeNull();
  });

  it("sends only a token digest to the database and returns the token once to the payer", async () => {
    mocks.rpc.mockResolvedValue({ data: { ...member, invited: 2 } });
    const result = await circle2Action({ action: "invite", household: "2", consent: true });
    if (result.status !== "member" || !result.token) throw Error("no invitation");
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2", { p_actor: adult.id, p_action: "invite",
      p_args: { household: "2", hash: tokenHash(result.token) } });
    expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain(result.token);
    mocks.rpc.mockResolvedValue({ data: { ...member, role: "adult", seat: 2 } });
    const token = "b".repeat(43);
    expect(await circle2Action({ action: "accept", token, consent: true })).not.toHaveProperty("token");
    expect(mocks.rpc).toHaveBeenLastCalledWith("kw_circle2", { p_actor: adult.id, p_action: "accept", p_args: { hash: tokenHash(token) } });
    expect(JSON.stringify(mocks.rpc.mock.calls)).not.toContain(token);
  });

  it("re-invites a seat with a fresh token", async () => {
    mocks.rpc.mockResolvedValue({ data: { ...member, invited: 4 } });
    const result = await circle2Action({ action: "reinvite", seat: "4", consent: true });
    if (result.status !== "member" || !result.token) throw Error("no invitation");
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2", { p_actor: adult.id, p_action: "reinvite",
      p_args: { seat: "4", hash: tokenHash(result.token) } });
  });

  it("lets an adult who pays for their own current membership start a Circle even while a gift also covers them", async () => {
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const gifted = { ...adult, isAdmin: false, viaGift: true, accessEndsAt: new Date(Date.now() + 300 * 86_400_000).toISOString(), ownAccessEndsAt: later };
    expect(circlePayer(gifted)).toBe(true);
    mocks.session.mockResolvedValue({ status: "authenticated", user: gifted });
    mocks.rpc.mockResolvedValue({ data: member });
    expect(await circle2Action({ action: "create", consent: true })).toEqual(member);
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2", { p_actor: adult.id, p_action: "create", p_args: {} });
  });

  it("still refuses a gift alone, an ended or refunded own membership under a gift, and household cover", () => {
    const earlier = new Date(Date.now() - 86_400_000).toISOString();
    const later = new Date(Date.now() + 30 * 86_400_000).toISOString();
    for (const [why, user] of [
      ["gift only, no payment of their own", { ...adult, hasPaidPurchase: false, viaGift: true }],
      ["gift with no own paid end", { ...adult, viaGift: true }],
      ["gift with an expired own membership", { ...adult, viaGift: true, ownAccessEndsAt: earlier }],
      ["gift with an unreadable own end", { ...adult, viaGift: true, ownAccessEndsAt: "not a date" }],
      ["gift with a refunded own membership (no paid window left)", { ...adult, hasPaidPurchase: false, viaGift: true, ownAccessEndsAt: later }],
      ["gift whose cover is not current", { ...adult, isCurrent: false, viaGift: true, ownAccessEndsAt: later }],
      ["household cover", { ...adult, viaHousehold: true, ownAccessEndsAt: later }],
      ["household cover with a gift", { ...adult, viaHousehold: true, viaGift: true, ownAccessEndsAt: later }],
      ["not current", { ...adult, isCurrent: false }],
      ["no paid purchase", { ...adult, hasPaidPurchase: false }],
    ] as const) expect(circlePayer({ ...user, isAdmin: false }), why).toBe(false);
  });

  it("lets only an adult with their own current paid membership start a Circle, and says clearly why not", async () => {
    for (const change of [{ viaHousehold: true }, { viaGift: true }, { isCurrent: false }, { hasPaidPurchase: false }]) {
      mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, ...change } });
      expect(await circle2Action({ action: "create", consent: true })).toEqual({ status: "denied", reason: "not-eligible" });
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: member });
    expect(await circle2Action({ action: "create", consent: true })).toEqual(member);
    // A one-off buyer passes the account check but has no subscription window: the database refuses, with the reason.
    mocks.rpc.mockResolvedValue({ data: { status: "denied", reason: "not-eligible" } });
    expect(await circle2Action({ action: "create", consent: true })).toEqual({ status: "denied", reason: "not-eligible" });
    // The database's eligibility answer reaches the page unchanged; the action adds no rule of its own.
    mocks.rpc.mockResolvedValue({ data: { status: "none", canStart: true } });
    expect(await circle2Action({ action: "state" })).toEqual({ status: "none", canStart: true });
    mocks.rpc.mockResolvedValue({ data: { status: "none" } });
    expect(await circle2Action({ action: "state" })).toEqual({ status: "none" });
  });

  it("lets a free adult join, check in and leave", async () => {
    mocks.session.mockResolvedValue({ status: "authenticated", user: { ...adult, hasPaidPurchase: false, isCurrent: false } });
    mocks.rpc.mockResolvedValue({ data: { status: "none" } });
    for (const request of [{ action: "checkin", name: "code-word" }, { action: "leave" }, { action: "reminders", on: true }]) {
      expect(await circle2Action(request)).toEqual({ status: "none" });
    }
    expect(mocks.rpc).toHaveBeenLastCalledWith("kw_circle2", { p_actor: adult.id, p_action: "reminders", p_args: { on: true } });
  });

  it("refuses cross-origin, signed-out and unlisted adults before the database, and hides database errors", async () => {
    mocks.origin.mockReturnValueOnce("https://other.example.test");
    expect(await circle2Action({ action: "state" })).toEqual({ status: "unavailable" });
    mocks.session.mockResolvedValueOnce({ status: "absent" });
    expect(await circle2Action({ action: "state" })).toEqual({ status: "unavailable" });
    mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "else@example.test" } });
    expect(await circle2Action({ action: "state" })).toEqual({ status: "unavailable" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ error: { message: "details" } });
    expect(await circle2Action({ action: "state" })).toEqual({ status: "unavailable" });
  });
});

describe("fixed lists", () => {
  const sql = readFileSync("supabase/migrations/kw_circle.sql", "utf8");
  const quoted = (keys: string[]) => keys.map(k => `'${k}'`).join(",");

  it("match the database checks exactly", () => {
    expect(sql).toContain(`array[${quoted(Object.keys(planActions))}]::text[]`);
    expect(sql).toContain(`kind in (${quoted(Object.keys(drillKinds))})`);
    expect(sql).toContain(`name in (${quoted(Object.keys(checkNames))})`);
    expect(sql).toContain("adults > 8 or homes > 4");
    expect(sql).toContain(`interval '${circle2Limits.graceDays} days'`);
    expect(sql).toContain(`interval '${circle2Limits.inviteHours} hours'`);
    expect(sql).toContain(`>= ${circle2Limits.drillsPerAdult}`);
    expect(circle2Limits).toMatchObject({ households: 4, adults: 8 });
  });

  it("keeps phase 1 actions unchanged and adds no child, location or free-text fields", () => {
    for (const [key, label] of Object.entries(guestActions)) expect(planActions[key as keyof typeof planActions]).toBe(label);
    const tables = sql.match(/create table if not exists public\.kw_circle2_\w+ \([\s\S]*?\n\);/g) ?? [];
    expect(tables).toHaveLength(5);
    for (const table of tables) {
      const columns = table.split("\n").slice(1, -1).map(line => line.trim().split(/\s+/)[0]);
      for (const column of columns) expect(column, table).not.toMatch(/child|note|message|text|location|photo|email|label|title|reason/i);
    }
    for (const text of [...Object.values(planActions), ...Object.values(drillKinds), ...Object.values(checkNames), ...Object.values(circle2Copy)]) {
      expect(text).not.toMatch(/£|\bsafe\b|protected|guarantee|verified|monitor (your|their)|track/i);
    }
  });

  it("registers every Circle statement as a claim awaiting Ben", () => {
    const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")) as { claims: { id: string; wording: string; status: string }[] };
    for (const text of [...Object.values(circle2Copy), ...Object.values(drillKinds)]) {
      const claim = register.claims.find(c => c.wording === text);
      expect(claim, text).toBeDefined();
      expect(claim?.status).toBe("pending-ben");
      expect(Number(claim?.id.slice(4))).toBeGreaterThanOrEqual(4501);
      expect(Number(claim?.id.slice(4))).toBeLessThan(4600);
    }
  });
});

describe("drill reminders", () => {
  const sender = () => ({ name: "outbox" as const, send: vi.fn(async (_m: unknown) => ({ id: "x", delivered: true })) });
  const secret = { NOTICES_TOKEN_SECRET: "s".repeat(40) };

  it("send nothing while the switch is off, no sender is set, there is no unsubscribe secret or no cap left", async () => {
    vi.stubEnv("CIRCLE_PHASE2", undefined);
    const db = { rpc: mocks.rpc } as never;
    const s = sender();
    expect(await sendDrillReminders(db, s, origin, { env: secret })).toMatchObject({ skipped: "off", sent: 0 });
    vi.stubEnv("CIRCLE_PHASE2", "1");
    vi.stubEnv("NODE_ENV", "production");
    expect(await sendDrillReminders(db, s, origin, { env: secret })).toMatchObject({ skipped: "off", sent: 0 });
    vi.stubEnv("NODE_ENV", "test");
    expect(await sendDrillReminders(db, null, origin, { env: secret })).toMatchObject({ skipped: "sender", sent: 0 });
    expect(await sendDrillReminders(db, s, origin, { env: {} })).toMatchObject({ skipped: "unsubscribe", sent: 0 });
    expect(await sendDrillReminders(db, s, origin, { env: secret, limit: 0 })).toMatchObject({ skipped: "cap", sent: 0 });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(s.send).not.toHaveBeenCalled();
  });

  it("uses the latest lease for each attempt and one provider key per scheduled reminder", async () => {
    const drill = crypto.randomUUID(), before = crypto.randomUUID(), onDay = crypto.randomUUID();
    const s = sender();
    s.send.mockRejectedValueOnce(new Error("no reply"));
    for (const reminder_id of [before, before, onDay]) {
      const lease = crypto.randomUUID();
      mocks.rpc.mockImplementation(async (name: string) => name === "kw_circle2_due_reminders"
        ? { data: [{ drill, reminder_id, lease, member: adult.id, email: adult.email }] }
        : { data: name === "kw_circle2_reminder_claim" ? crypto.randomUUID() : null });
      await sendDrillReminders({ rpc: mocks.rpc } as never, s, origin, { env: secret });
      expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_claim", { p_drill: lease });
      expect(mocks.rpc).toHaveBeenLastCalledWith("kw_circle2_reminder_done", { p_drill: lease, p_sent: s.send.mock.calls.length > 1 });
    }
    expect(s.send.mock.calls.map(([message]) => (message as EmailMessage).idempotencyKey))
      .toEqual([`circle-drill-${before}`, `circle-drill-${before}`, `circle-drill-${onDay}`]);
  });

  it("send each claimed reminder once with a one-click unsubscribe, release failures and anything over the cap", async () => {
    const drills = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()];
    const ledger = new Map(drills.map(drill => [drill, crypto.randomUUID()]));
    mocks.rpc.mockImplementation(async (name: string, args?: { p_drill?: string }) => name === "kw_circle2_due_reminders"
      ? { data: drills.map(drill => ({ drill, lease: drill, reminder_id: drill, member: adult.id, email: "adult@example.test", due: "2026-12-19" })) }
      : name === "kw_circle2_reminder_claim" ? { data: ledger.get(args!.p_drill!), error: null } : { data: null, error: null });
    const s = sender();
    s.send.mockResolvedValueOnce({ id: "1", delivered: true }).mockRejectedValueOnce(new Error("down"));
    expect(await sendDrillReminders({ rpc: mocks.rpc } as never, s, origin, { env: secret, limit: 2 }))
      .toEqual({ due: 3, sent: 1, failed: 1, capped: 1 });
    expect(s.send).toHaveBeenCalledTimes(2);
    // Each send is claimed and finished in the notices' own ledger (notice_sends, notice_deliveries), as the notices are.
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_claim", { p_drill: drills[0] });
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_claim", { p_drill: drills[1] });
    expect(mocks.rpc).not.toHaveBeenCalledWith("kw_circle2_reminder_claim", { p_drill: drills[2] });
    expect(mocks.rpc).toHaveBeenCalledWith("kwn_finish", { send: ledger.get(drills[0]), outcome: "sent", provider: "1", at: expect.any(String) });
    expect(mocks.rpc).toHaveBeenCalledWith("kwn_delivery_event", { provider: "1", event: "delivered", at: expect.any(String) });
    // An error with no provider answer may hide a send: "unknown", exactly as definitelyNotSent rules for the notices.
    expect(mocks.rpc).toHaveBeenCalledWith("kwn_finish", { send: ledger.get(drills[1]), outcome: "unknown", provider: null, at: expect.any(String) });
    expect(mocks.rpc.mock.calls.filter(([name]) => name === "kwn_finish")).toHaveLength(2);
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drills[0], p_sent: true });
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drills[1], p_sent: false });
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drills[2], p_sent: false });
    const sent = s.send.mock.calls[0][0] as EmailMessage;
    const query = unsubscribeQuery(adult.id, "circle", secret)!;
    expect(sent.headers).toEqual({ "List-Unsubscribe": `<${origin}/api/notices/unsubscribe?${query}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
    expect(sent.text).toContain(`${origin}/emails/unsubscribe?${query}`);
    const params = new URLSearchParams(query);
    expect(readUnsubscribe({ u: params.get("u"), k: params.get("k"), t: params.get("t") }, secret)).toEqual({ userId: adult.id, kind: "circle" });
    expect(readUnsubscribe({ u: params.get("u"), k: "radar", t: params.get("t") }, secret)).toBeNull();
    const message = drillReminder("adult@example.test", drills[0], origin, "https://u.test/x");
    expect(message.idempotencyKey).toBe(`circle-drill-${drills[0]}`);
    const body = message.subject + message.text + message.html;
    for (const text of [...Object.values(drillKinds), ...Object.values(planActions), ...Object.values(checkNames), "Household", "Adult "]) {
      expect(body).not.toContain(text);
    }
    expect(body).toContain(`${origin}/circle`);
    expect(body).toMatch(/switch them off/);
    expect(body).toContain("https://u.test/x");
  });

  it("record a provider refusal as failed, and never send a reminder the ledger already holds as sent", async () => {
    const drills = [crypto.randomUUID(), crypto.randomUUID()];
    const send = crypto.randomUUID();
    mocks.rpc.mockImplementation(async (name: string, args?: { p_drill?: string }) => name === "kw_circle2_due_reminders"
      ? { data: drills.map(drill => ({ drill, lease: drill, reminder_id: drill, member: adult.id, email: "adult@example.test", due: "2026-12-19" })) }
      : name === "kw_circle2_reminder_claim" ? { data: args!.p_drill === drills[0] ? send : null, error: null } : { data: null, error: null });
    const s = sender();
    s.send.mockRejectedValueOnce(new provider.SendFailed("status_422", false));
    expect(await sendDrillReminders({ rpc: mocks.rpc } as never, s, origin, { env: secret, limit: 5 }))
      .toEqual({ due: 2, sent: 0, failed: 1 });
    expect(s.send).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("kwn_finish", { send, outcome: "failed", provider: null, at: expect.any(String) });
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drills[0], p_sent: false });
    // No ledger claim (already sent on an earlier run): not sent again, and the drill is marked sent.
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drills[1], p_sent: true });
  });

  it("keep a reminder open when the provider took it but the ledger could not record it", async () => {
    const drill = crypto.randomUUID(), send = crypto.randomUUID();
    mocks.rpc.mockImplementation(async (name: string) => name === "kw_circle2_due_reminders"
      ? { data: [{ drill, lease: drill, reminder_id: drill, member: adult.id, email: "adult@example.test", due: "2026-12-19" }] }
      : name === "kw_circle2_reminder_claim" ? { data: send, error: null }
      : name === "kwn_finish" ? { data: null, error: { message: "down" } } : { data: null, error: null });
    const s = sender();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendDrillReminders({ rpc: mocks.rpc } as never, s, origin, { env: secret, limit: 5 }))
      .toEqual({ due: 1, sent: 0, failed: 1 });
    expect(s.send).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drill, p_sent: false });
    expect(mocks.rpc).not.toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drill, p_sent: true });
    logged.mockRestore();
  });

  it("run from the daily notices run, on the send run only, and only while the switch is on", async () => {
    const job = "j".repeat(40);
    vi.stubEnv("NOTICES_JOB_SECRET", job);
    vi.stubEnv("NOTICES_TOKEN_SECRET", secret.NOTICES_TOKEN_SECRET);
    const s = sender();
    const spy = vi.spyOn(provider, "senderFromEnv").mockReturnValue(s);
    const drill = crypto.randomUUID();
    mocks.rpc.mockImplementation(async (name: string) => name === "kw_circle2_due_reminders"
      ? { data: [{ drill, lease: drill, reminder_id: drill, member: adult.id, email: "adult@example.test", due: "2026-12-19" }], error: null }
      : name === "kw_circle2_reminder_claim" ? { data: crypto.randomUUID(), error: null } : { data: [], error: null });
    const run = async (mode: string) => (await dailyRun(new Request(`${origin}/api/ops/notices`, { method: "POST",
      headers: { Authorization: `Bearer ${job}` }, body: JSON.stringify({ mode }) }))).json();
    try {
      expect((await run("dry-run")).circle).toBeUndefined();
      vi.stubEnv("CIRCLE_PHASE2", "0");
      expect((await run("send")).circle).toBeUndefined();
      expect(mocks.rpc).not.toHaveBeenCalledWith("kw_circle2_due_reminders");
      vi.stubEnv("CIRCLE_PHASE2", "1");
      expect((await run("send")).circle).toEqual({ due: 1, sent: 1, failed: 0 });
      expect(s.send).toHaveBeenCalledTimes(1);
      expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2_reminder_done", { p_drill: drill, p_sent: true });
    } finally { spy.mockRestore(); }
  });

  it("one-click unsubscribe switches only that adult's Circle reminders off", async () => {
    vi.stubEnv("NOTICES_TOKEN_SECRET", secret.NOTICES_TOKEN_SECRET);
    mocks.rpc.mockResolvedValue({ data: { status: "ok" }, error: null });
    const query = unsubscribeQuery(adult.id, "circle")!;
    const response = await unsubscribePost(new Request(`${origin}/api/notices/unsubscribe?${query}`, { method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", origin }, body: "List-Unsubscribe=One-Click" }));
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("kw_circle2", { p_actor: adult.id, p_action: "reminders", p_args: { on: false } });
    expect(mocks.rpc).not.toHaveBeenCalledWith("kwn_unsubscribe", expect.anything());
  });
});
