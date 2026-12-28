/** After paying, the locked library keeps asking until the confirmation step is ready, and at no other time. */
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const found = vi.hoisted(() => ({ standing: "none", waiting: null as null | object, user: null as null | object }));
vi.mock("../lib/billing/offers", () => ({ offersAllowed: async () => true }));
vi.mock("../components/RefreshWhileConfirming", () => ({ RefreshWhileConfirming: () => <i data-asking /> }));
vi.mock("../components/notices/ConfirmationGate", () => ({ ConfirmationGate: () => <i data-gate />, ConfirmationDownload: () => null }));
vi.mock("../lib/access", async original => ({ ...await original<typeof import("../lib/access")>(), getCurrentUser: async () => found.user }));
vi.mock("../lib/billing/standing", async original => ({
  ...await original<typeof import("../lib/billing/standing")>(), lockedMembership: async () => ({ standing: found.standing }),
}));
vi.mock("../lib/notices/waiting", () => ({ confirmationWaitingFor: async () => found.waiting, latestPurchaseCopyFor: async () => null }));
const signed = vi.hoisted(() => ({ yes: true }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => signed.yes }));
import { LibraryLocked } from "../components/LibraryLocked";

const adult = { id: "adult-1", email: "adult@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false };
const show = async (standing: string, returned = false) => {
  found.standing = standing;
  return renderToStaticMarkup(await LibraryLocked({ returned }));
};
afterEach(() => { found.waiting = null; found.user = adult; });
found.user = adult;

it("keeps asking between the payment arriving and its confirmation being stored", async () => {
  expect(await show("confirming")).toContain("data-asking");
  const between = await show("waiting");
  expect(between).toContain("data-asking");
  expect(between).toContain("We are confirming your membership.</h1>");
  found.waiting = { invoice: "in_1" };
  const ready = await show("waiting");
  expect(ready).toContain("data-gate"); expect(ready).not.toContain("data-asking");
});
it.each(["none", "pending", "closed", "past_due", "refunded", "ended"])("doesn't keep asking for %s", async standing => {
  expect(await show(standing)).not.toContain("data-asking");
});
it("asks after a return from paying, but never for a visitor", async () => {
  expect(await show("none", true)).toContain("data-asking");
  found.user = null;
  expect(await show("none", true)).not.toContain("data-asking");
});
