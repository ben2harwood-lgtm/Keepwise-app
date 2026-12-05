import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { example } from "../../../features/recovery-map/logic/example";
import { previewRemoval, simulateLoss } from "../../../features/recovery-map/logic/simulate";
import { accessKey, readSlice, type Access, type RecoveryMap } from "../../../features/recovery-map/state";
import { AccessMap, RecoveryRoutes } from "../../../features/recovery-map/ui/editors";
import { AccessResult, RouteDescription } from "../../../features/recovery-map/ui/results";

// Dated 2 December 2026: synthetic arrangements, no people or provider accounts.
// The only difference between these calendar connections is ownership.
const mine: Access = {
  resource: "calendar", recipient: "usual-helper", owner: "me", purpose: "coordination",
  reviewOn: "2027-01-14", certainty: "known",
};
const anotherAdult: Access = { ...mine, owner: "adult" };
const map: RecoveryMap = { ...example, access: [mine, anotherAdult] };

describe("FIN-T3 exact connection presentation", () => {
  it("keeps two same-resource, same-role, same-reason connections distinct in every action name", () => {
    expect(readSlice(map)).toEqual(map);
    expect(accessKey(mine)).not.toBe(accessKey(anotherAdult));
    const html = renderToStaticMarkup(<AccessMap map={map} change={() => {}} locationSources={[]} />);
    for (const owner of ["Me", "Another adult"]) {
      const connection = `Shared calendar for Usual helper, owner: ${owner}, reason: Household coordination`;
      expect(html).toContain(`aria-label="Preview removal of ${connection}"`);
      expect(html).toContain(`aria-label="Edit ${connection}"`);
      expect(html).toContain(`aria-label="Delete map entry: ${connection}"`);
    }
    expect(html).toContain("it does not send a notification");
    expect(html).toContain("Deleting a map entry only changes this browser’s record");
  });

  it.each([mine, anotherAdult])("identifies the selected owner in the preview without removing the other connection ($owner)", (selected) => {
    const before = JSON.stringify(map);
    const remaining = selected.owner === "me" ? anotherAdult : mine;
    expect(previewRemoval(map.access, selected)).toEqual({ sameRole: [remaining], unknownRole: false });
    const html = renderToStaticMarkup(<AccessResult map={map} selected={selected} locationSources={[]} />);
    const owner = selected.owner === "me" ? "Me" : "Another adult";
    expect(html).toContain(`Selected connection · Owner: ${owner} · Reason: Household coordination · Review:`);
    expect(html).toContain('<time dateTime="2027-01-14">2027-01-14</time>');
    expect(html).toContain("Another entry with this role remains in the model");
    expect(html).toContain("Access through other roles and copies already made are unknown");
    expect(JSON.stringify(map)).toBe(before);
  });

  it("keeps unknown ownership, reason, date and connection certainty explicit", () => {
    const selected: Access = { ...mine, owner: "unknown", purpose: "unknown", reviewOn: null, certainty: "unknown" };
    const html = renderToStaticMarkup(<AccessResult map={{ ...map, access: [selected] }} selected={selected} locationSources={[]} />);
    expect(html).toContain("Whether the selected connection exists is unknown");
    expect(html).toContain("Owner: Unknown owner · Reason: Unknown reason · Review: Date unknown");
  });

  it("names both fallback requirements in descriptions and controls, and still requires both", () => {
    const fallback = example.routes[2];
    const description = renderToStaticMarkup(<RouteDescription route={fallback} />);
    expect(description).toContain("Primary email account depends on Spare device and Separate recovery method");
    const html = renderToStaticMarkup(<RecoveryRoutes map={map} change={() => {}} />);
    expect(html).toContain('aria-label="Edit route for Primary email account via Spare device and Separate recovery method"');
    expect(html).toContain('aria-label="Remove from map: route for Primary email account via Spare device and Separate recovery method"');
    expect(simulateLoss(map, "primary-phone").status("primary-email")).toBe("available");
    for (const lost of ["spare-device", "recovery-method"] as const) {
      expect(simulateLoss(map, lost).status("primary-email")).toBe("no-route");
    }
  });
});
