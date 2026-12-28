/**
 * The files that open buying, applied to a database that already holds sends and confirmations (Astra roll-43 Q06 J01-3,
 * J01-7 and J01-17, Q03 J01-11). Made-up people only; nothing is emailed.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { runNotices } from "../lib/notices/job";
import type { EmailMessage } from "../lib/notices/provider";
import { startStack } from "../scripts/local-stack/stack.mjs";

const FIRST = "supabase/migrations/kws_buying_fixes.sql";
const later = vi.hoisted(() => ({ files: [] as string[] }));
vi.mock(import("../scripts/local-stack/config.mjs"), async (original) => {
  const config = await original();
  const index = config.SQL_FILES.indexOf("supabase/migrations/kws_buying_fixes.sql");
  later.files = config.SQL_FILES.slice(index);
  return { ...config, SQL_FILES: config.SQL_FILES.slice(0, index) };
});
let stack: Awaited<ReturnType<typeof startStack>>;
const rows = async <T = Record<string, unknown>>(sql: string, values: unknown[] = []) => (await stack.sql(sql, values)).rows as T[];
// Noon, so a run just before midnight never holds a dated notice back.
const now = new Date(); now.setUTCHours(12, 0, 0, 0); const ago = (hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();

beforeAll(async () => {
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "notices-chain"), pgPort, apiPort: 0, appUrl: "http://localhost:3997", reset: true });
});
afterAll(async () => { await stack?.stop(); });

it("upgrades a database with uncertain sends and confirmations, and carries on from them", async () => {
  expect(later.files[0]).toBe(FIRST);
  const adult = async () => { const s = randomUUID();
    return (await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`c-${s}@example.test`, s]))[0].id; };
  const bought = async (user: string, n: string) => {
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence, period_start, period_end, session_id)
      select $1, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(),
      ((now() at time zone 'Europe/London') + interval '365 days') at time zone 'Europe/London', $2 from users where id = $1 returning id`, [user, `cs_test_${n}`]);
    const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status, access_starts, current_period_end, status_at)
      values ($1, $2, $3, 'family-year', 'active', $4, $5, $4) returning id`, [user, intent.id, `sub_${n}`, ago(30), ago(-364 * 24)]);
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', false, $4, $5)`, [`in_${n}`, sub.id, `pi_${n}`, ago(30), ago(-364 * 24)]);
    return sub.id;
  };
  const take = async (user: string, kind: string, key: string, when: string) =>
    (await rows<{ id: string }>("select * from kwn_claim($1, $2, $3, $4, 15, 23)", [user, kind, key, when]))[0].id;
  const finish = (id: string, outcome: string, provider: string | null, when: string) =>
    rows("select kwn_finish($1, $2, $3, $4, (select claimed_at from notice_sends where id = $1))", [id, outcome, provider, when]);

  const [uncertain, arrived, refunded, gift] = await Promise.all([adult(), adult(), adult(), adult()]);
  await bought(uncertain, "one"); await bought(arrived, "two"); await bought(refunded, "three");
  // Its answer was lost an hour ago: it may have arrived.
  const lost = await take(uncertain, "purchase_confirmation", "in_one", ago(1));
  await finish(lost, "unknown", null, ago(1));
  const kept = await take(arrived, "purchase_confirmation", "in_two", ago(29));
  await finish(kept, "sent", "em_two", ago(29)); await rows("select kwn_delivery_event('em_two', 'delivered', $1)", [ago(28)]);
  // A cancellation record the provider accepted two days ago, never delivered, and a cancelled gift's.
  await rows(`insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, amount_pence, channel, notified_at, recorded_at)
    values ('ack_three', $1, 'end-now', $3, false, null, 'email', $3, $3), ('gift:' || $4, $2, 'refund', $3, false, 9900, 'account', $3, $3)`,
    [refunded, gift, ago(48), (await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id)
      select $1, auth_subject, 'gift', 'price_gift', 9900, now(), now() + interval '365 days', 'cs_test_gift' from users where id = $1 returning id`, [gift]))[0].id]);
  const ack = await take(refunded, "acknowledgement", "ack_three", ago(48)); await finish(ack, "sent", "em_ack", ago(47));

  for (const file of [...later.files, "supabase/migrations/kwn_yearly_recheck.sql"]) await stack.sql(readFileSync(file, "utf8"));

  // One version of each, whichever file came last.
  expect(await rows(`select proname, count(*)::int as n from pg_proc where proname in ('kwn_due_acks','kwn_finish','kwn_reword','kwn_still_wanted')
    group by 1 order by 1`)).toEqual(["kwn_due_acks", "kwn_finish", "kwn_reword", "kwn_still_wanted"].map((proname) => ({ proname, n: 1 })));
  // Both acknowledgements, as the job asks for them. The one never delivered is due again.
  const due = async (mode: string) => (await rows<{ key: string }>("select * from kwn_due_acks(at => $1, only_key => null, mode => $2)", [now.toISOString(), mode])).map((r) => r.key.slice(0, 5));
  expect((await due("test")).sort()).toEqual(["ack_t", "gift:"]);
  expect(await due("live")).toEqual(["ack_t"]);
  // What had already arrived stays given.
  expect(await rows("select cancel_info_at is not null as given from billing_payments where invoice_id = 'in_two'")).toEqual([{ given: true }]);

  // Through the job: nobody knows what the lost email said, so its retry is a new request with a place of its own.
  const { createClient } = await import("@supabase/supabase-js"); const { KEYS } = await import("../scripts/local-stack/config.mjs");
  const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
  const places = () => rows<{ request: string }>("select request from notice_places where request like $1 order by request", [`${lost}:%`]);
  const before = await places();
  const posted: EmailMessage[] = [];
  vi.useFakeTimers({ now, toFake: ["Date"] });
  const report = await runNotices(db, { name: "outbox", identity: "x", send: async (m) => { posted.push(m); return { id: `em_new_${posted.length}` }; } },
    { origin: "https://keepwise.test", now, dryRun: false, only: "confirmations" }).finally(() => vi.useRealTimers());
  expect(report.sent.purchase_confirmation).toBe(2); // in_three's first, and in_one's again.
  const again = posted.find((m) => m.idempotencyKey.startsWith(lost))!;
  expect(before.map((p) => p.request)).not.toContain(again.idempotencyKey);
  expect((await places()).map((p) => p.request)).toEqual(expect.arrayContaining([...before.map((p) => p.request), again.idempotencyKey]));
});
