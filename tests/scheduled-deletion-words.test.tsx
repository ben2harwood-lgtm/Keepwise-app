/** What a scheduled deletion says about an email, and about a code entered meanwhile (roll-113 H05 J01-2 and J01-3). */
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import FoundingPage from "../app/founding/page";
import GiftPage from "../app/gift/page";
import { ScheduledDeletion } from "../app/account/ScheduledDeletion";
import { CODE_NOT_USED } from "../lib/billing/deletion-scheduled";

const mocks = vi.hoisted(() => ({ approved: new Set<string>(), sender: null as unknown }));
vi.mock("../lib/trust/claims", async original => { const real = await original<typeof import("../lib/trust/claims")>();
  return { ...real, claimSignedOff: (id: string) => mocks.approved.has(id) || (!/^CLM-400-(353|36[89])$/.test(id) && real.claimSignedOff(id)) }; });
vi.mock("../lib/notices/provider", async original => ({ ...await original<typeof import("../lib/notices/provider")>(), senderFromEnv: () => mocks.sender }));
vi.mock("../lib/checkout", async original => ({ ...await original<typeof import("../lib/checkout")>(), SUBSCRIPTION_BILLING_READY: true }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "keepwise.test" }) }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", user: { id: "adult" } }) }));
vi.mock("../lib/db", () => ({ getDb: () => null }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));
beforeEach(() => { mocks.approved.clear(); mocks.sender = { name: "outbox" }; vi.stubEnv("FOUNDING_FAMILIES", "1"); });
afterEach(() => { vi.unstubAllEnvs(); });

it("promises an email only while the deletion job would send one", () => {
  const screen = () => renderToStaticMarkup(<ScheduledDeletion due="2030-06-01T12:00:00Z" adult="adult" />);
  const none = "We do not send a deletion email.", one = "We normally email you once when the deletion is done.";
  for (const approved of [[], ["CLM-400-353"], ["CLM-400-368"]]) {
    mocks.approved = new Set(approved); expect(screen()).toContain(none); expect(screen()).not.toContain(one);
  }
  mocks.approved = new Set(["CLM-400-353", "CLM-400-368"]); expect(screen()).toContain(one); expect(screen()).not.toContain(none);
  mocks.sender = null; expect(screen()).toContain(none);
});

it.each([["gift", GiftPage, "We could not finish that request."], ["founding", FoundingPage, "We couldn’t finish that just now."]])(
  "the %s page says why the code wasn't used, with the way to cancel, once those words are approved", async (_, page, usual) => {
    const html = async () => renderToStaticMarkup(await page({ searchParams: Promise.resolve({ result: "deletion" }) }));
    expect(await html()).toContain(usual); expect(await html()).not.toContain(CODE_NOT_USED);
    mocks.approved.add("CLM-400-369");
    expect(await html()).toContain(`${CODE_NOT_USED} <a href="/account">Open your account</a>`); expect(await html()).not.toContain(usual);
  });
