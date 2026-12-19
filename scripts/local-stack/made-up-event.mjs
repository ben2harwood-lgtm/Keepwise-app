/**
 * Builds a made-up billing event for the local test stack. No provider is involved. The ids are
 * derived from the intent, so sending the same event again is an exact repeat, as a provider retry is.
 * Shared by the command line (billing-event.mjs) and the database tests.
 */
import "./config.mjs";
import { createHash } from "node:crypto";
import { expectedPence } from "../../lib/pricing.ts";

export const MADE_UP_PRICE_ID = "price_localstack";
const KEYS = ["version", "id", "intentId", "sessionId", "paymentId", "tier", "amountPence", "currency", "kind", "occurredAt", "capturedAt"];
const tag = (intentId) => intentId.replace(/-/g, "");

export function madeUpSessionId(intentId) { return `cs_test_local_${tag(intentId)}`; }

/** @param {"paid" | "refunded" | "failed"} kind @param {{ id: string, tier: string, amount_pence: number, currency: string, created_at: string }} intent a billing_intents row */
export function madeUpEvent(kind, intent) {
  const at = new Date(intent.created_at).toISOString();
  return {
    version: 1, id: `evt_local_${kind}_${tag(intent.id)}`, intentId: intent.id, sessionId: madeUpSessionId(intent.id),
    paymentId: `pi_local_${tag(intent.id)}`, tier: intent.tier, amountPence: intent.amount_pence, currency: intent.currency,
    kind, occurredAt: at, capturedAt: at,
  };
}

/** Same digest as eventHash() in lib/billing/fulfilment.ts (the database tests hold the two together). */
export function eventDigest(event) {
  return createHash("sha256").update(JSON.stringify(Object.fromEntries(KEYS.map((key) => [key, event[key]])))).digest("hex");
}

export function membershipPence() {
  return expectedPence("family-year");
}
