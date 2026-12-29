/**
 * KW-RECHECK: the optional yearly re-check email. Same sender, ledger, daily cap and one-click unsubscribe as the
 * quarterly check-in; default off; nothing asked for or sent while the flag is off; never household content.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runNotices } from "../../lib/notices/job";
import type { EmailMessage, EmailSender } from "../../lib/notices/provider";
import { readUnsubscribe, unsubscribeQuery } from "../../lib/notices/tokens";
import { yearlyRecheckReminder } from "../../lib/notices/templates";
import { readRecheckEmail, saveRecheckEmail } from "../../lib/recheck/email";

const SECRET = "s".repeat(40);
const USER = "0b7e3c1a-9a4f-4c4e-8f6a-2d3e4f5a6b7c";
const ON = { NODE_ENV: "test", KEEPWISE_YEARLY_RECHECK: "1", NOTICES_TOKEN_SECRET: SECRET };
const NOW = new Date("2028-01-20T08:00:00Z");

function fakeDb(recheck: { user_id: string; email: string; key: string }[], used = 0) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  let ids = 0;
  const db = {
    from: () => ({ select: () => ({ eq: () => ({ not: () => ({ count: used, error: null }) }) }) }),
    rpc: async (name: string, args: Record<string, unknown>) => {
      calls.push({ name, args });
      if (name === "kwn_not_ready") return { data: [], error: null };
      if (name === "kwn_due_recheck") return { data: recheck, error: null };
      if (name === "kwn_claim") return { data: [{ id: `claim-${++ids}`, claim: "try-1", basis_at: args.at, words: args.new_words }], error: null };
      if (name === "kwn_finish") return { data: true, error: null };
      if (["kwn_due_confirmations", "kwn_due_gift_confirmations", "kwn_due_acks", "kwn_due_renewals", "kwn_due_cooling_off", "kwn_due_optin", "kwn_renewal_support"].includes(name)) {
        return { data: [], error: null };
      }
      return { data: null, error: { message: "unknown" } };
    },
  };
  return { db: db as never, calls };
}
const row = { user_id: USER, email: "parent@example.test", key: `${USER}:20270120:y1` };
const outbox = () => {
  const sent: EmailMessage[] = [];
  const sender: EmailSender = { name: "outbox", async send(message) { sent.push(message); return { id: `id${sent.length}` }; } };
  return { sent, sender };
};

describe("yearly re-check email", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2028-01-20T12:00:00Z")); });
  afterEach(() => { vi.useRealTimers(); });

  it("nothing is asked for or sent while the flag is off, even in a test process with a sender", async () => {
    for (const env of [{ NOTICES_TOKEN_SECRET: SECRET }, { ...ON, KEEPWISE_YEARLY_RECHECK: "0" }, { ...ON, NODE_ENV: "production" }]) {
      const { db, calls } = fakeDb([row]);
      const { sent, sender } = outbox();
      const report = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env });
      expect(calls.some((c) => c.name === "kwn_due_recheck")).toBe(false);
      expect(sent).toHaveLength(0);
      expect(report.due.recheck).toBe(0);
    }
  });

  it("with the flag on, sends one to each adult the database says is due, through the same ledger", async () => {
    const { db, calls } = fakeDb([row]);
    const { sent, sender } = outbox();
    const report = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: ON });
    expect(calls.find((c) => c.name === "kwn_due_recheck")?.args).toEqual({ at: NOW.toISOString(), window_days: 30 });
    expect(calls.filter((c) => c.name === "kwn_claim").map((c) => c.args)).toEqual([expect.objectContaining({ adult: USER, what: "recheck", send_key: row.key })]);
    expect(calls.some((c) => c.name === "kwn_finish" && c.args.outcome === "sent")).toBe(true);
    expect(report.sent.recheck).toBe(1);
    expect(sent).toHaveLength(1);
    // RFC 8058 one-click unsubscribe, signed for this adult and this email only.
    expect(sent[0].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const link = /<https:\/\/keepwise\.uk\/api\/notices\/unsubscribe\?([^>]+)>/.exec(sent[0].headers?.["List-Unsubscribe"] ?? "")?.[1];
    expect(readUnsubscribe(Object.fromEntries(new URLSearchParams(link)), { NOTICES_TOKEN_SECRET: SECRET })).toEqual({ userId: USER, kind: "recheck" });
    expect(sent[0].text).toContain(`https://keepwise.uk/emails/unsubscribe?${unsubscribeQuery(USER, "recheck", { NOTICES_TOKEN_SECRET: SECRET })}`);
  });

  it("goes after every other email and counts against the shared daily cap, half of which optional emails leave alone", async () => {
    const { db } = fakeDb([row, { ...row, key: `${USER}:x` }]);
    const { sent, sender } = outbox();
    const report = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: ON, cap: 2 });
    expect(sent).toHaveLength(1);
    expect(report.backlog.recheck).toBe(1);
    expect(report.skipped.capped).toBe(1);
  });

  it("is not sent without an unsubscribe link (no token secret)", async () => {
    const { db, calls } = fakeDb([row]);
    const { sent, sender } = outbox();
    const report = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: { ...ON, NOTICES_TOKEN_SECRET: "" } });
    expect(sent).toHaveLength(0);
    expect(report.skipped.noUnsubscribeLink).toBe(1);
    expect(calls.some((c) => c.name === "kwn_claim")).toBe(false);
  });

  it("says nothing about the household, and stops with one click", () => {
    const mail = yearlyRecheckReminder({ origin: "https://keepwise.uk", unsubscribe: "https://keepwise.uk/emails/unsubscribe?u=x" });
    expect(mail.subject).toBe("Time for your KeepWise yearly re-check");
    expect(mail.text).toContain("this email doesn't know what's in it");
    expect(mail.html).toContain("this email doesn&#39;t know what&#39;s in it");
    for (const body of [mail.text, mail.html]) {
      expect(body).toContain("Stop these emails");
      expect(body).not.toMatch(/child|age band|11-12|iphone|£|Plus/i);
      expect(body).toContain("https://keepwise.uk/library/household#yearly-recheck");
    }
  });

  it("the one-click page names it", () => {
    const page = readFileSync("app/emails/unsubscribe/page.tsx", "utf8");
    expect(page).toContain('recheck: "yearly re-check reminders"');
    expect(page).toContain('recheck: "Done. You won’t get yearly re-check reminders any more."');
  });
});

describe("yearly re-check email choice", () => {
  it("is off unless the adult turned it on; saving calls the one database function", async () => {
    const calls: unknown[] = [];
    const db = {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
      rpc: async (name: string, args: unknown) => { calls.push([name, args]); return { data: null, error: null }; },
    } as never;
    expect(await readRecheckEmail(db, USER)).toBe(false);
    await saveRecheckEmail(db, USER, true, NOW);
    await saveRecheckEmail(db, USER, false, NOW);
    expect(calls).toEqual([
      ["kwn_set_recheck", { adult: USER, wanted: true, at: NOW.toISOString() }],
      ["kwn_set_recheck", { adult: USER, wanted: false, at: NOW.toISOString() }],
    ]);
  });
  it("reads on only when an opt-in time is stored, and reports a failed read", async () => {
    const reading = (result: { data: unknown; error: unknown }) => ({
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => result }) }) }),
    }) as never;
    expect(await readRecheckEmail(reading({ data: { recheck_since: "2027-01-20T10:00:00Z" }, error: null }), USER)).toBe(true);
    expect(await readRecheckEmail(reading({ data: { recheck_since: null }, error: null }), USER)).toBe(false);
    await expect(readRecheckEmail(reading({ data: null, error: { message: "x" } }), USER)).rejects.toThrow("recheck_choice");
  });
});
