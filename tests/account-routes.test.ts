import { afterEach, expect, it, vi } from "vitest";
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/billing/account", () => ({ accountPurchases: vi.fn(), refundEligible: vi.fn(() => true) }));
vi.mock("../lib/billing/local", () => ({ localBillingUrl: () => "http://127.0.0.1:54321", localBillingRequest: vi.fn(async () => "pending") }));
import { getAdultSession } from "../lib/auth/session";
import { accountPurchases, refundEligible } from "../lib/billing/account";
import { localBillingRequest } from "../lib/billing/local";
import { POST } from "../app/api/account/refund/route";
import { GET } from "../app/api/account/export/route";
const authenticated = { status: "authenticated", user: { id: "adult", email: "adult@example.test" } } as Awaited<ReturnType<typeof getAdultSession>>;
const request = (body = "purchase=owned&action=request", origin = "http://localhost:3000") => new Request("http://localhost:3000/api/account/refund", {
  method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body,
});
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });
it("denies cross-origin and unauthenticated refund and export calls before purchase lookup", async () => {
  vi.stubEnv("APP_URL", "http://localhost:3000");
  expect((await POST(request(undefined, "https://other.test"))).status).toBe(403);
  vi.mocked(getAdultSession).mockResolvedValue({ status: "absent", user: null });
  expect((await POST(request())).status).toBe(401); expect((await GET()).status).toBe(401);
  expect(accountPurchases).not.toHaveBeenCalled(); expect(localBillingRequest).not.toHaveBeenCalled();
});
it("a browser purchase ID never selects someone else's purchase", async () => {
  vi.stubEnv("APP_URL", "http://localhost:3000"); vi.mocked(getAdultSession).mockResolvedValue(authenticated);
  vi.mocked(accountPurchases).mockResolvedValue([]);
  expect((await POST(request("purchase=someone-else&action=request"))).status).toBe(404);
  expect(localBillingRequest).not.toHaveBeenCalled();
});
it("rejects extra and repeated fields, reports an expired window, and confirms only explicit confirmation", async () => {
  vi.stubEnv("APP_URL", "http://localhost:3000"); vi.mocked(getAdultSession).mockResolvedValue(authenticated);
  for (const body of ["purchase=owned&action=request&user=other", "purchase=owned&purchase=other&action=request", "purchase=owned&action=unknown"]) expect((await POST(request(body))).status).toBe(400);
  vi.mocked(accountPurchases).mockResolvedValue([{ id: "owned", refunded: false } as never]);
  vi.mocked(localBillingRequest).mockResolvedValue("none"); vi.mocked(refundEligible).mockReturnValue(false);
  expect((await POST(request())).status).toBe(409);
  vi.mocked(localBillingRequest).mockResolvedValue("pending");
  expect((await POST(request("purchase=owned&action=confirm"))).status).toBe(303);
  expect(localBillingRequest).toHaveBeenLastCalledWith("refund-confirm", "adult", "owned");
});
