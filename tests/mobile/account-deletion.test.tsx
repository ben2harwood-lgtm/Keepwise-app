import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { safeReturnPath } from "../../lib/auth/policy";
import { servedPath } from "../../lib/release";

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("../../lib/db", () => ({ getDb: () => ({
  from: () => ({ select: () => ({ eq: async () => ({ data: [], error: null }) }) }),
  // A clear "no gifts" answer, so the page has nothing to say about gifts in either state of the gift lines.
  rpc: async (name: string) => name === "kws_gifts_for" ? { data: [], error: null } : { data: { pending: false, due: null }, error: null },
}) }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: () => ({ get: () => undefined, getAll: () => [] }) }));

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
  expect(html).toContain('href="mailto:' + address + '">' + address + '</a>');
  expect(html).toContain("If you cannot sign in");
  expect(html).toContain("payment records for six years");
  expect(html).toContain("If you have a paid subscription, this page explains when deletion can finish.");
  expect(html).not.toMatch(/<form/);
  expect(html).not.toMatch(buying);
});

it("links from Account only when deletion is served and explains how to end a running membership", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("LAUNCH_ALL", undefined);
  session.mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now()/1000), user: { id: "fixture" } });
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

it("shows one support address on Account, Delete and the offline deletion page, and on Trust once approved", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", undefined);
  const { default: Trust } = await import("../../app/trust/page");
  const { default: Account } = await import("../../app/account/page");
  const { default: Delete } = await import("../../app/account/delete/page");
  session.mockResolvedValue({ status: "authenticated", user: { id: "fixture" } });
  const account = renderToStaticMarkup(await Account({}));
  expect(account).not.toContain("The support address for account requests is still to be confirmed");
  for (const html of [account, renderToStaticMarkup(await Delete({}))]) {
    expect(html).toContain('href="mailto:hello@keepwise.uk">hello@keepwise.uk</a>');
  }
  // Trust is a signed-out public page: the address shows there only once Ben approves CLM-860 and CLM-1043.
  const { claims } = await import("../../content/claims/register.json");
  const trustApproved = ["CLM-860", "CLM-1043"].every(id => claims.some(c => c.id === id && c.status === "approved"));
  const trust = renderToStaticMarkup(Trust());
  if (trustApproved) expect(trust).toContain('href="mailto:hello@keepwise.uk">hello@keepwise.uk</a>');
  else expect(trust).not.toContain("hello@keepwise.uk");
  expect(readFileSync("mobile/www/account-deletion.html", "utf8")).toContain("hello@keepwise.uk");
});

it("explains the tax policy on both deletion views and in the draft notice for a buyer", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("BILLING_MODE", "off");
  vi.stubEnv("NEXT_PUBLIC_HOSTING_PROVIDER", "Cloudflare");
  const { default: Privacy } = await import("../../app/privacy/page");
  const { default: Delete } = await import("../../app/account/delete/page");
  const { PAYMENT_RETENTION } = await import("../../lib/payment-retention");
  expect(PAYMENT_RETENTION).toMatch(/payment records for six years from the end of the financial year.*UK tax and accounting law.*then delete or anonymise them.*amounts, currency, dates, status, payment provider references and minimal billing event records.*payment provider also keeps its own payment records/);
  session.mockResolvedValue({ status: "absent" });
  const signedOut = renderToStaticMarkup(await Delete({}));
  session.mockResolvedValue({ status: "authenticated", user: { id: "fixture", hasPaidPurchase: true } });
  const privacy = renderToStaticMarkup(await Privacy());
  expect(privacy).toContain("Draft. We are still checking how this service handles your information.");
  expect(privacy).not.toContain("checking how long payment records are kept");
  for (const html of [signedOut, renderToStaticMarkup(await Delete({})), privacy]) {
    expect(html).toContain(PAYMENT_RETENTION);
  }
});

it("says how we check a deletion asked for by email, in the same words on the website and in the apps, also while sign-in is paused", async () => {
  const app = readFileSync("mobile/www/account-deletion.html", "utf8");
  const words = /If you cannot sign in, contact us from an email address that is safe.*?details about children\./.exec(app)?.[0];
  expect(words).toContain("before we contact that address or delete anything");
  session.mockResolvedValue({ status: "absent" });
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  const { default: Page } = await import("../../app/account/delete/page");
  expect(renderToStaticMarkup(await Page({}))).toContain(words);
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  vi.stubEnv("KEEPWISE_DELETION_ROLLBACK", "1");
  const { default: Paused } = await import("../../app/account/delete/page");
  const html = renderToStaticMarkup(await Paused({}));
  expect(html).toContain("Sign-in is paused");
  expect(html).toContain(words);
});
