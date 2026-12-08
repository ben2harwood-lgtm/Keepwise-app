import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("privacy notice: household sharing", () => {
  it("is described only when the sync route is served, never on the free site (R0)", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const { syncLive } = await import("../lib/legal");
    expect(syncLive(undefined, undefined)).toBe(false);
    expect(syncLive("1", undefined)).toBe(true);
    expect(syncLive("1", "r0")).toBe(false);
    const html = renderToStaticMarkup(<Page />);
    expect(html).not.toContain("household-sharing");
    expect(html).not.toContain("The one exception is the household plan");
  });
  it("is built on each request, so it always matches the running site's switches", () => {
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain('export const dynamic = "force-dynamic";');
  });
  it("says what is stored and seen, who can do what, what leaving does, and why", async () => {
    vi.stubEnv("LAUNCH_ALL", "1");
    const { default: Page } = await import("../app/privacy/page");
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain('id="household-sharing"');
    for (const words of [
      "We cannot read the plan", "We can see which accounts share a household", "which account made it", "when it was used",
      "deleted when the household key changes", "deleted with your account", "can see and change the whole shared plan",
      "there is no administrator", "before anyone approves you", "We send no email when someone leaves",
      "stays on our server and on their devices", "while offline", "no approved browsers left is deleted",
      "part of our contract", "legitimate interest", "use the member library", "The one exception is the household plan",
      "the locked household plan and the sharing details above", "We cannot read or export a shared household plan",
    ]) expect(html).toContain(words.replace(/'/g, "&#x27;"));
  });
});
