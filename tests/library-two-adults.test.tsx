/** Two made-up adults take turns in one browser. The locked library asks the server again, and each sees only their own purchase. */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const now = vi.hoisted(() => ({ session: null as unknown, reads: [] as string[] }));
vi.mock("../lib/billing/offers", () => ({ offersAllowed: async () => true }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => now.session }));
vi.mock("../components/RefreshWhileConfirming", () => ({ RefreshWhileConfirming: () => null }));
const rows: Record<string, Record<string, unknown>[]> = {
  billing_intents: [
    { id: "intent-a", user_id: "adult-a", tier: "system", session_id: "cs_test_a", refunded: false, retired_at: null, paid_at: null },
    { id: "intent-b", user_id: "adult-b", tier: "system", session_id: "cs_test_b", refunded: false, retired_at: null, paid_at: null },
  ],
};
/** Answers with the rows that match every filter, and notes whose rows were asked for. */
function table(name: string) {
  const filters: [string, unknown][] = [];
  const query: Record<string, unknown> = new Proxy({}, { get: (_, key) => {
    if (key === "then") return (done: (value: unknown) => void) => {
      now.reads.push(`${name}:${filters.find(([column]) => column === "user_id")?.[1] ?? "UNSCOPED"}`);
      done({ data: (rows[name] ?? []).filter(row => filters.every(([column, value]) => row[column] === value)), error: null });
    };
    return (...args: unknown[]) => { if (key === "eq") filters.push([String(args[0]), args[1]]); return query; };
  } });
  return query;
}
vi.mock("../lib/db", () => ({ getDb: () => ({ from: table, rpc: async (name: string, args: { adult?: string }) => {
  now.reads.push(`${name}:${args.adult}`); return { data: [], error: null };
} }) }));
const signed = vi.hoisted(() => ({ yes: true }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => signed.yes }));
import { LibraryLocked } from "../components/LibraryLocked";

const signIn = (id: string | null) => { now.session = id ? { status: "authenticated", user: { id, email: `${id}@example.test`, hasPaidPurchase: false, isCurrent: false, isAdmin: false } } : { status: "absent", user: null }; };
let asked: string[]; let slow: Promise<void> | null;
beforeEach(() => {
  asked = []; slow = null; now.reads = [];
  vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture"); vi.stubEnv("APP_URL", "https://keepwise.test");
  // Adult A has paid. Adult B opened a checkout and left it.
  vi.stubGlobal("fetch", vi.fn(async (input: string | URL | Request) => {
    const who = String(input).endsWith("cs_test_a") ? "a" : "b"; asked.push(who); await slow;
    return Response.json({ object: "checkout.session", id: `cs_test_${who}`, livemode: false, client_reference_id: `intent-${who}`,
      status: who === "a" ? "complete" : "open", payment_status: who === "a" ? "paid" : "unpaid", payment_intent: null });
  }));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const show = async () => renderToStaticMarkup(await LibraryLocked({ returned: true }));
const A = "We are confirming your payment.</h1>", B = "We haven’t confirmed a payment for this account.</h1>";

it("shows each adult only their own purchase, and a signed-out visitor nothing", async () => {
  signIn("adult-a"); expect(await show()).toContain(A);
  signIn("adult-b"); const b = await show();
  expect(b).toContain(B); expect(b).not.toContain("adult-a"); expect(b).not.toContain(A);
  signIn("adult-a"); expect(await show()).toContain(A);
  expect(asked).toEqual(["a", "b", "a"]);
  now.reads = [];
  signIn(null); const out = await show();
  expect(out).not.toContain(A); expect(out).not.toContain(B); expect(out).toContain('href="/sign-in?next=/library"');
  expect(asked).toHaveLength(3); expect(now.reads).toEqual([]);
});
it("keeps a slow answer with the adult who asked, even when the browser has changed hands", async () => {
  let finish = () => {}; slow = new Promise(done => { finish = done; });
  signIn("adult-a"); const first = show(); await vi.waitFor(() => expect(asked).toEqual(["a"]));
  signIn("adult-b"); const second = show(); await vi.waitFor(() => expect(asked).toEqual(["a", "b"]));
  finish();
  expect(await first).toContain(A); expect(await second).toContain(B);
});
it("asks Stripe once a time here, and every database read names the signed-in adult", async () => {
  signIn("adult-b"); await show();
  expect(asked).toEqual(["b"]);
  expect(now.reads.length).toBeGreaterThan(0);
  expect(now.reads.length).toBeLessThanOrEqual(4);
  for (const read of now.reads) expect(read).toMatch(/:adult-b$/);
});
