import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { askAction } from "../../app/ask/action";
import Page, { metadata } from "../../app/ask/page";
import robots from "../../app/robots";
import { sitemapPaths } from "../../app/sitemap";
import { askEnabled, askTester } from "../../lib/ask/flag";
import { middleware } from "../../middleware";

const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), origin: vi.fn(), db: vi.fn() }));
vi.mock("../../lib/auth/session", () => ({ getAdultSession: mocks.session }));
vi.mock("../../lib/db", () => ({ getDb: mocks.db }));
vi.mock("next/headers", () => ({ headers: async () => ({ get: mocks.origin }) }));

const adult = { id: "4b0a6f0e-2a7c-4c55-9b51-0d8f3c1e2a10", email: "tester@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
const origin = "http://localhost:3000";
const question = "How do I stop strangers adding my child to WhatsApp groups?";

beforeEach(() => {
  for (const key of ["LAUNCH_ALL", "KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LIBRARY_PREVIEW", "ASK_MONTHLY_CAP"]) {
    vi.stubEnv(key, undefined);
  }
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("ASK_KEEPWISE", "1");
  vi.stubEnv("ASK_TEST_ADULTS", adult.email);
  vi.stubEnv("ASK_DAILY_COST_CAP_PENCE", "200");
  mocks.origin.mockReturnValue(origin);
  mocks.session.mockResolvedValue({ status: "authenticated", user: adult, expiresAt: 1 });
  mocks.db.mockReturnValue({ rpc: mocks.rpc });
  mocks.rpc.mockImplementation(async (name: string) =>
    name === "kw_ask_take" ? { data: { status: "ok", remaining: 29 }, error: null } : { data: null, error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

const status = (path: string) => middleware(new NextRequest(new URL(path, origin))).status;
const rpcCalls = (name: string) => mocks.rpc.mock.calls.filter(([n]) => n === name);

it("is default-off: the flag alone, or testers alone, never opens /ask", () => {
  vi.stubEnv("ASK_KEEPWISE", undefined);
  expect(askEnabled()).toBe(false);
  expect(status("/ask")).toBe(404);
  vi.stubEnv("ASK_KEEPWISE", "true");
  expect(status("/ask")).toBe(404);
  vi.stubEnv("ASK_KEEPWISE", "1");
  for (const off of [undefined, "", " , "]) {
    vi.stubEnv("ASK_TEST_ADULTS", off);
    expect(status("/ask")).toBe(404);
  }
  vi.stubEnv("ASK_TEST_ADULTS", adult.email);
  expect(status("/ask")).toBe(200);
  for (const path of ["/ask/other", "/ask-other", "/api/ask", "/admin"]) expect(status(path), path).toBe(404);
});

it("is closed in production, R0 and the preview build even with the flag and a tester", () => {
  for (const [name, value] of [["NODE_ENV", "production"], ["KEEPWISE_RELEASE", "r0"], ["KEEPWISE_PREVIEW", "1"]]) {
    vi.stubEnv(name, value);
    expect(askEnabled(), name).toBe(false);
    expect(askTester(adult.email), name).toBe(false);
    expect(status("/ask"), name).toBe(404);
    vi.stubEnv(name, name === "NODE_ENV" ? "test" : undefined);
  }
});

it("404s the page when closed and shows only a noindex notice in wider preview, before any session read", async () => {
  vi.stubEnv("ASK_KEEPWISE", undefined);
  await expect(Page()).rejects.toThrow(/404|NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/);
  vi.stubEnv("LAUNCH_ALL", "1");
  const html = renderToStaticMarkup(await Page());
  expect(html).toContain("Ask KeepWise is not available yet");
  expect(html).not.toMatch(/<(a|button|form|textarea)\b/);
  expect(metadata.robots).toEqual({ index: false, follow: false });
  expect(mocks.session).not.toHaveBeenCalled();
  expect(sitemapPaths()).not.toContain("/ask");
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
});

it("shows the form only to a named tester with a current membership", async () => {
  expect(renderToStaticMarkup(await Page())).toContain("<textarea");
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "other@example.test" }, expiresAt: 1 });
  await expect(Page()).rejects.toThrow();
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, isCurrent: false, hasPaidPurchase: false }, expiresAt: 1 });
  await expect(Page()).rejects.toThrow();
  mocks.session.mockResolvedValueOnce({ status: "absent", user: null });
  expect(renderToStaticMarkup(await Page())).toContain("Use your own adult account");
});

