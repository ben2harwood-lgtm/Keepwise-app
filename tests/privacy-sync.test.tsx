import React from "react";
import { describe, expect, it, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { pendingOpen } from "./helpers/switch-state";
// Describes the legal pages as they will be once the sharing pull request lifts the hold (lib/sync/held.ts).
vi.mock("../lib/sync/held", () => ({ sharingHeld: () => false }));
const ran = vi.hoisted(() => ({ recently: true }));
vi.mock("../lib/billing/retention-run", async () => ({ deletionRuns: async () => ran.recently && (await import("../lib/legal")).retentionRunning() }));

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
/** /api/sync on the launch list (lib/launch.ts LAUNCH_PENDING): sharing is live in an ordinary r1 build. */
const SYNC_OPEN = pendingOpen("/api/sync");

describe("privacy notice: household sharing", () => {
  it("is described only when the sync route is served, never on the free site (R0)", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const { syncLive, syncPaused } = await import("../lib/sync/switch");
    // The ordinary build follows /api/sync's LAUNCH_PENDING line (SYNC_OPEN).
    expect(syncLive(undefined, undefined, undefined)).toBe(SYNC_OPEN);
    expect(syncLive("1", undefined, undefined)).toBe(true);
    expect(syncLive("1", "r0", undefined)).toBe(false);
    expect(syncLive("1", undefined, "1")).toBe(false);
    expect(syncPaused("1", undefined, undefined, undefined)).toBe(!SYNC_OPEN);
    // The pause wins over the launch list (Astra roll-93 Q01 J01-7): sharing is never live while it is set.
    expect(syncPaused("1", "1", undefined, undefined)).toBe(true);
    expect(syncLive("1", undefined, undefined, "1")).toBe(false);
    expect(syncPaused("1", undefined, "r0", undefined)).toBe(false);
    expect(syncPaused("1", undefined, undefined, "1")).toBe(false);
    expect(syncPaused(undefined, undefined, undefined, undefined)).toBe(false);
    const html = renderToStaticMarkup(await Page());
    // Closed, not a word of it; open, the section once, saying what we can and can't see (as with LAUNCH_ALL below).
    if (!SYNC_OPEN) {
      expect(html).not.toContain("household-sharing");
      expect(html).not.toContain("The one exception is the household plan");
    } else {
      expect(html.match(/id="household-sharing"/g)).toHaveLength(1);
      for (const words of ["We cannot read the plan", "We can see which accounts share a household", "there is no administrator"]) expect(html).toContain(words);
      expect(html).not.toContain("The one exception is the household plan");
      expect(html).not.toContain("Sharing is paused");
    }
  });
  it("is built on each request, so it always matches the running site's switches", () => {
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain('export const dynamic = "force-dynamic";');
  });
  it("says what is stored and seen, who can do what, what leaving does, and why", async () => {
    vi.stubEnv("LAUNCH_ALL", "1");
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
      [{}, SYNC_OPEN, false],
      [{ LAUNCH_ALL: "1", KEEPWISE_PREVIEW: "1" }, false, false],
      [{ SYNC_PAUSED: "1", KEEPWISE_PREVIEW: "1" }, false, false],
      [{ LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r0" }, false, false],
      [{ SYNC_PAUSED: "1", KEEPWISE_RELEASE: "r0" }, false, false],
      [{ KEEPWISE_STUDY: "1" }, SYNC_OPEN, false],
      [{ KEEPWISE_STUDY: "1", LAUNCH_ALL: "1" }, true, false],
      // Paused applies only while sharing isn't live: once /api/sync is open, live wins.
      [{ SYNC_PAUSED: "1" }, true, !SYNC_OPEN],
      [{ LAUNCH_ALL: "1" }, true, false],
    ];
    const SWITCHES = ["LAUNCH_ALL", "KEEPWISE_PREVIEW", "KEEPWISE_RELEASE", "KEEPWISE_STUDY", "SYNC_PAUSED"];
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
      vi.stubEnv("RETENTION_TIMER_SECRET", "x".repeat(32)); vi.stubEnv("RETENTION_ERASE", erase);
      const { default: Page } = await import("../app/privacy/page");
      const html = renderToStaticMarkup(await Page());
      expect(html.includes("We remove these unused sign-in records automatically"), erase).toBe(running);
      expect(html.includes("we delete your account 24 months after the latest of these dates"), erase).toBe(running);
      expect(html.includes("Automatic deletion is not running yet."), erase).toBe(!running);
      expect(html.includes("we plan to delete your account 24 months after the latest of these dates"), erase).toBe(!running);
      expect(html).toContain("We still wait at least 24 months after any household cover ends.");
    }
    // Switched on, but no run has finished in the last day (Astra Q03 J01-9).
    ran.recently = false;
    try {
      const { default: Page } = await import("../app/privacy/page");
      expect(renderToStaticMarkup(await Page())).toContain("Automatic deletion is not running yet.");
    } finally { ran.recently = true; }
  });
  it("states the retention rule (household cover, last sign-in, accounts with no membership of their own), on or off", async () => {
    const { default: Page } = await import("../app/privacy/page");
    const html = renderToStaticMarkup(await Page()).replace(/&#x27;/g, "'");
    expect(html).toContain("your account while your own membership or a household membership covers you.");
    for (const date of ["the end of your own membership, including a free year;", "your last sign-in;", "the end of any household membership that covered you."]) expect(html).toContain(`<li>${date}</li>`);
    expect(html).toContain("we use the date you created your account or last signed in, whichever came later");
    expect(html).not.toContain("membership you paid for (contract). To keep payment records the tax rules require (legal obligation). To keep the site secure (legitimate interests). For an adult");
  });
});
