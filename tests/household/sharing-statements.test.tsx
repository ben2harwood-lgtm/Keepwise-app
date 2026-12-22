/**
 * The household page's sharing statements, state by state (Gemini's check of 22 Dec 2026:
 * /mnt/project-files/gemini-household-sharing-2026-12-22.md; the table: /mnt/project-files/dashboard/wording/household-sharing-states.md).
 * Site: live (sharing on), paused (only leaving works: SYNC_PAUSED=1 or the notice wording lapsed), off.
 * Browser: not in a household, sharing, can't tell, cleared here while sharing, still holding keys while the site isn't live.
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider, type PageFlags } from "../../components/household/viewer";
import { firstMap } from "../../lib/household/state";

const day = "2026-12-22";
const map = firstMap("11-12", ["iphone"], null, day);
const read = (file: string) => readFileSync(file, "utf8");
const text = (flags: Partial<PageFlags>) => render(<ViewerProvider viewer={null} flags={{ syncOn: false, shared: false, corrections: false, ...flags }}>
  <MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} />
</ViewerProvider>).replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'");

const store = new Map<string, string>();
beforeEach(() => {
  vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: () => undefined },
    dispatchEvent: () => true, addEventListener: () => undefined, removeEventListener: () => undefined, location: { hash: "" } });
});
afterEach(() => { vi.unstubAllGlobals(); store.clear(); });

describe("household page, summary line and record, by state", () => {
  it("H1 live or not, browser not in a household: only the household plan is promised local", () => {
    for (const syncOn of [true, false]) {
      const page = text({ syncOn });
      expect(page).toContain("Kept in this browser only. Your household plan isn’t sent to KeepWise.");
      expect(page).not.toContain("Nothing on this page is sent");
      expect(page).toContain("What was marked done and decided on this plan");
    }
  });
  it("H2 live, sharing: says it is sent, and the record is the shared plan's", () => {
    const page = text({ syncOn: true, shared: true });
    expect(page).toContain("Changes here are sent end-to-end encrypted");
    expect(page).toContain("What was marked done and decided on the shared plan");
  });
  it("H3 live, can't tell: never promises local-only", () => {
    const page = text({ syncOn: true, unknownHere: true });
    expect(page).toContain("We can’t confirm yet whether this browser shares the household plan");
    expect(page).not.toContain("Kept in this browser only");
  });
  it("H5 site paused or off, browser holds keys: says sharing isn't on, may be sent later, and how to stop here", () => {
    const page = text({ pausedHere: true });
    expect(page).toContain("Household sharing isn’t on right now, so nothing is sent. This browser still holds sharing keys: if sharing comes back on, changes you make here may be sent to the other adults. To stop that, use the Sharing page.");
    // The account page lists "Leave shared households" only sometimes (paused, and the server lists a browser).
    expect(page).not.toContain("your account page");
    expect(page).toContain("What was marked done and decided on the shared plan");
  });
  it("H6 the Sharing page offers Stop sharing whenever sharing isn't live, paused or off", () => {
    expect(read("app/library/household/sharing/page.tsx")).toMatch(/site === "live" \? <SharingApp[\s\S]*: <SharingOff baseSchema=\{getMemberSchema\(\)\} site=\{site\} \/>/);
    expect(read("components/household/HouseholdApp.tsx")).toContain("const pausedHere = !syncOn && here.shared;");
  });
});

describe("household page, other screens and messages", () => {
  const app = read("components/household/HouseholdApp.tsx");
  const home = read("components/household/MapHome.tsx");
  it("H7 clearing the map: everything is an attempt, and the server copy isn't promised either way", () => {
    expect(home).toContain("clearing the map here also tries to stop sharing on this browser:");
    expect(home).toContain("<li>This browser tries to delete its sharing keys first. Without them it can’t read or send anything new. A message afterwards says whether that worked.</li>");
    expect(home).toContain('"No one is emailed. If our server takes this browser off the household list, the other adults will see it go the next time their screen checks."');
    expect(home).toContain('"No one is emailed. Sharing isn’t on right now, so the other adults can’t see the household list until it comes back on."');
    expect(home).toContain("<li>If the keys are deleted, this browser then tries to remove the map, its done marks and programme progress. Other adults’ copies stay.</li>");
    // The message afterwards reports each part (stopReport), including a failed key delete.
    expect(app).toContain("This browser’s keys couldn’t be deleted");
    expect(app).toContain("We couldn’t confirm that this browser is off the household list");
  });
  it("H8 waiting for the plan (joined or restored): doesn't claim an adult still has to let it in, nor that it can arrive while sharing isn't on", () => {
    expect(app).toContain("This browser is waiting for the shared household plan. If you’ve just asked to join, an adult in the household needs to let it in");
    expect(app).toContain("{!syncOn ? <>Sharing isn’t on right now, so the household plan can’t arrive here. To stop sharing on this browser, use the");
  });
  it("H9 plan cleared here, site not live: stopping is offered without promising the list changes", () => {
    expect(app).toContain("Sharing isn’t on right now, but this browser still holds sharing keys. Stop sharing on this browser before you start a new map");
    expect(app).not.toContain("Leave the household on this browser");
    expect(app).toContain('const plan = !clearPlan ? "Nothing else was removed from this browser."');
    // A browser cleared here while sharing isn't live gets this screen too, not "still shares".
    expect(app).toContain('{shared || (clearedHere && syncOn) ? "This browser still shares the household plan');
  });
  it("H9b sharing switched off: stopping can't take this browser off the list, says so, and offers no retry (both pages)", () => {
    expect(app).toContain('const off = !syncOn && !syncPaused;');
    expect(app).toContain('setUnlisted(!off && result.local');
    expect(app).toContain('off && result.server === "failed" ? "Sharing is switched off, so this browser can’t be taken off the household list now."');
    const sharing = read("components/sync/SharingApp.tsx");
    expect(sharing).toContain('const unreached = !off && result.server === "failed";');
    expect(sharing).toContain('<StopReport result={stopped} busy={busy} onRetry={retry} site={site} />');
  });
  it("H10 saved while keys are held and the site isn't live: may be sent later, stop on the Sharing page", () => {
    expect(app).toContain("Saved in this browser. Sharing isn’t on right now, but this browser still holds sharing keys: if sharing comes back on, this change may be sent to the other adults. Stop sharing on the Sharing page first if you don’t want that.");
  });
  it("H11 retrying the leave mentions signing in", () => {
    expect(app).toContain("Try again when you’re online and signed in, or ask another adult to remove this browser.");
  });
  it("H12 who does what: choosing someone, not a name, and nothing is hidden", () => {
    const who = read("components/household/WhoDoesWhat.tsx");
    expect(who).toContain("Agree who takes each action, then choose them on it. Choosing someone doesn’t hide anything on the plan.");
    expect(who).toContain("Nothing marked yet. Most actions you mark done, and who’s doing them, show here.");
  });
});

describe("the sync line (shown only while sharing is live)", () => {
  const sync = read("components/sync/HouseholdSync.tsx");
  it("S1 a stop in another tab, a paused server or an unreadable plan never says “sharing is still on”", async () => {
    const { householdLine } = await import("../../lib/sync/problems");
    expect(householdLine("not_sharing")).toBe("Sharing was stopped on this browser, or was being stopped, while this ran, so it didn’t finish. Check the Sharing page. ");
    expect(householdLine("sync_paused")).toBe("Household sharing isn’t on right now. Your changes are kept in this browser. ");
    expect(householdLine("record_rejected")).toContain("The shared plan couldn’t be read here, so this browser didn’t use it.");
    // A stop in another window: the line looks at this browser again instead of saying a sync failed.
    expect(sync).toContain('code === "not_sharing" && !(await loadDevice()');
    expect(sync).toContain("new BroadcastChannel(RECORD_CHANNEL)");
  });
  it("S2 held child details while their list isn't shown: no network claim", async () => {
    const { householdLine } = await import("../../lib/sync/problems");
    expect(householdLine("new_details")).toBe("Some child details on this browser can’t be shared yet, so this browser holds them back. Your changes are kept in this browser. ");
  });
  it("S3 anything else: promises only to try", async () => {
    const { householdLine } = await import("../../lib/sync/problems");
    // A reply may have been lost after the changes were stored: never “weren’t sent”, never “couldn’t reach”.
    expect(householdLine("something_new")).toBe("We couldn’t confirm the last sync, so your changes may or may not have reached the other adults. They are kept in this browser, and if it’s still sharing it will check again next time. ");
    expect(sync).not.toContain("Sharing is still on: your changes are kept here and will be sent next time.");
  });
});

it("never says “you did this” for a change on a plan another adult may have marked", () => {
  const state = read("components/household/ActionState.tsx");
  expect(state).not.toContain("Since you did this");
  expect(state).toContain("Since this was done, we withdrew the guide");
});
