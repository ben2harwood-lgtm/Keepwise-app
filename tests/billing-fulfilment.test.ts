import { describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseBillingEvent, eventHash, verifyBillingSignature, persistBillingEvent, type BillingEvent } from "../lib/billing/fulfilment";
import type { SupabaseClient } from "@supabase/supabase-js";
const now = Date.parse("2026-11-06T17:00:00.000Z");
const event: BillingEvent = { version: 1, id: "evt_test", intentId: "12345678-1234-4234-8234-123456789abc", sessionId: "cs_test", paymentId: "pi_test", tier: "system", amountPence: 7900, currency: "GBP", kind: "paid", occurredAt: "2026-11-06T16:00:00.000Z", capturedAt: "2026-11-06T16:00:00.000Z" };
const secret = "fixture-only-secret-".repeat(3);
describe("native Stripe signature and private persistence projection (fixtures)", () => {
  it("verifies raw bytes and delivery timestamp; rejects forgery and stale signature", () => {
    const body = JSON.stringify(event); const t = now / 1000;
    const sig = `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
    expect(verifyBillingSignature(body, sig, secret, now)).toBe(true);
    expect(verifyBillingSignature(body + " ", sig, secret, now)).toBe(false);
    expect(verifyBillingSignature(body, sig, secret, now + 301000)).toBe(false);
    expect(verifyBillingSignature(body, sig, "wrong", now)).toBe(false);
  });
  it("accepts any matching native v1 signature, rejects duplicate timestamps and future delivery", () => {
    const body = JSON.stringify(event); const t = now / 1000;
    const digest = createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");
    expect(verifyBillingSignature(body, `t=${t},v1=${"a".repeat(64)},v0=old,v1=${digest}`, secret, now)).toBe(true);
    expect(verifyBillingSignature(body, `t=${t},v1=${digest},t=${t}`, secret, now)).toBe(false);
    expect(verifyBillingSignature(body, `t=${t},v1=${digest}`, secret, now - 301000)).toBe(false);
  });
  it.each([{ amountPence: 1 }, { currency: "USD" }, { tier: "concierge" }, { amountPence: 100001 },
    { userId: "victim" }, { email: "adult@example.test" }, { kind: "unknown" },
    { sessionId: "different" }, { occurredAt: "2026-02-31T00:00:00.000Z" }, { occurredAt: "2026-11-07T00:00:00.000Z" }])("rejects invalid authority or financial tuple %j", patch => {
    expect(() => parseBillingEvent({ ...event, ...patch }, now)).toThrow();
  });
  it("accepts abandoned checkout without a payment but rejects null paid authority", () => {
    expect(parseBillingEvent({ ...event, kind: "abandoned", paymentId: null }, now).paymentId).toBeNull();
    expect(() => parseBillingEvent({ ...event, paymentId: null }, now)).toThrow();
  });
  it("allows correctly priced renewal and delayed event time, with canonical retry digest", () => {
    expect(parseBillingEvent({ ...event, tier: "stay-current", amountPence: 7900 }, now).tier).toBe("stay-current");
    const reversed = Object.fromEntries(Object.entries(event).reverse());
    expect(eventHash(parseBillingEvent(reversed, now))).toBe(eventHash(parseBillingEvent(event, now)));
    expect(parseBillingEvent(event, now + 366 * 86400000).occurredAt).toBe(event.occurredAt);
  });
  it("forwards only validated minimal fields to transactional RPC and propagates rejection for retry", async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    await persistBillingEvent({ rpc } as unknown as SupabaseClient, parseBillingEvent(event, now));
    expect(rpc).toHaveBeenCalledWith("kw005_apply_event", { e: event, digest: eventHash(event) });
    rpc.mockResolvedValueOnce({ error: { message: "fixture reject" } } as never);
    await expect(persistBillingEvent({ rpc } as unknown as SupabaseClient, event)).rejects.toThrow("billing_unavailable");
  });
});
describe("migration design assertions ONLY: PostgreSQL semantics remain untested", () => {
  const sql = readFileSync("supabase/migrations/kw005_billing_events.sql", "utf8");
  it("serializes concurrent adult events, durably deduplicates and checks identity/session/payment", () => {
    expect(sql).toContain("for update"); expect(sql).toContain("prior.digest <> digest");
    expect(sql).toContain("auth_subject=i.auth_subject"); expect(sql).toContain("e->>'sessionId' = i.session_id");
    expect(sql).toContain("payment_conflict");
    expect(sql).toContain("replayed := true");
    expect(sql).toContain("reconciled_at=now()");
    expect(sql).toContain("prior.kind = 'refunded'"); expect(sql).toContain("id text primary key");
  });
  it("keeps refunds terminal, fails/abandons without granting and uses fixed periods on delayed events", () => {
    expect(sql).toContain("refunded = refunded or e->>'kind' = 'refunded'");
    expect(sql).toContain("i.paid_at is not null or i.refunded");
    expect(sql).toContain("paid_at is not null and not refunded");
    expect(sql).toContain("i.period_end at time zone 'UTC'");
    expect(sql).toContain("lifecycle_at < occurred");
    expect(sql).toContain("e->>'kind' in ('canceled','reactivated')");
    expect(sql).toContain("from public,anon,authenticated");
  });
});
