import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/** The notice, as an adult with an account sees it, with these claims approved on top of the real register. */
// waiting: these lines still wait for Ben, whatever the real register says now (a switched-on register approves them).
async function notice(approved: string[], { sharing = false, apple = false, accounts = true, page = "privacy", checked = false, waiting = false, deletes = checked as boolean } = {} as { sharing?: boolean; apple?: boolean; accounts?: boolean; page?: string; checked?: boolean; waiting?: boolean; deletes?: boolean }) {
  vi.resetModules();
  const extra = new Set(approved);
  vi.doMock("../lib/trust/claims", async (original) => {
    const real = await original<typeof import("../lib/trust/claims")>();
    const held = new Set<string>(waiting ? all.map(({ id }) => id) : []);
    return { ...real, claimSignedOff: (id: string) => extra.has(id) || (!held.has(id) && real.claimSignedOff(id)) };
  });
  vi.doMock("../lib/billing/retention-run", () => ({ deletionRuns: async () => deletes }));
  vi.doMock("../lib/billing/apple/store", () => ({ appleStore: () => (apple ? {} : null) }));
  // Checked: as the notice stands once every company it names has been checked (lib/legal.ts privacyChecked).
  const { verifiedRecord } = await import("./helpers/privacy-record");
  vi.doMock("../lib/legal", async (original) => ({
    ...await original<typeof import("../lib/legal")>(), syncLive: () => sharing, sharingOn: () => sharing,
    noticeDetails: async () => ({ accounts, membership: accounts, course: true, email: "hello@keepwise.uk", identity: "KeepWise", seller: false }),
    ...(checked ? { privacyChecked: () => true, PRIVACY_VERIFICATION: verifiedRecord } : {}),
  }));
  const { default: Page } = page === "terms" ? await import("../app/terms/page") : await import("../app/privacy/page");
  return renderToStaticMarkup(await Page()).replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
}
const { NOTICE_ADDITIONS } = await import("../lib/privacy-app-words");
const all = Object.values(NOTICE_ADDITIONS);
const has = (html: string, id: string) => all.find(one => one.id === id)!.lines.every(line => html.includes(line));
const APPLE = ["applePays", "appleReference", "appleItself", "appleWaiting", "appleHold", "appleHandles", "appleRecords", "appleEmails", "deleteApple"] as const;

afterEach(() => { vi.doUnmock("../lib/trust/claims"); vi.doUnmock("../lib/billing/apple/store"); vi.doUnmock("../lib/legal"); vi.doUnmock("../lib/billing/retention-run"); });

