import { NextRequest } from "next/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { middleware } from "../middleware";

const status = (path: string) => middleware(new NextRequest(new URL(path, "https://example.test"))).status;

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  for (const key of ["ADVANCED_LIBRARY_PREVIEW", "LAUNCH_ALL", "KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY"]) {
    vi.stubEnv(key, undefined);
  }
});
afterEach(() => { vi.unstubAllEnvs(); });

it("answers a real 404 for the dark advanced library, even with every page switched on", () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  for (const path of ["/library/advanced", "/library/advanced/", "/library/advanced/teens", "/library/advanced/teens/group-chat-screenshots"]) {
    expect(status(path), path).toBe(404);
  }
  expect(status("/library/advancedx")).not.toBe(404);
  vi.stubEnv("ADVANCED_LIBRARY_PREVIEW", "1");
  expect(status("/library/advanced")).toBe(404);
  vi.stubEnv("NODE_ENV", "development");
  expect(status("/library/advanced")).toBe(200);
});
