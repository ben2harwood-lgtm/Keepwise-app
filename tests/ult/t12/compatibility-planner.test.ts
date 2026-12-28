import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import { parseBackup, parseMember, emptyBackup } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";
import chromePolicy from "../../../content/sources/compatibility-planner/t12-chromeos-update-policy.json";
import chromeSchedule from "../../../content/sources/compatibility-planner/t12-chromeos-update-schedule.json";
import extendedSupport from "../../../content/sources/compatibility-planner/t12-chromeos-extended-updates.json";
import extendedHelp from "../../../content/sources/compatibility-planner/t12-chromebook-extended-updates-help.json";
import familyLink from "../../../content/sources/compatibility-planner/t12-google-family-link.json";
import router from "../../../content/sources/compatibility-planner/t12-cloudflare-router.json";
import resolver from "../../../content/sources/compatibility-planner/t12-cloudflare-resolver.json";
import { accountFit, comparePlans, parsePounds, routerFit, updateSchedule } from "../../../features/compatibility-planner/logic";
import { manifest } from "../../../features/compatibility-planner/manifest";
import { previewSources } from "../../../features/compatibility-planner/preview-sources";
import { emptyPlanner, newDevice, readSlice, type Device } from "../../../features/compatibility-planner/state";
import { Comparison } from "../../../features/compatibility-planner/ui/planner";
import { models } from "../../../features/compatibility-planner/models";

const day = "2026-12-28";
const device: Device = {
  slot: "first", model: "cp514-1h", version: "71-or-later", profile: "supervised", network: "home", router: "available",
};
const schema: MemberSchema = {
  lessonKeys: [], tools: [], practice: [], phoneStepKeys: [], sliceReaders: { [manifest.slug]: readSlice },
};

describe("compatibility and update schedule", () => {
  it("keeps similarly named Chromebook support dates attached to exact codes", () => {
    expect(updateSchedule("cp514-1h", day)).toMatchObject({ month: "2031-06", state: "listed" });
    expect(updateSchedule("cp514-3h", day)).toMatchObject({ month: "2032-06", state: "listed" });
    expect(updateSchedule("d651n", day)).toMatchObject({ month: "2023-08", state: "passed" });
    expect(updateSchedule("cp311-1h", "2027-01-01")).toMatchObject({ month: "2027-06", state: "approaching", requiresOptIn: true });
    expect(updateSchedule("other-chromebook", day)).toMatchObject({ month: null, state: "unknown" });
    expect(updateSchedule("cp514-1h", "2027-03-29")).toMatchObject({ month: null, state: "unknown" });
  });

  it("requires both supported ChromeOS and a supervised profile for a documented fit", () => {
    expect(accountFit(device, day)).toBe("documented-fit");
    expect(accountFit({ ...device, version: "before-71" }, day)).toBe("out-of-scope");
    expect(accountFit({ ...device, profile: "personal" }, day)).toBe("out-of-scope");
    expect(accountFit({ ...device, profile: "managed" }, day)).toBe("unknown");
    expect(accountFit({ ...device, version: "unknown" }, day)).toBe("unknown");
    expect(accountFit({ ...device, model: "other" }, day)).toBe("unknown");
    expect(accountFit(device, "2027-03-29")).toBe("unknown");
  });

  it("distinguishes home-only, outside-scope and unknown network paths", () => {
    expect(routerFit(device, day)).toBe("documented-fit");
    expect(routerFit({ ...device, network: "mixed" }, day)).toBe("home-only");
    expect(routerFit({ ...device, network: "away" }, day)).toBe("out-of-scope");
    expect(routerFit({ ...device, router: "unavailable" }, day)).toBe("out-of-scope");
    expect(routerFit({ ...device, router: "unknown" }, day)).toBe("unknown");
    expect(routerFit(device, "2027-03-29")).toBe("unknown");
  });

  it("shows the built-in route, retains unknown costs, and flags only reported overlap", () => {
    const planner = {
      ...emptyPlanner, devices: [device], subscription: "category" as const,
      costs: { day, routerUpfront: null, subscriptionMonthly: 501, limitAnnual: 6000 },
    };
    const result = comparePlans(planner, day);
    expect(result.options).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: "built-in", annual: 0, overBudget: false }),
      expect.objectContaining({ id: "home-dns", annual: null, overBudget: null }),
      expect.objectContaining({ id: "existing", annual: 6012, overBudget: true }),
    ]));
    expect(result.overlap).toEqual({ account: false, category: true });
    expect(comparePlans({ ...planner, goal: "approved" }, day).overlap.category).toBe(false);
    expect(comparePlans({ ...planner, subscription: "unknown" }, day).overlap.category).toBe(false);
    expect(comparePlans({ ...planner, subscription: "none" }, day).options.some(({ id }) => id === "existing")).toBe(false);
  });

  it("converts estimates to integer pence without treating absent or malformed costs as zero", () => {
    expect(["0", "9.9", "20.04", "99999.99", " "].map(parsePounds)).toEqual([0, 990, 2004, 9_999_999, null]);
    expect(["-2", "9.009", "100000", "1e3", "abc"].every((value) => parsePounds(value) === undefined)).toBe(true);
  });
});

