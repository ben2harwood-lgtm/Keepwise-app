import { useState, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import AccountPage from "../../../app/account/page";
import { BrowserPrivacy } from "../../../app/account/BrowserPrivacy";
import { STORAGE_KEY } from "../../../lib/first-phone/choices";
import { PROGRESS_KEY } from "../../../lib/first-phone/progress";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useState: vi.fn((initial: unknown) => [initial, vi.fn()]),
}));
vi.mock("../../../lib/auth/session", () => ({
  getAdultSession: async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult", email: "adult@example.test" } }),
}));
vi.mock("../../../lib/db", () => ({ getDb: () => null }));
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("explains both downloads and retention without offering a closed deletion route or claiming success", async () => {
  const html = renderToStaticMarkup(await AccountPage({})).split("Privacy controls")[1];
  expect(html).toContain('href="/api/account/export"');
  expect(html).toMatch(/email.*purchases.*subscriptions.*payments.*refunds/i);
  expect(html).toContain('href="/plan"');
  expect(html).toMatch(/shared browser/i);
  expect(html).toMatch(/downloaded files/i);
  expect(html).toMatch(/payment records.*provider references/i);
  expect(html).toContain('href="/privacy"');
  expect(html).not.toMatch(/href="\/account\/delete"|action="\/auth\/delete-account"|six years|contact to be confirmed/i);
});

it.each([STORAGE_KEY, PROGRESS_KEY, null])("only reports a verified local clear (stuck key %s)", async stuck => {
  const saved = new Set([STORAGE_KEY, PROGRESS_KEY, "unrelated"]);
  vi.stubGlobal("window", { localStorage: {
    removeItem(key: string) { if (key !== stuck) saved.delete(key); },
    getItem(key: string) { return saved.has(key) ? "saved" : null; },
  } });
  const status = vi.fn();
  vi.mocked(useState).mockReturnValueOnce(["", status]);
  BrowserPrivacy().props.children.find((child: ReactElement) => child.type === "button").props.onClick();
  await vi.waitFor(() => expect(status).toHaveBeenCalled());
  expect(saved).toEqual(new Set(stuck ? [stuck, "unrelated"] : ["unrelated"]));
  expect(status).toHaveBeenCalledTimes(1);
  expect(status).toHaveBeenCalledWith(expect.stringMatching(stuck ? /could not clear/ : /cleared from this browser/));
});
