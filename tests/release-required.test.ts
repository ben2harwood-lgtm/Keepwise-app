import { afterEach, beforeEach, expect, it, vi } from "vitest";

// A production build with no release used to serve the buying pages. It must stop instead.
const build = async () => {
  vi.resetModules();
  const { default: config } = await import("../next.config.mjs");
  return config("phase-production-build");
};
beforeEach(() => { for (const key of ["KEEPWISE_RELEASE", "KEEPWISE_PREVIEW", "KEEPWISE_STUDY", "LAUNCH_ALL"]) vi.stubEnv(key, ""); });
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it("refuses a production build that does not say which release it is", async () => {
  await expect(build()).rejects.toThrow("Set KEEPWISE_RELEASE");
  vi.stubEnv("KEEPWISE_RELEASE", " ");
  await expect(build()).rejects.toThrow("KEEPWISE_RELEASE");
  vi.stubEnv("KEEPWISE_RELEASE", "r0n");
  await expect(build()).rejects.toThrow("Unsupported KEEPWISE_RELEASE");
});
