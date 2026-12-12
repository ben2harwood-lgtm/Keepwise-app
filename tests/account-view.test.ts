import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { AccessUser } from "../lib/access";
import type { AccountPurchase } from "../lib/billing/account";

vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/billing/account", async (original) => ({
  ...(await original<typeof import("../lib/billing/account")>()), accountPurchases: vi.fn(),
}));
vi.mock("../lib/billing/local", () => ({ localBillingUrl: vi.fn(), localBillingRequest: vi.fn() }));
vi.mock("../lib/billing/membership-account", async (original) => ({
  ...(await original<typeof import("../lib/billing/membership-account")>()), memberSubscription: vi.fn(async () => null),
}));

import { getAdultSession } from "../lib/auth/session";
import { accountPurchases } from "../lib/billing/account";
import { localBillingRequest, localBillingUrl } from "../lib/billing/local";
import { memberSubscription, type MemberSubscription } from "../lib/billing/membership-account";
import { DEFAULT_WINDOWS } from "../lib/notices/job";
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
  expect(html).not.toMatch(/does not renew/i);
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

it("an auto-renewing receipt shows the verified first period's end, not the checkout's one-calendar-year estimate (Astra, PR 78)", async () => {
  // Paid 1 March 2027: 365 days on is 29 February 2028, a day before the checkout's estimate of 1 March 2028.
  vi.mocked(accountPurchases).mockResolvedValue([{ ...purchase, paid_at: "2027-03-01T10:00:00Z", period_end: "2028-03-01T10:00:00Z" }]);
  vi.mocked(memberSubscription).mockResolvedValueOnce({ id: "s", intentId: purchase.id, providerSubscription: "sub_x", plan: "founding",
    status: "active", cancelAtPeriodEnd: false, accessStarts: "2027-03-01T10:00:00Z", currentPeriodEnd: "2028-02-29T10:00:00Z", endedAt: null,
    payments: [{ invoice: "in_1", paymentId: "pi_1", amountPence: 7900, renewal: false, paidAt: "2027-03-01T10:00:00Z",
      periodEnd: "2028-02-29T10:00:00Z", refunded: false, cancelInfoAt: "2027-03-01T10:01:00Z" }] });
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: purchase.id }) }));
  expect(receipt).toContain("Paid until: 29 February 2028, when it renews unless you cancel before then");
  expect(receipt).not.toContain("1 March 2028");
});