describe("lines the outside check asked the privacy notice to add", () => {
  it("shows none of them before they are approved", async () => {
    const html = await notice([], { sharing: true, apple: true, waiting: true });
    for (const line of all.flatMap(one => [...one.lines])) expect(html).not.toContain(line);
  });

  it("shows the app's lines on their own approval, and nothing about Apple or sharing while those are off", async () => {
    const html = await notice([...all.map(({ id }) => id), "CLM-400-238", "CLM-400-121"]);
    for (const name of ["app", "appReminders", "appLock", "appRemoval", "appAccount", "fetchedAgain"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(true);
    for (const name of [...APPLE, "sharingLater", "sharingLinks", "sharingChild", "sharingRecovery", "sharingInvites", "sharingBasis", "sharingPage"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(false);
  });

  it("shows Apple's lines once memberships can be bought through Apple, and sharing's while sharing is on", async () => {
    const html = await notice([...all.map(({ id }) => id), "CLM-400-238", "CLM-400-120", "CLM-400-121", "CLM-400-123"], { sharing: true, apple: true, checked: true });
    for (const name of ["applePays", "appleReference", "appleItself", "appleWaiting", "appleHold", "appleRecords", "appleEmails", "deleteApple", "deleteNow", "sharingLater", "sharingLinks", "sharingChild", "sharingRecovery", "sharingInvites", "sharingBasis", "sharingPage"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(true);
    // The child's line sits in the part written for children.
    expect(html.indexOf(NOTICE_ADDITIONS.sharingChild.lines[0])).toBeGreaterThan(html.indexOf('id="children"'));
  });

  it("names no sharing on the terms or the notice while it is switched off (roll-117 Q04 J01-9, Q05 J01-7)", async () => {
    const terms = await notice(all.map(({ id }) => id), { page: "terms" });
    expect(has(terms, NOTICE_ADDITIONS.termsHolder.id)).toBe(true);
    expect(terms).not.toMatch(/household sharing/i);
    expect(await notice(all.map(({ id }) => id))).not.toMatch(/household sharing/i);
    // Until Ben has signed it, the line signed earlier stays.
    expect(await notice([], { page: "terms" })).toContain("only the adult who holds the membership can use it to sign in to the library");
  });

  it("tells people about the records kept in the database, and about the deletion email only once both its lines are approved", async () => {
    const ids = [...all.map(({ id }) => id), "CLM-400-353", "CLM-400-368"];
    const html = await notice(ids, { checked: true });
    for (const name of ["signInCounts", "safetyHold", "disputes", "deletedEmail"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(true);
    for (const missing of ["CLM-400-353", "CLM-400-368"]) expect(has(await notice(ids.filter(id => id !== missing)), NOTICE_ADDITIONS.deletedEmail.id), missing).toBe(false);
    // Without the clean-up there is nothing to pause, and without accounts there is no sign-in to count.
    expect(has(await notice(ids, { deletes: false }), NOTICE_ADDITIONS.safetyHold.id)).toBe(false);
    expect(has(await notice(ids, { accounts: false }), NOTICE_ADDITIONS.signInCounts.id)).toBe(false);
  });

  it("doesn't name Stripe in the deletion line until the companies are checked", async () => {
    const ids = [...all.map(({ id }) => id), "CLM-400-120", "CLM-400-123"];
    expect(has(await notice(ids), NOTICE_ADDITIONS.deleteNow.id)).toBe(false);
    expect(has(await notice(ids, { checked: true }), NOTICE_ADDITIONS.deleteNow.id)).toBe(true);
    // It promises the next clean-up, so it waits until automatic deletion runs (Astra roll-107 G027).
    expect(has(await notice(ids, { checked: true, deletes: false }), NOTICE_ADDITIONS.deleteNow.id)).toBe(false);
  });

  it("says nothing about an account on the free site", async () => {
    const html = await notice(all.map(({ id }) => id), { accounts: false });
    expect(has(html, NOTICE_ADDITIONS.appRemoval.id)).toBe(true);
    expect(has(html, NOTICE_ADDITIONS.appAccount.id)).toBe(false);
  });

  it("tells people who pay Apple which terms are Apple's, only once Apple is on", async () => {
    const ids = all.map(({ id }) => id);
    const terms = await notice(ids, { page: "terms", apple: true });
    expect(has(terms, NOTICE_ADDITIONS.termsApple.id)).toBe(true);
    // Before anything about our own payments, and the places it names are really there.
    const [line] = NOTICE_ADDITIONS.termsApple.lines;
    expect(terms.indexOf(line)).toBeLessThan(terms.indexOf("Membership at a glance"));
    for (const place of ["<strong>Payment and commitment</strong>", "<strong>Renewal</strong>", "4. Price and payment.", "5. How long it lasts and renewal.",
      "6. Cancelling and refunds.", "7. Your account.", "Billing dates at a glance", "11. Fair use.", "12. Changes.", "13. Our responsibility to you."]) expect(terms, place).toContain(place);
    // The purchase screen's link to the full information (components/apple/ApplePaywall.tsx) lands on all of it.
    expect(terms.slice(terms.indexOf('id="apple"'), terms.indexOf("Membership at a glance"))).toContain(NOTICE_ADDITIONS.termsApple.lines[2]);
    expect(has(await notice(ids, { page: "terms" }), NOTICE_ADDITIONS.termsApple.id)).toBe(false);
  });

  it("says beside each part of the terms for keepwise.uk purchases that it is only for those, once Apple is on", async () => {
    const ids = all.map(({ id }) => id), [line] = NOTICE_ADDITIONS.termsDirect.lines;
    const terms = await notice(ids, { page: "terms", apple: true });
    for (const [from, to] of [['id="apple"', "Who can buy"], ["4. Price and payment.", "5. How long"], ["5. How long", "6. Cancelling"], ["6. Cancelling and refunds.", "7. Your account."], ["Billing dates at a glance", "Family monthly"]] as const)
      expect(terms.slice(terms.indexOf(from), terms.indexOf(to, terms.indexOf(from))), from).toContain(line);
    expect(terms.split(line)).toHaveLength(6);
    expect(has(await notice(ids, { page: "terms" }), NOTICE_ADDITIONS.termsDirect.id)).toBe(false);
  });

  it("speaks of written agreements only once the companies are checked, and always of the country an address shows", async () => {
    const ids = all.map(({ id }) => id);
    for (const checked of [true, false]) {
      const html = await notice(ids, { checked });
      expect(html.includes("under written agreements")).toBe(checked);
      expect(has(html, NOTICE_ADDITIONS.equalProtection.id)).toBe(checked);
      expect(has(html, NOTICE_ADDITIONS.hostCountry.id)).toBe(true);
    }
  });

  it("speaks of another adult's membership covering you only once sharing has opened", async () => {
    const { sharingHeld } = await import("../lib/sync/held");
    const html = await notice([]);
    expect(/household membership (?:covers|that covered) you|household cover ends/.test(html)).toBe(!sharingHeld());
  });

  it("says which guides this browser keeps to read offline, account or not, only while it keeps them", async () => {
    const ids = all.map(({ id }) => id);
    expect(has(await notice(ids), NOTICE_ADDITIONS.offlineGuides.id)).toBe(false);
    vi.stubEnv("KEEPWISE_PWA", "1");
    try {
      for (const accounts of [true, false]) expect(has(await notice(ids, { accounts }), NOTICE_ADDITIONS.offlineGuides.id)).toBe(true);
      expect(has(await notice([], { waiting: true }), NOTICE_ADDITIONS.offlineGuides.id)).toBe(false);
    } finally { vi.unstubAllEnvs(); }
  });

  it("offers deleting now only while the deletion page does", async () => {
    expect(has(await notice(all.map(({ id }) => id)), NOTICE_ADDITIONS.deleteNow.id)).toBe(false);
  });

  it("keeps the app's words true: no line says the app keeps a code word", () => {
    expect(readFileSync("lib/privacy-app-words.ts", "utf8")).not.toMatch(/code word/i);
  });
});
