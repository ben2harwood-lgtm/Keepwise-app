import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page, { metadata } from "../app/circle/page";
import robots from "../app/robots";
import { sitemapPaths } from "../app/sitemap";
import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { serve as middleware } from "../middleware";
import { COURSE_OPEN } from "./helpers/switch-state";

vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));

const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.test"))).status;

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  for (const key of ["CIRCLE_TEST_ADULTS", "LAUNCH_ALL", "KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY"]) {
    vi.stubEnv(key, undefined);
  }
});
afterEach(() => { vi.unstubAllEnvs(); vi.resetAllMocks(); });

it("keeps Circle closed in production unless the exact wider preview switch is set", () => {
  expect(status("/circle")).toBe(404);
  vi.stubEnv("LAUNCH_ALL", "true");
  expect(status("/circle")).toBe(404);
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(status("/circle")).toBe(404);
});

it("serves Circle in wider preview without changing how other off-list paths are handled", () => {
  const paths = ["/circle/other", "/circle-other", "/api/circle", "/course", "/admin"];
  // /course is off the list until its LAUNCH_PENDING line opens it; then it is served like any launch page.
  for (const path of paths) expect(status(path), path).toBe(path === "/course" && COURSE_OPEN ? 200 : 404);
  vi.stubEnv("LAUNCH_ALL", "1");
  for (const path of paths) expect(status(path), path).toBe(200);
  expect(status("/circle")).toBe(200);
});

it("renders only a noindex notice before session or database access in the production gate", async () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  const html = renderToStaticMarkup(await Page());
  expect(html).toMatch(/^<main\b/);
  expect(html.match(/<h1\b/g)).toHaveLength(1);
  expect(html).toContain(">Circle is not available yet</h1>");
  expect(html).not.toMatch(/<(a|button|form)\b/);
  expect(metadata.robots).toEqual({ index: false, follow: false });
  expect(getAdultSession).not.toHaveBeenCalled();
  expect(getDb).not.toHaveBeenCalled();
});

it("shows the notice to non-testers in wider preview while preserving named local testers", async () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.stubEnv("CIRCLE_TEST_ADULTS", "tester@example.test");
  const user = { id: "adult", email: "other@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
  vi.mocked(getAdultSession)
    .mockResolvedValueOnce({ status: "absent", user: null })
    .mockResolvedValueOnce({ status: "authenticated", user, expiresAt: 1 })
    .mockResolvedValueOnce({ status: "authenticated", user: { ...user, email: "tester@example.test" }, expiresAt: 1 });
  expect(renderToStaticMarkup(await Page())).toContain("Circle is not available yet");
  expect(renderToStaticMarkup(await Page())).toContain("Circle is not available yet");
  expect((await Page()).props.payer).toBe(true);
});

it("keeps Circle out of search even in wider preview", () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(sitemapPaths()).not.toContain("/circle");
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
});
