// A monthly membership with years of payments must still be cancelled and refunded in one go (Astra roll-43 Q06 J01-9).
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { unrefundedSince } from "../lib/billing/subscription-events";
import { stripeConfig } from "../lib/billing/fulfilment";

const month = (n: number) => Math.floor(Date.UTC(2024, n, 10, 12) / 1000);
const charge = (n: number) => ({ object: "charge", livemode: false, id: `ch_${n}`, payment_intent: `pi_${n}`, currency: "gbp", amount: 1100, amount_captured: 1100, amount_refunded: 0,
  refunded: false, status: "succeeded", paid: true, captured: true, created: month(n), balance_transaction: null });
const invoice = (n: number) => ({ object: "invoice", livemode: false, id: `in_${n}`, customer: "cus_1", amount_paid: 1100, billing_reason: n ? "subscription_cycle" : "subscription_create", created: month(n),
  parent: { type: "subscription_details", subscription_details: { subscription: "sub_1" } },
  payments: { object: "list", has_more: false, data: [{ status: "paid", payment: { type: "payment_intent", payment_intent: `pi_${n}` }, status_transitions: { paid_at: month(n) } }] } });
beforeEach(() => { vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", `whsec_${"a".repeat(32)}`); });
afterEach(() => { vi.unstubAllEnvs(); });

/** What Stripe is asked. A declined try has a charge of its own, which is never taken for the payment. */
const stripe = (count: number) => {
  const asked: string[] = [];
  const all = Array.from({ length: count }, (_, n) => n);
  const fetcher = vi.fn(async (input: string | URL | Request) => {
    const { pathname } = new URL(String(input)); asked.push(pathname);
    if (pathname === "/v1/invoices") return Response.json({ object: "list", has_more: false, data: all.map(invoice) });
    if (pathname === "/v1/charges") return Response.json({ object: "list", has_more: false, data: [{ ...charge(1), id: "ch_declined", status: "failed", paid: false, captured: false }, ...all.map(charge)] });
    const [, kind, n] = /^\/v1\/(charges|payment_intents)\/\w+_(\d+)$/.exec(pathname)!;
    return Response.json(kind === "charges" ? charge(Number(n)) : { object: "payment_intent", livemode: false, id: `pi_${n}`, latest_charge: `ch_${n}` });
  });
  return { asked, fetcher: fetcher as unknown as typeof fetch };
};
const db = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) } as unknown as SupabaseClient;

it.each([[3, 7], [30, 2]])("reads %i payments in %i requests, with the same answer", async (count, requests) => {
  const { asked, fetcher } = stripe(count);
  const config = stripeConfig()!;
  expect(await unrefundedSince("sub_1", new Date(month(count - 1) * 1000), config, db, fetcher)).toBe(true);
  expect(asked).toHaveLength(requests);
  expect(await unrefundedSince("sub_1", new Date((month(count - 1) + 60) * 1000), config, db, fetcher)).toBe(false);
});
