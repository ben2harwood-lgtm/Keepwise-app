import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("privacy notice: household sharing", () => {
  it("is described only when the sync route is switched on", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const { syncLive } = await import("../lib/legal");
    expect(syncLive(undefined)).toBe(false);
    expect(syncLive("1")).toBe(true);
    expect(renderToStaticMarkup(<Page />)).not.toContain("household-sharing");
  });
  it("names what is stored, who sees what, and how it is deleted", async () => {
    vi.stubEnv("LAUNCH_ALL", "1");
    const { default: Page } = await import("../app/privacy/page");
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('id="household-sharing"');
    for (const words of ["we cannot read it", "public key", "24 hours", "partly hidden", "deleting your account removes those browsers",
      "no approved browsers left is deleted", "before anyone approves you", "removing an adult"]) expect(html).toContain(words);
  });
});
