import { readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startStack } from "../scripts/local-stack/stack.mjs";

// Build the real schema up to the migration under test so we can insert old checkouts.
const migration = vi.hoisted(() => "supabase/migrations/kws_family_plans.sql");
vi.mock(import("../scripts/local-stack/config.mjs"), async (original) => {
  const config = await original();
  const index = config.SQL_FILES.indexOf(migration);
  if (index < 0) throw new Error(`Missing migration: ${migration}`);
  return { ...config, SQL_FILES: config.SQL_FILES.slice(0, index) };
});
const sql = readFileSync(migration, "utf8");
let stack: Awaited<ReturnType<typeof startStack>>;
beforeEach(async () => {
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "family-plans"), pgPort,
    apiPort: 0, appUrl: "http://localhost:3998", reset: true });
});
afterEach(async () => { await stack?.stop(); });

async function checkoutIntent(amount: number) {
  const result = await stack.sql(`with adult as (
      insert into users(email, auth_subject) values ('old@example.test', gen_random_uuid()) returning *
    )
    insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id)
    select id, auth_subject, 'system', 'price_old', $1, '2025-01-01', '2026-01-01', 'cs_test_old' from adult returning id`, [amount]);
  return result.rows[0].id;
}

async function checkout(plan: "founding" | "standard-month" | "standard-year") {
  const intent = await checkoutIntent({ founding: 7900, "standard-month": 999, "standard-year": 9900 }[plan]);
  await stack.sql("select kws_bind_subscription($1, 'sub_old', $2, '2025-01-01', $3, now())",
    [intent, plan, plan === "standard-month" ? "2025-02-01" : "2026-01-01"]);
}

it("refuses a bound founding checkout still awaiting its first invoice.paid", async () => {
  await checkout("founding");
  await expect(stack.sql(sql)).rejects.toThrow("Cannot migrate founding subscriptions");
});

it.each(["unpaid", "paid"])("refuses %s founding intents without a subscription", async (state) => {
  await checkoutIntent(7900);
  if (state === "paid") await stack.sql("update billing_intents set paid_at = period_start, payment_id = 'pi_old'");
  await expect(stack.sql(sql)).rejects.toThrow("Cannot migrate possible founding checkout intents");
});

it("refuses a paid monthly checkout with the old year-long intent period", async () => {
  await checkout("standard-month");
  await stack.sql(`select kws_apply_event('{"version":"1","id":"evt_old","kind":"invoice_paid","subscription":"sub_old",
    "invoice":"in_old","paymentId":"pi_old","amountPence":999,"currency":"GBP","renewal":false,
    "paidAt":"2025-01-01","occurredAt":"2025-01-01","periodEnd":"2025-02-01"}', repeat('a',64))`);
  await expect(stack.sql(sql)).rejects.toThrow("billing_subscriptions=1, billing_intents=1");
});

it("counts a paid yearly subscription once even if only renewal invoices remain", async () => {
  await checkout("standard-year");
  await stack.sql(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
    select 'in_' || n, id, 'pi_' || n, 9900, 'GBP', true, make_date(n,1,1), make_date(n+1,1,1)
    from billing_subscriptions cross join generate_series(2026,2027) n`);
  await expect(stack.sql(sql)).rejects.toThrow("billing_subscriptions=1, billing_intents=0");
});

it("refuses a paid standard intent even without an invoice row", async () => {
  await checkout("standard-month");
  await stack.sql("update billing_intents set paid_at = period_start, payment_id = 'pi_old'");
  await expect(stack.sql(sql)).rejects.toThrow("billing_subscriptions=0, billing_intents=1");
});

it("applies to an empty database", async () => {
  await stack.sql(sql);
  await stack.sql("select plan, entitlement_tier from billing_intents");
});

it("allows an unpaid standard checkout and a paid one-off at the old price", async () => {
  await checkout("standard-month");
  await stack.sql(`with adult as (
      insert into users(email, auth_subject) values ('once@example.test', gen_random_uuid()) returning *
    )
    insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, paid_at)
    select id, auth_subject, 'system', 'price_once', 9900, '2025-01-01', '2026-01-01', '2025-01-01' from adult`);
  await stack.sql(sql);
  const result = await stack.sql("select plan from billing_intents order by paid_at nulls last");
  expect(result.rows).toEqual([{ plan: null }, { plan: "family-month" }]);
});
