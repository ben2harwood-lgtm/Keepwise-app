import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { serve as middleware } from "../../middleware";

const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.test"))).status;

beforeEach(() => {
  for (const key of ["APP_CARDS_PREVIEW", "LAUNCH_ALL", "KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY"]) vi.stubEnv(key, undefined);
});
afterEach(() => { vi.unstubAllEnvs(); });

it("answers a real 404 for the dark app cards, even with every page launched", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("LAUNCH_ALL", "1");
  expect(status("/library/app-cards")).toBe(404);
  vi.stubEnv("APP_CARDS_PREVIEW", "1");
  expect(status("/library/app-cards")).toBe(404);
});

it("lets the preview flag through only on a local development or test server", () => {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.stubEnv("APP_CARDS_PREVIEW", "1");
  expect(status("/library/app-cards")).not.toBe(404);
  expect(status("/library/app-cardsx")).not.toBe(404);
});