describe("planner draft and household storage boundary", () => {
  it("round-trips the feature slice through the common household backup reader", () => {
    const backup = emptyBackup(schema);
    const planner = { ...emptyPlanner, devices: [device, newDevice("second")] };
    const member = { ...backup.member, version: 2, slices: { [manifest.slug]: planner } };
    expect(parseBackup({ ...backup, member }, schema)?.member).toEqual(member);
    expect(parseMember({ version: 1, lessons: {}, tools: {}, practice: {} }, schema)).toMatchObject({ version: 2, slices: {} });
  });

  it("rejects free text, duplicate device slots, impossible dates and price fragments", () => {
    expect(readSlice({ ...emptyPlanner, devices: [{ ...device, owner: "unpermitted" }] })).toBeNull();
    expect(readSlice({ ...emptyPlanner, devices: [{ ...device, model: "unsupported-model-id" }] })).toBeNull();
    expect(readSlice({ ...emptyPlanner, devices: [device, device] })).toBeNull();
    expect(readSlice({ ...emptyPlanner, costs: { day: "2026-11-31", routerUpfront: null, subscriptionMonthly: null, limitAnnual: 0 } })).toBeNull();
    expect(readSlice({ ...emptyPlanner, costs: { day, routerUpfront: 1.01, subscriptionMonthly: null, limitAnnual: 0 } })).toBeNull();
  });

  it("registers the dark screen and keeps each applicable source in draft without a reviewer", () => {
    const sources = [chromePolicy, chromeSchedule, extendedSupport, extendedHelp, familyLink, router, resolver];
    expect(parseCapabilityManifest(manifest)).toMatchObject({ reviewStatus: "draft", release: "dark" });
    expect(sources.map((source) => parseSourceRecord(source)?.id)).toEqual(manifest.sourceIds);
    for (const { title: _title, ...reference } of previewSources) {
      expect(sources.find(({ id }) => id === reference.id)).toMatchObject(reference);
    }
    expect(sources.every(({ status, review }) => status === "draft" && review === null)).toBe(true);
  });
});

describe("planner page (21 Dec review fixes)", () => {
  it("shows no costed options before a device is added", () => {
    const empty = renderToStaticMarkup(createElement(Comparison, { planner: emptyPlanner, day }));
    expect(empty).toContain("Add a device to see how these options apply.");
    expect(empty).not.toContain("First-year estimate");
    const one = renderToStaticMarkup(createElement(Comparison, { planner: { ...emptyPlanner, devices: [device] }, day }));
    expect(one).toContain("First-year estimate");
    expect(one).toContain("First device: Acer Chromebook Spin 514 (CP514-1H, CP514-1HH, CP514-1W, CP514-1WH)");
  });

  it("names every model code Google lists in each row, and says the title's real scope", () => {
    expect(models["cp311-1h"].label).toContain("CP311-1HN");
    expect(manifest.title).toBe("Chromebook updates and filter planner");
    expect(manifest.limitations.join(" ")).toContain("four Acer Chromebook model families");
  });

  it("says a family can opt in on the device, that it can't be undone, and what it removes", () => {
    expect(extendedHelp.supportingSection).toContain("under About ChromeOS");
    expect(extendedHelp.supportingSection).toContain("can't be reversed");
    expect(extendedSupport.supportingSection).toContain("school and work Chromebooks");
  });
});
