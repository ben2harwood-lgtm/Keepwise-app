import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/** The notice, as an adult with an account sees it, with these claims approved on top of the real register. */
async function notice(approved: string[], { sharing = false, apple = false } = {}) {
  vi.resetModules();
  const extra = new Set(approved);
  vi.doMock("../lib/trust/claims", async (original) => {
    const real = await original<typeof import("../lib/trust/claims")>();
    return { ...real, claimSignedOff: (id: string) => extra.has(id) || real.claimSignedOff(id) };
  });
  vi.doMock("../lib/billing/apple/store", () => ({ appleStore: () => (apple ? {} : null) }));
  vi.doMock("../lib/legal", async (original) => ({
    ...await original<typeof import("../lib/legal")>(), syncLive: () => sharing, sharingOn: () => sharing,
    noticeDetails: async () => ({ accounts: true, membership: true, course: true, email: "hello@keepwise.uk", identity: "KeepWise", seller: false }),
  }));
  const { default: Page } = await import("../app/privacy/page");
  return renderToStaticMarkup(await Page()).replace(/&#x27;/g, "'").replace(/&amp;/g, "&");
}
const { NOTICE_ADDITIONS } = await import("../lib/privacy-app-words");
const all = Object.values(NOTICE_ADDITIONS);
const has = (html: string, id: string) => all.find(one => one.id === id)!.lines.every(line => html.includes(line));
const APPLE = ["applePays", "appleHandles", "appleRecords", "appleEmails", "deleteApple"] as const;

afterEach(() => { vi.doUnmock("../lib/trust/claims"); vi.doUnmock("../lib/billing/apple/store"); vi.doUnmock("../lib/legal"); });

describe("lines the outside check asked the privacy notice to add", () => {
  it("shows none of them before they are approved", async () => {
    const html = await notice([], { sharing: true, apple: true });
    for (const line of all.flatMap(one => [...one.lines])) expect(html).not.toContain(line);
  });

  it("shows the app's lines on their own approval, and nothing about Apple or sharing while those are off", async () => {
    const html = await notice([...all.map(({ id }) => id), "CLM-400-238", "CLM-400-121"]);
    for (const name of ["app", "appReminders", "appLock", "appRemoval", "fetchedAgain"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(true);
    for (const name of [...APPLE, "sharingLater", "sharingLinks", "sharingChild"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(false);
  });

  it("shows Apple's lines once memberships can be bought through Apple, and sharing's while sharing is on", async () => {
    const html = await notice([...all.map(({ id }) => id), "CLM-400-238", "CLM-400-120", "CLM-400-121", "CLM-400-123"], { sharing: true, apple: true });
    for (const name of ["applePays", "appleRecords", "appleEmails", "deleteApple", "deleteNow", "sharingLater", "sharingLinks", "sharingChild"] as const) expect(has(html, NOTICE_ADDITIONS[name].id), name).toBe(true);
    // The child's line sits in the part written for children.
    expect(html.indexOf(NOTICE_ADDITIONS.sharingChild.lines[0])).toBeGreaterThan(html.indexOf('id="children"'));
  });

  it("offers deleting now only while the deletion page does", async () => {
    expect(has(await notice(all.map(({ id }) => id)), NOTICE_ADDITIONS.deleteNow.id)).toBe(false);
  });

  it("keeps the app's words true: no line says the app keeps a code word", () => {
    expect(readFileSync("lib/privacy-app-words.ts", "utf8")).not.toMatch(/code word/i);
  });
});
