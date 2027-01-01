// Run only by scripts/release-ready.mjs, in the environment the live build uses. It fails until everything is ready.
import { NOTICE_ADDITIONS } from "../../lib/privacy-app-words";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { icoRegistration } from "../../components/TrustNotes";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { manifest as aiApps } from "../../features/ai-apps-compared/manifest";
import { manifest as cleanUp } from "../../features/clean-up-whats-public/manifest";
import { manifest as monitoringApps } from "../../features/monitoring-apps/manifest";
import { manifest as somethingHappened } from "../../features/something-happened/manifest";
import { SUBSCRIPTION_BILLING_READY } from "../../lib/account-release.mjs";
import { ACTIVITY_KEYS } from "../../lib/academy/progress";
import { screenApproved } from "../../lib/changes/published";
import { KEEP_ANSWERS } from "../../lib/first-phone/keep-switch";
import { deletionEmailApproved } from "../../lib/billing/deletion-email";
import { dashboardApprovals } from "../../lib/household/approval.mjs";
import { PLAN_REMINDERS } from "../../lib/household/reminders-switch";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { FRESHNESS_OPEN, GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { legal, noticeReadyToOpen, retentionRunning } from "../../lib/legal";
import { launchHolds } from "../../lib/opening-holds";
import { servedPath } from "../../lib/release";
import { sharingHeld } from "../../lib/sync/held";
import { claimSignedOff } from "../../lib/trust/claims";
import { missingSettings } from "./launch-settings";

describe("the one full launch", () => {
  it("has every correction and every new piece of urgent help switched on", () => expect(launchHolds()).toEqual([]));

  it("has every launch feature switched on", async () => {
    const open = dashboardApprovals().split(",");
    const groups = [...readFileSync("lib/household/approval.mjs", "utf8").split("export function dashboardApprovals")[0].matchAll(/"([a-z][\w-]*)": \[\[/g)].map(([, name]) => name);
    expect(groups.length).toBeGreaterThan(30);
    // What other adults see is approved with sharing itself, after the launch.
    const waiting = groups.filter(group => !open.includes(group) && !(group === "sharing-details" && sharingHeld())).map(group => `dashboard: ${group}`);
    const switches = { "family updates": screenApproved(), "offline pages in the apps (KEEPWISE_APP_OFFLINE=1)": process.env.KEEPWISE_APP_OFFLINE === "1",
      "Keep my answers on this device": KEEP_ANSWERS, "guide check dates": GUIDE_CHECK_DATES_OPEN,
      "the page of guide check dates": FRESHNESS_OPEN, "plan reminders": PLAN_REMINDERS, "buying (Ben's paid release decision)": SUBSCRIPTION_BILLING_READY,
      "the family course": !!servedPath("/course"), "all of the course's practice tools (NEXT_PUBLIC_COURSE_FULL=1)": process.env.NEXT_PUBLIC_COURSE_FULL === "1",
      "the academy": !!servedPath("/library/academy") };
    // On in its own file, and on the list of pages this release serves.
    for (const feature of [somethingHappened, aiApps, monitoringApps, cleanUp]) {
      if (!capabilityVisible(feature, false)) waiting.push(feature.title);
      if (!servedPath(`/library/x/${feature.slug}`)) waiting.push(`${feature.title}: its page isn't on the launch list (lib/launch.ts)`);
    }
    // A course session answers "not found" until its page shows the draft, even once its address is served.
    for (const { id } of COURSE_SESSIONS) {
      const page = await import(id === "the-voice-and-the-ask" ? "../../app/course/the-voice-and-the-ask/page" : "../../app/course/[session]/page");
      const shown = await Promise.resolve().then(() => page.default({ params: Promise.resolve({ session: id }) })).then(() => true, () => false);
      if (!shown || !servedPath(`/course/${id}`)) waiting.push(`course session: ${id}`);
    }
    const closed = ACTIVITY_KEYS.filter(key => !servedPath(`/library/academy/${key}`));
    if (closed.length) waiting.push(`academy lessons: ${closed.length} of ${ACTIVITY_KEYS.length} closed`);
    expect([...waiting, ...Object.entries(switches).filter(([, on]) => !on).map(([name]) => name)]).toEqual([]);
  });

  it("has the settings that sign-in, deleting an account, emails and buying need", () => expect(missingSettings(), "missing or wrong").toEqual([]));

  it("tells people about the cookie every sign-in sets", () => expect(claimSignedOff("CLM-400-114"), "CLM-400-114 is not approved").toBe(true));

  // No email goes until its own words and the words on the screen are both approved (lib/billing/deletion-email.ts; roll-115, membership).
  it("tells people when a deletion our timer carried out is done", () => expect(deletionEmailApproved(), "CLM-400-353 or CLM-400-368 is not approved").toBe(true));

  // Clear everything on the household page can show either one, whatever is switched on (roll-157 E508).
  it.each(["CLM-9868", "CLM-424-452"])("tells people when a Something's happened record may not have been cleared (%s)", (id) => expect(claimSignedOff(id), `${id} is not approved`).toBe(true));

  it("warns what clearing site data takes with it", () => expect(claimSignedOff("CLM-400-122"), "CLM-400-122 is not approved").toBe(true));

  // Changed answers are kept only by "Save these answers instead", which shows with the first line. The second says when a save was refused.
  it.each(["CLM-400-068", "CLM-400-110"])("lets people keep changed first-phone answers (%s)", (id) => expect(claimSignedOff(id), `${id} is not approved`).toBe(true));

  it("shows every line the outside check asked the privacy notice to add", () => {
    // The sharing lines can't show until sharing opens, after the launch (AFTER_LAUNCH_HOLDS).
    const launch = Object.entries(NOTICE_ADDITIONS).filter(([name]) => !(sharingHeld() && name.startsWith("sharing")));
    expect(launch.map(([, { id }]) => id).filter(id => !claimSignedOff(id)), "not approved").toEqual([]);
  });

  it("shows a finished privacy notice, with the postal address people can complain to", () => {
    // Every version of the complaints line points to the address, so an email alone isn't enough.
    expect(legal.address, "no postal address").not.toBe("to be confirmed");
    expect(retentionRunning(), "automatic deletion is off: set RETENTION_ERASE=1 and RETENTION_TIMER_SECRET as on the Worker").toBe(true);
    expect(noticeReadyToOpen(!!icoRegistration(legal.icoNumber, legal.name)), "the notice is still a draft").toBe(true);
  });
});
