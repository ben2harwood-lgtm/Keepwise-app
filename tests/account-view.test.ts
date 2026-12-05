import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { AccessUser } from "../lib/access";
import type { AccountPurchase } from "../lib/billing/account";

vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/billing/account", async (original) => ({
  ...(await original<typeof import("../lib/billing/account")>()), accountPurchases: vi.fn(),
}));
vi.mock("../lib/billing/local", () => ({ localBillingUrl: vi.fn(), localBillingRequest: vi.fn() }));

import { getAdultSession } from "../lib/auth/session";
import { accountPurchases } from "../lib/billing/account";
import { localBillingRequest, localBillingUrl } from "../lib/billing/local";
import AccountPage from "../app/account/page";
import ReceiptPage from "../app/account/receipt/page";

const now = Date.parse("2027-06-01T12:00:00Z");
const member: AccessUser = { id: "adult", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
const purchase: AccountPurchase = {
  id: "intent", tier: "system", amount_pence: 7900, currency: "GBP", paid_at: "2027-05-01T12:00:00Z",
  period_end: "2028-05-01T12:00:00Z", refunded: false, session_id: null,
};

function signIn(user: AccessUser) {
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user, expiresAt: now / 1000 + 600 });
}

beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ["Date"] });
  signIn(member);
  vi.mocked(accountPurchases).mockResolvedValue([purchase]);
  vi.mocked(localBillingUrl).mockReturnValue(null);
  vi.mocked(localBillingRequest).mockResolvedValue("none");
});
afterEach(() => { vi.resetAllMocks(); vi.useRealTimers(); });

async function account() {
  return renderToStaticMarkup(await AccountPage({}));
}

it.each([
  ["2027-06-11T12:00:00Z", "Your library access runs until 11 June 2027."],
  ["2027-05-31T12:00:00Z", "Your library access ended on 31 May 2027."],
  [null, "Your library access has no set end date."],
  [new Date(0).toISOString(), "We could not confirm the end date for your library access."],
])("shows the verified membership access status for %s", async (accessEndsAt, message) => {
  signIn({ ...member, accessEndsAt });
  const html = await account();
  expect(html).toContain(message);
  expect(html).toContain("Your membership does not renew automatically.");
  expect(html).not.toContain('action="/api/billing/checkout"');
});

it("does not describe a live self-service refund window or access period on a refunded account", async () => {
  signIn({ ...member, hasPaidPurchase: false, accessEndsAt: null });
  vi.mocked(accountPurchases).mockResolvedValueOnce([{ ...purchase, refunded: true }]);
  const refunded = await account();
  expect(refunded).toContain("Refund confirmed. This purchase no longer grants membership access.");
  expect(refunded).not.toContain("Your library access");
  const hosted = await account();
  expect(hosted).not.toContain("self-service refund window has ended");
  vi.mocked(localBillingUrl).mockReturnValue("http://127.0.0.1:54321");
  expect(await account()).toContain("self-service refund window has ended");
});

it("labels a renewal receipt with its original purchase type and amount", async () => {
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, tier: "stay-current", amount_pence: 4900 }]);
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain("Membership renewal · £49");
  expect(receipt).not.toContain("Household membership ·");
});
