import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe("privacy notice: household sharing", () => {
  it("is described only when the sync route is served, never on the free site (R0)", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const { syncLive, syncPaused } = await import("../lib/sync/switch");
    expect(syncLive(undefined, undefined, undefined)).toBe(false);
    // Never before the notice wording (what other adults see about each child) is approved.
    expect(syncLive("1", undefined, undefined)).toBe(false);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
    expect(syncLive("1", undefined, undefined)).toBe(true);
    expect(syncLive("1", "r0", undefined)).toBe(false);
    expect(syncLive("1", undefined, "1")).toBe(false);
    expect(syncPaused("1", undefined, undefined, undefined)).toBe(true);
    expect(syncPaused("1", "1", undefined, undefined)).toBe(false);
    expect(syncPaused("1", undefined, "r0", undefined)).toBe(false);
    expect(syncPaused("1", undefined, undefined, "1")).toBe(false);
    expect(syncPaused(undefined, undefined, undefined, undefined)).toBe(false);
    vi.unstubAllEnvs();
    // On the launch list but the notice wording lapsed (withdrawn, expired, being reworded): paused, so anyone can leave.
    expect(syncPaused(undefined, "1", undefined, undefined)).toBe(true);
    expect(syncPaused(undefined, "1", "r0", undefined)).toBe(false);
    const html = renderToStaticMarkup(await Page());
    expect(html).not.toContain("household-sharing");
    expect(html).not.toContain("The one exception is the household plan");
  });
  it("is built on each request, so it always matches the running site's switches", () => {
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain('export const dynamic = "force-dynamic";');
  });
  it("says what is stored and seen, who can do what, what leaving does, and why", async () => {
    vi.stubEnv("LAUNCH_ALL", "1"); vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "notice,sharing-details");
    const { default: Page } = await import("../app/privacy/page");
    const html = renderToStaticMarkup(await Page());
    expect(html).toContain('id="household-sharing"');
    for (const words of [
      "We cannot read the plan", "We can see which accounts share a household", "which account made it", "when it was used",
      "deleted when the household key changes", "deleted with your account", "can see and change the whole shared plan",
      "there is no administrator", "before anyone approves you", "We send no email when someone leaves",
      "stays on our server and on their devices", "it tries to delete its keys", "Another open tab of this site can stop",
      "Deleting your account clears the plan and its keys only from the browser you delete it in", "asking us to delete your account by email clears nothing on this one", "sent to us locked", "no approved browsers left is deleted",
      "part of our contract", "legitimate interest", "use the member library",
      "the locked household plan and the sharing details above", "We cannot read or export a shared household plan",
      "the browser stays listed there until you retry from that screen",
      "when a new invitation is made after it has expired or been used", "no longer records who made it",
      "joins a member's household without paying, the reasons are set out under household sharing above",
    ]) expect(html).toContain(words.replace(/'/g, "&#x27;"));
    expect(html).not.toContain("our server copy is updated the next time");
  });
  it("matches the API in default, preview, study, paused and R0 builds, for both legal pages", async () => {
    const cases: Array<[Record<string, string>, boolean, boolean]> = [
      [{}, false, false],
      [{ LAUNCH_ALL: "1", KEEPWISE_PREVIEW: "1" }, false, false],
      [{ SYNC_PAUSED: "1", KEEPWISE_PREVIEW: "1" }, false, false],
      [{ LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r0" }, false, false],
      [{ SYNC_PAUSED: "1", KEEPWISE_RELEASE: "r0" }, false, false],
      [{ KEEPWISE_STUDY: "1" }, false, false],
      [{ KEEPWISE_STUDY: "1", LAUNCH_ALL: "1", KEEPWISE_DASHBOARD_COPY: "notice,sharing-details" }, true, false],
      [{ SYNC_PAUSED: "1" }, true, true],
      [{ LAUNCH_ALL: "1", KEEPWISE_DASHBOARD_COPY: "notice,sharing-details" }, true, false],
      // On the launch list without the notice wording approved: sharing is paused, so people can still leave and the
      // pages still say what we hold.
      [{ LAUNCH_ALL: "1" }, true, true],
    ];
    const SWITCHES = ["LAUNCH_ALL", "KEEPWISE_PREVIEW", "KEEPWISE_RELEASE", "KEEPWISE_STUDY", "SYNC_PAUSED", "KEEPWISE_DASHBOARD_COPY"];
    for (const [env, shown, paused] of cases) {
      vi.resetModules(); vi.unstubAllEnvs();
      // Every switch is set explicitly, so nothing in the runner's environment leaks in.
      for (const k of SWITCHES) vi.stubEnv(k, env[k] ?? "");
      const { default: Privacy } = await import("../app/privacy/page");
      const { default: Terms } = await import("../app/terms/page");
      const privacy = renderToStaticMarkup(await Privacy());
      const terms = renderToStaticMarkup(await Terms());
      expect(privacy.includes('id="household-sharing"'), JSON.stringify(env)).toBe(shown);
      expect(privacy.includes("Sharing is paused"), JSON.stringify(env)).toBe(paused);
      expect(terms.includes("unless you choose to share your household plan"), JSON.stringify(env)).toBe(shown);
    }
  });
  it("says automatic deletion is not running until erasing is switched on (secret AND RETENTION_ERASE=1), as rendered", async () => {
    const { retentionRunning } = await import("../lib/legal");
    expect(retentionRunning(undefined, "1")).toBe(false);
    expect(retentionRunning("short", "1")).toBe(false);
    expect(retentionRunning("x".repeat(32), undefined)).toBe(false);
    expect(retentionRunning("x".repeat(32), "1")).toBe(true);
    for (const [erase, running] of [["", false], ["1", true]] as const) {
      vi.resetModules(); vi.unstubAllEnvs();
      vi.stubEnv("RETENTION_JOB_SECRET", "x".repeat(32)); vi.stubEnv("RETENTION_ERASE", erase);
      const { default: Page } = await import("../app/privacy/page");
      const html = renderToStaticMarkup(await Page());
      expect(html.includes("This runs automatically once a month."), erase).toBe(running);
      expect(html.includes("That is not running yet"), erase).toBe(!running);
      expect(html).toContain("we keep the date it ended and wait at least 24 months from then too");
    }
  });
  it("states the retention rule (household cover, last sign-in, accounts with no membership of their own), on or off", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const html = renderToStaticMarkup(await Page()).replace(/&#x27;/g, "'");
    expect(html).toContain("never while a membership, your own or your household's, covers you");
    expect(html).toContain("24 months after your membership ends or after your last sign-in, whichever is later");
    expect(html).toContain("24 months after it was made or last signed in to, whichever is later");
    expect(html).not.toContain("membership you paid for (contract). To keep payment records the tax rules require (legal obligation). To keep the site secure (legitimate interests). For an adult");
  });
});