describe("KW-S2 auto-renewing membership on the account page", () => {
  const sub = (over: Partial<MemberSubscription> = {}): MemberSubscription => ({
    id: "s", intentId: "intent", providerSubscription: "sub_x", plan: "founding", status: "active", cancelAtPeriodEnd: false,
    accessStarts: "2027-01-18T00:00:00Z", currentPeriodEnd: "2028-01-18T00:00:00Z", endedAt: null,
    payments: [{ invoice: "in_1", paymentId: "pi_1", amountPence: 7900, renewal: false, paidAt: "2027-05-25T12:00:00Z",
      periodEnd: "2028-01-18T00:00:00Z", refunded: false, cancelInfoAt: "2027-05-25T12:01:00Z" }], ...over });
  it.each([
    ["2026-12-18", "2027-12-18", "18 December 2027"],
    ["2027-01-08", "2028-01-08", "8 January 2028"],
  ])("shows the verified first renewal and both reminders for a %s start", async (start, end, date) => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "trialing", accessStarts: start, currentPeriodEnd: end }));
    const html = await account();
    expect(html).toContain(`It renews on ${date} at £99 a year unless you cancel.`);
    expect(html).toContain(`about ${DEFAULT_WINDOWS.earlyDays} days and again about ${DEFAULT_WINDOWS.lateDays} days before each yearly renewal`);
  });
  it("never promises the two yearly emails to a monthly member", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ plan: "standard-month" }));
    const html = await account();
    expect(html).toContain(`in the ${DEFAULT_WINDOWS.lateDays} days before a renewal`);
    expect(html).not.toContain("each yearly renewal");
  });
  it("shows the renewal date and price with a one-step cancel, and hides the duplicate one-off card", async () => {
    vi.mocked(accountPurchases).mockResolvedValueOnce([purchase]);
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub());
    const html = await account();
    expect(html).toContain("It renews on 18 January 2028 at £99 a year unless you cancel.");
    expect(html).toContain(">Cancel renewal</button>");
    expect(html).not.toContain('value="end-now"');
    expect(html).not.toContain("Purchase reference: intent");
    expect(html).toContain("until the end of 8 June 2027 (UK time), the end of your 14 days to cancel");
    expect(html).toContain(">Refund this payment</button>");
  });
  it.each([false, true])("offers End now after a failed renewal, including when cancellation is scheduled (%s)", async (cancelAtPeriodEnd) => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "past_due", cancelAtPeriodEnd }));
    const html = await account();
    expect(html).toContain("Your renewal payment failed.");
    expect(html).toContain('name="action" value="end-now"');
    expect(html).toContain(">End now</button>");
    expect(html).toContain("end your membership straight away and cancel the unpaid renewal.");
    expect(html).not.toContain("Nothing more will be taken");
    expect(html).toContain("We may still take the payment already due.");
    expect(html).not.toContain("Nothing more is charged.");
    expect(html).not.toContain("It renews on");
    expect(html).not.toContain("each yearly renewal");
  });
  it("does not confirm an end just because the URL says so", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub());
    const html = renderToStaticMarkup(await AccountPage({ searchParams: Promise.resolve({ result: "ended" }) }));
    expect(html).toContain("We could not confirm this request.");
    expect(html).not.toContain("Nothing more will be taken");
  });
  it("after cancelling, offers undo and no cancel; after 14 days there is no refund button", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ cancelAtPeriodEnd: true,
      payments: [{ ...sub().payments[0], paidAt: "2027-05-01T12:00:00Z", cancelInfoAt: "2027-05-01T12:01:00Z" }] }));
    const html = await account();
    expect(html).toContain("It ends on 18 January 2028.");
    expect(html).not.toContain("each yearly renewal");
    expect(html).toContain(">Keep my membership</button>");
    expect(html).not.toContain(">Cancel renewal</button>");
    expect(html).not.toContain(">Refund this payment</button>");
  });
  it("a renewal shows its last day to cancel, not the midnight after it", async () => {
    // Paid 11:30pm UK time on 30 May, so cooling-off runs 31 May to 13 June.
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ payments: [{ invoice: "in_r", paymentId: "pi_r", amountPence: 9900,
      renewal: true, paidAt: "2027-05-30T22:30:00Z", periodEnd: "2028-05-30T00:00:00Z", refunded: false, cancelInfoAt: "2027-05-30T22:31:00Z" }] }));
    const html = await account();
    // The 14th day, 13 June 2027, is a Sunday: it runs to the end of Monday 14 June.
    expect(html).toContain("until the end of 14 June 2027 (UK time), the end of your 14 days to cancel");
  });
  it("links the first receipt, and offers to finish a refund whose ending happened in time", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "canceled", endedAt: "2027-05-07T10:00:00Z",
      payments: [{ ...sub().payments[0], paidAt: "2027-05-01T12:00:00Z", cancelInfoAt: "2027-05-01T12:01:00Z" }] }));
    const html = await account();
    expect(html).toContain('href="/account/receipt?purchase=intent"');
    expect(html).toContain(">Finish my refund</button>");
  });
  it("an ended membership offers nothing to change", async () => {
    vi.mocked(memberSubscription).mockResolvedValueOnce(sub({ status: "canceled", endedAt: "2027-05-30T10:00:00Z",
      payments: [{ ...sub().payments[0], refunded: true }] }));
    const html = await account();
    expect(html).toContain("Your membership has ended");
    expect(html).not.toContain("<form action=\"/api/account/membership\"");
  });
});
