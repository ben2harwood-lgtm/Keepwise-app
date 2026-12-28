import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { serve as middleware } from "../middleware";

// Nothing listed as open here. tests/academy/open.test.tsx covers listed sessions.
vi.mock("../lib/academy/open.mjs", () => ({ ACADEMY_OPEN: [], academyOpens: () => false }));

const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.test"))).status;
const paths = ["/library/advanced", "/library/advanced/teens", "/library/advanced/teens/group-chat-screenshots"];

beforeEach(() => {
  for (const key of ["ADVANCED_LIBRARY_PREVIEW", "LAUNCH_ALL", "KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY"]) vi.stubEnv(key, undefined);
});
afterEach(() => { vi.unstubAllEnvs(); });

it("answers a real 404 for the dark advanced library, even with every page launched", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("LAUNCH_ALL", "1");
  for (const p of paths) expect(status(p), p).toBe(404);
  vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1");
  for (const p of paths) expect(status(p), p).toBe(404);
});

it("lets the preview flag through only on a local development or test server", () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1");
  for (const p of paths) expect(status(p), p).not.toBe(404);
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  expect(status("/library/advanced")).toBe(404);
});

it("leaves look-alike paths alone", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(status("/library/advanced-reading")).not.toBe(404);
});
