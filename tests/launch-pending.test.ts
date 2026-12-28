import { describe, expect, it } from "vitest";
import { capabilityVisible } from "../features/_shell/catalogue";
import { manifest as aiApps } from "../features/ai-apps-compared/manifest";
import { manifest as cleanUp } from "../features/clean-up-whats-public/manifest";
import { manifest as monitoringApps } from "../features/monitoring-apps/manifest";
import { manifest as somethingHappened } from "../features/something-happened/manifest";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { isLaunchPath, LAUNCH_PENDING } from "../lib/launch";
import { sharingHeld } from "../lib/sync/held";

/** A session answers "not found" until its page shows the draft. */
const sessionOpen = async (id: string) => {
  const page = id === "the-voice-and-the-ask" ? await import("../app/course/the-voice-and-the-ask/page") : await import("../app/course/[session]/page");
  const show = page.default as (props: { params: Promise<{ session: string }> }) => unknown;
  return Promise.resolve().then(() => show({ params: Promise.resolve({ session: id }) })).then(() => true, () => false);
};

describe("the launch list and the features open together", () => {
  it("names every page that still waits", () => expect(Object.keys(LAUNCH_PENDING).sort()).toEqual([
    "/api/sync", "/course", ...[aiApps, cleanUp, monitoringApps, somethingHappened].map(({ slug }) => `/library/x/${slug}`)].sort()));

  it("lists a page exactly when it is switched on", () => {
    for (const [path, on] of Object.entries(LAUNCH_PENDING)) expect(isLaunchPath(path), path).toBe(on);
  });

  it.each([aiApps, cleanUp, monitoringApps, somethingHappened])("$slug: the page and its manifest agree", feature =>
    expect(LAUNCH_PENDING[`/library/x/${feature.slug}`]).toBe(capabilityVisible(feature, false)));

  it("sharing: the address and its hold agree", () => expect(LAUNCH_PENDING["/api/sync"]).toBe(!sharingHeld()));

  it("the course: its address and every session agree", async () => {
    for (const { id } of COURSE_SESSIONS) expect(await sessionOpen(id), id).toBe(LAUNCH_PENDING["/course"]);
  });
});
