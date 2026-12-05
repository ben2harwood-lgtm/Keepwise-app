import { EMPTY_PROGRESS } from "../../../lib/first-phone/progress";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseBackup, parseMember } from "../../../lib/member/state";
import type { MemberSchema } from "../../../lib/member/types";
import { example } from "../../../features/recovery-map/logic/example";
import { findCycles, previewRemoval, simulateLoss, singlePoints } from "../../../features/recovery-map/logic/simulate";
import { manifest } from "../../../features/recovery-map/manifest";
import { emptyMap, readSlice, type RecoveryMap } from "../../../features/recovery-map/state";

const memberSchema: MemberSchema = {
  lessonKeys: [], tools: [], practice: [], phoneStepKeys: [], sliceReaders: { "recovery-map": readSlice },
};
const legacy = { version: 1, lessons: {}, tools: {}, practice: {} };

describe("local recovery map", () => {
  it("registers the adult preview dark and keeps fictional defaults outside saved state", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ reviewStatus: "draft", release: "dark", requiredPermissions: [] });
    expect(parseMember(legacy, memberSchema)).toEqual({ ...legacy, version: 2, slices: {} });
    expect(readSlice(example)).toEqual(example);
  });

  it("exposes the role-labelled cycle while retaining the independent, two-requirement fallback", () => {
    expect(findCycles(example)).toEqual([
      [
        { route: example.routes[0], next: "primary-email" },
        { route: example.routes[1], next: "primary-phone" },
      ],
    ]);
    const current = simulateLoss(example);
    expect(current.routeStatus(example.routes[1])).toBe("No starting route in this model");
    const loss = simulateLoss(example, "primary-phone");
    expect(loss.status("primary-phone")).toBe("unavailable");
    expect(loss.status("primary-email")).toBe("available");
    expect(loss.path("cloud-account")).toEqual({
      routes: [example.routes[3], example.routes[2]], starts: ["spare-device", "recovery-method"],
    });
    expect(loss.routeStatus(example.routes[5])).toBe("Availability unknown");
  });

  it("leaves a cycle with no independent starting point unavailable and keeps other routes uncertain", () => {
    const loss = simulateLoss(example, "spare-device");
    expect(loss.status("primary-phone")).toBe("no-route");
    expect(loss.status("primary-email")).toBe("no-route");
    expect(loss.status("cloud-account")).toBe("unknown");
    expect(loss.path("cloud-account")).toEqual({ routes: [], starts: [] });
    expect(loss.status("backup-email")).toBe("unknown");
    expect(loss.routeStatus(example.routes[2])).toBe("Unavailable in this scenario");
  });

  it("identifies overlapping loops and prefers a wholly recorded witness over an uncertain one", () => {
    const map: RecoveryMap = { ...emptyMap, routes: [
      { target: "primary-phone", required: "primary-email", also: "backup-email", certainty: "known" },
      { target: "primary-email", required: "primary-phone", also: null, certainty: "known" },
      { target: "backup-email", required: "primary-email", also: null, certainty: "unknown" },
    ] };
    const cycles = findCycles(map);
    expect(cycles).toHaveLength(2);
    expect(cycles.some((cycle) => cycle.every(({ route }) => route.certainty === "known"))).toBe(true);
    expect(cycles.some((cycle) => cycle.some(({ next }) => next === "backup-email"))).toBe(true);
  });

  it("finds a usual helper as a single point and distinguishes the backup fallback", () => {
    expect(singlePoints(example)).toContainEqual({ lost: "usual-helper", affected: ["mobile-account"] });
    expect(singlePoints(example).some(({ lost }) => lost === "primary-phone")).toBe(false);
    expect(simulateLoss(example, "usual-helper").status("mobile-account")).toBe("no-route");
    const emailLoss = simulateLoss(example, "primary-email");
    expect(emailLoss.status("primary-phone")).toBe("no-route");
    expect(emailLoss.status("cloud-account")).toBe("unknown");
    expect(simulateLoss(emptyMap, "primary-email").status("mobile-account")).toBe("unknown");
  });

  it("does not use lost prerequisites even when a route was uncertain", () => {
    const condition: RecoveryMap = { ...emptyMap, startingPoints: { "primary-email": "dependent" }, routes: [
      { target: "primary-email", required: "primary-phone", also: "backup-helper", certainty: "unknown" },
    ] };
    expect(simulateLoss(condition).status("primary-email")).toBe("unknown");
    expect(simulateLoss(condition, "primary-phone").status("primary-email")).toBe("no-route");
  });

  it("previews one access change without mutating the map or assuming another role is the same recipient", () => {
    const selected = example.access[0];
    const before = JSON.stringify(example);
    const unknown = { ...selected, recipient: "unknown" as const };
    expect(previewRemoval([...example.access, unknown], selected)).toEqual({
      sameRole: [example.access[1]], unknownRole: true,
    });
    expect(JSON.stringify(example)).toBe(before);
  });

  it("round-trips through the shared backup reader and rejects contact, credentials, invalid dates and foreign choices", () => {
    const member = { ...legacy, version: 2, slices: { "recovery-map": example } };
    const backup = { version: 2, member, choices: null, progress: EMPTY_PROGRESS };
    expect(parseBackup(backup, memberSchema)?.member).toEqual(member);
    for (const invalid of [
      { ...example, account: "person@example.invalid" },
      { ...example, routes: [{ ...example.routes[0], secret: "123456" }] },
      { ...example, routes: [{ ...example.routes[0], required: "email@example.invalid" }] },
      { ...example, access: [{ ...example.access[0], reviewOn: "2026-02-30" }] },
      { ...example, access: [{ ...example.access[0], owner: "Jane" }] },
      { ...example, startingPoints: { "device-serial": "unknown" } },
      { ...example, routes: [example.routes[2], { ...example.routes[2], required: "recovery-method", also: "spare-device" }] },
      { ...example, access: [example.access[0], { ...example.access[0], reviewOn: null }] },
      { ...example, routes: [{ ...example.routes[0], also: example.routes[0].required }] },
      { ...example, routes: Array(25).fill(example.routes[0]) },
    ]) {
      expect(readSlice(invalid)).toBeNull();
      expect(parseMember({ ...member, slices: { "recovery-map": invalid } }, memberSchema)).toBeNull();
    }
  });
});
