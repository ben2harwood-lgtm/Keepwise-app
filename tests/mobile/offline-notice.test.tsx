// The app's offline switch stays off on a live build until Ben has approved what adults are told about it.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { claims } from "@/content/claims/register.json";
import { OFFLINE_NOTICE } from "@/lib/household/offline-copy";

type Row = { id: string; wording: string; status: string; approvedBy?: string; approvedOn?: string };
const lines = Object.values(OFFLINE_NOTICE);
/** Made-up rows, never the register. */
const rows = (change: Partial<Row> = {}): Row[] => lines.map(({ id, wording }, i) =>
  ({ id, wording, status: "approved", approvedBy: "Ben", approvedOn: "2026-01-02", ...(i ? change : {}) }));

async function build(list: Row[], env: Record<string, string> = {}) {
  vi.resetModules();
  vi.doMock("@/lib/trust/claims-slim.generated.json", () => ({ claims: list }));
  for (const [key, value] of Object.entries({ KEEPWISE_APP_OFFLINE: "1", KEEPWISE_PREVIEW: "", KEEPWISE_RELEASE: "r1", LAUNCH_ALL: "", ...env })) vi.stubEnv(key, value);
  const { appOfflineEnabled } = await import("@/lib/pwa/app-offline");
  const worker = await (await import("@/app/kw-offline.js/route")).GET().text();
  return { on: appOfflineEnabled(), kept: worker.split("\n", 1)[0].includes("/library/household\"") };
}
afterEach(() => { vi.doUnmock("@/lib/trust/claims-slim.generated.json"); vi.unstubAllEnvs(); vi.resetModules(); });

it("registers both lines with the words the pages show", () => {
  for (const { id, wording } of lines) expect(claims.filter(c => c.id === id)).toMatchObject([{ wording, sources: ["lib/household/offline-copy.ts"] }]);
});

it.each([
  ["pending", rows({ status: "pending-ben", approvedBy: undefined })],
  ["missing", rows().slice(0, 1)],
  ["changed since", rows({ wording: "Other words" })],
  ["approved by someone else", rows({ approvedBy: "Claude" })],
])("ignores the switch on a live build while a line is %s", async (_, list) => {
  expect(await build(list)).toEqual({ on: false, kept: false });
});

it("follows the switch once both are approved, and on the preview before that", async () => {
  expect(await build(rows())).toEqual({ on: true, kept: true });
  expect(await build(rows(), { KEEPWISE_APP_OFFLINE: "" })).toEqual({ on: false, kept: false });
  expect((await build(rows({ status: "pending-ben" }), { KEEPWISE_PREVIEW: "1" })).on).toBe(true);
});

it("shows the privacy line only while the switch works", async () => {
  vi.stubGlobal("React", React);
  for (const [list, shown] of [[rows(), true], [rows({ status: "pending-ben" }), false]] as const) {
    await build(list);
    const { default: Privacy } = await import("@/app/privacy/page");
    expect(renderToStaticMarkup(await Privacy()).includes(OFFLINE_NOTICE.privacy.wording)).toBe(shown);
  }
  vi.unstubAllGlobals();
});

it("shows the line beside Sign out everywhere only while the switch works", async () => {
  vi.stubGlobal("React", React);
  const user = { id: "adult", email: "adult@example.test", hasPaidPurchase: false, isCurrent: false, isAdmin: false };
  for (const [list, shown] of [[rows(), true], [rows({ status: "pending-ben" }), false]] as const) {
    await build(list);
    vi.doMock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => Object.assign(new Map(), { getAll: () => [] }) }));
    vi.doMock("@/lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", user, expiresAt: Date.now() / 1000 + 600 }) }));
    vi.doMock("@/lib/db", () => ({ getDb: () => null }));
    const { default: Account } = await import("@/app/account/page");
    const html = renderToStaticMarkup(await Account({}));
    expect(html).toContain("Sign out everywhere</button>");
    expect(html.includes(OFFLINE_NOTICE.everywhere.wording)).toBe(shown);
  }
  for (const path of ["next/headers", "@/lib/auth/session", "@/lib/db"]) vi.doUnmock(path);
  vi.unstubAllGlobals();
});