it("refuses everything when closed, cross-origin, signed out, not a tester, not current or malformed", async () => {
  const closed = { status: "unavailable" };
  vi.stubEnv("ASK_KEEPWISE", undefined);
  expect(await askAction({ question })).toEqual(closed);
  expect(mocks.session).not.toHaveBeenCalled();
  vi.stubEnv("ASK_KEEPWISE", "1");
  mocks.origin.mockReturnValueOnce("https://elsewhere.example");
  expect(await askAction({ question })).toEqual(closed);
  mocks.session.mockResolvedValueOnce({ status: "absent", user: null });
  expect(await askAction({ question })).toEqual(closed);
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, email: "other@example.test" }, expiresAt: 1 });
  expect(await askAction({ question })).toEqual(closed);
  mocks.session.mockResolvedValueOnce({ status: "authenticated", user: { ...adult, isCurrent: false }, expiresAt: 1 });
  expect(await askAction({ question })).toEqual(closed);
  for (const bad of [null, "text", [question], { question: 1 }, { question, household: "x" }, { question, userId: adult.id }]) {
    expect(await askAction(bad), JSON.stringify(bad)).toEqual(closed);
  }
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("answers with sources, takes one question against the caps and sends only counts to the database", async () => {
  const result = await askAction({ question });
  expect(result.status).toBe("answer");
  if (result.status !== "answer") return;
  expect(result.remaining).toBe(29);
  expect(result.sources.length).toBeGreaterThan(0);
  expect(result.sources.every(s => s.url.startsWith("/"))).toBe(true);
  expect(rpcCalls("kw_ask_take")).toEqual([["kw_ask_take", { p_actor: adult.id, p_month_cap: 30, p_day_allowance: 200 }]]);
  expect(rpcCalls("kw_ask_outcome")).toEqual([["kw_ask_outcome", { p_outcome: "answered" }]]);
  // The question, or any part of it, never reaches the database.
  expect(JSON.stringify(mocks.rpc.mock.calls)).not.toMatch(/WhatsApp|strangers|groups/i);
});

it("routes something happening now to official help without counting it, even with no database", async () => {
  mocks.db.mockReturnValue(null);
  expect(await askAction({ question: "Someone is threatening to share a photo of my son right now" })).toEqual({ status: "emergency" });
  mocks.db.mockReturnValue({ rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue({ data: { status: "month" }, error: null });
  expect(await askAction({ question: "My child is being groomed online" })).toEqual({ status: "emergency" });
  expect(rpcCalls("kw_ask_take")).toHaveLength(0);
  expect(rpcCalls("kw_ask_outcome")).toEqual([["kw_ask_outcome", { p_outcome: "emergency" }]]);
});

it("refuses personal data before retrieval or counting, and never sends it anywhere", async () => {
  const personal = "My daughter is called Amelia, her email is amelia@example.test, how do I set up TikTok?";
  expect(await askAction({ question: personal })).toEqual({ status: "decline", reason: "personal" });
  expect(rpcCalls("kw_ask_take")).toHaveLength(0);
  expect(JSON.stringify(mocks.rpc.mock.calls)).not.toMatch(/Amelia|example\.test|TikTok/);
});

it("reports both caps and fails closed when the database or the cost cap is missing", async () => {
  mocks.rpc.mockResolvedValueOnce({ data: { status: "month" }, error: null });
  expect(await askAction({ question })).toEqual({ status: "capped", which: "month" });
  mocks.rpc.mockResolvedValueOnce({ data: { status: "day" }, error: null });
  expect(await askAction({ question })).toEqual({ status: "capped", which: "day" });
  mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "down" } });
  expect(await askAction({ question })).toEqual({ status: "unavailable" });
  mocks.rpc.mockResolvedValueOnce({ data: { status: "denied" }, error: null });
  expect(await askAction({ question })).toEqual({ status: "unavailable" });
  mocks.db.mockReturnValue(null);
  expect(await askAction({ question })).toEqual({ status: "unavailable" });
  mocks.db.mockReturnValue({ rpc: mocks.rpc });
  mocks.rpc.mockClear();
  vi.stubEnv("ASK_DAILY_COST_CAP_PENCE", undefined);
  await askAction({ question });
  expect(rpcCalls("kw_ask_take")[0][1]).toMatchObject({ p_day_allowance: 0 });
  mocks.rpc.mockClear();
  vi.stubEnv("ASK_MONTHLY_CAP", "500");
  await askAction({ question });
  expect(rpcCalls("kw_ask_take")[0][1]).toMatchObject({ p_month_cap: 0 });
});
