/** A sign-in that resumes an unfinished deletion gives out a receipt only once the job has really taken it (Astra roll-44 Q02 J01-2). */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
const SUBJECT = "00000000-0000-4000-8000-000000000001", EMAIL = "parent@example.test", APP = "https://example.test";
vi.mock("../lib/auth/session", () => ({ verifyProviderIdentity: async () => ({ id: SUBJECT, email: EMAIL }), identityStore: () => ({}), ensureAdultIdentity: async () => { throw new Error("erasure_pending"); } }));
import { completeSignIn } from "../lib/auth/complete";
import { ERASURE_COOKIE, erasureReceipt, receiptHash } from "../lib/account-erasure";
beforeEach(() => { vi.stubEnv("ERASURE_RECEIPT_SECRET", "x".repeat(32)); vi.stubEnv("APP_URL", APP); });
afterEach(() => vi.unstubAllEnvs());
const token = () => ["e30", Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url"), "x"].join(".");
const signIn = (saved: (hash: string) => { subject: string; receipt_hash: string }[]) => completeSignIn(new NextRequest(`${APP}/auth/code`, { method: "POST" }), {} as SupabaseClient,
  { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { subject: SUBJECT }, error: null }) }) }),
    update: (row: { receipt_hash: string }) => ({ eq: () => ({ select: async () => ({ data: saved(row.receipt_hash), error: null }) }) }) }) } as unknown as SupabaseClient,
  token(), EMAIL, new URL(`${APP}/library`));

it("gives the receipt when the job took it", async () => {
  const response = await signIn(receipt_hash => [{ subject: SUBJECT, receipt_hash }]);
  if (typeof response === "string") throw new Error(response);
  expect(response.headers.get("location")).toContain("/account/delete?state=retry");
  expect(receiptHash(response.cookies.get(ERASURE_COOKIE)!.value)).toBe(receiptHash(erasureReceipt(SUBJECT)));
});
it.each([["no job was changed", () => []], ["another receipt was kept", () => [{ subject: SUBJECT, receipt_hash: "0".repeat(64) }]], ["another person's job answered", (receipt_hash: string) => [{ subject: "someone-else", receipt_hash }]]])(
  "gives nothing when %s", async (_, saved) => { await expect(signIn(saved as never)).rejects.toThrow("erasure_pending"); });
