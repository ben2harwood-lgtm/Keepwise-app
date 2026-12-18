import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { safeReturnPath } from "../../lib/auth/policy";
import { servedPath } from "../../lib/release";

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/db", () => ({ getDb: () => ({
  from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }),
  rpc: async () => ({ data: { pending: false, due: null }, error: null }),
}) }));
vi.mock("next/headers", () => ({ cookies: () => ({ get: () => undefined }) }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

const buying = /£|data-kw-buy|href="[^"]*\/(?:checkout|pricing|gift|api\/billing)/i;

it.each([undefined, "", "help@fixture.example"])("offers sign-in and email when signed out with support setting %s", async email => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", email);
  session.mockResolvedValue({ status: "absent" });
  const { default: Page } = await import("../../app/account/delete/page");
  const html = renderToStaticMarkup(await Page({}));
  const address = email || "hello@keepwise.uk";
  expect(html).toContain('href="/sign-in?next=/account/delete">Sign in</a>');
  expect(safeReturnPath("/account/delete")).toBe("/account/delete");
  expect(safeReturnPath("/account/delete/extra")).toBe("/library");
  expect(html).toContain("If you cannot sign in");
  expect(html).toContain('href="mailto:' + address + '">' + address + '</a>');
  expect(html).toContain("request account deletion");
  expect(html).toContain("payment records for six years");
  expect(html).toContain("Any running membership must end first");
  expect(html).not.toMatch(/<form/);
  expect(html).not.toMatch(buying);
});

it("links from Account only when deletion is served and explains how to end a running membership", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("LAUNCH_ALL", undefined);
  session.mockResolvedValue({ status: "authenticated", issuedAt: Math.floor(Date.now()/1000), user: { id: "fixture" } });
  const { default: Page } = await import("../../app/account/delete/page");
  const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ state: "membership" }) }));
  expect(html).toContain('href="/account"');
  expect(html).toContain("cancel your renewal");
  expect(html).toContain("ask for a refund");
  expect(html).toContain('action="/auth/delete-account" method="post"');
  expect(html).not.toMatch(buying);
  const { default: Account } = await import("../../app/account/page");
  for (const release of ["r1", "r0", ""]) {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    expect(servedPath("/account/delete")).toBe(release === "r1" ? "/account/delete" : undefined);
    expect(renderToStaticMarkup(await Account({})).includes('href="/account/delete">Delete my account</a>')).toBe(release === "r1");
  }
});
