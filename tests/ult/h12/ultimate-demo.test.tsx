import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { getAvailability } from "../../../features/ultimate-demo/availability";
import { manifest } from "../../../features/ultimate-demo/manifest";
import { demoProgramme, markDemoAction, startDemo } from "../../../features/ultimate-demo/sample";
import Demo from "../../../features/ultimate-demo/ui/demo";
import { Availability } from "../../../features/ultimate-demo/ui";
import { publicFacts } from "../../../lib/first-phone/plan";

afterEach(() => { vi.unstubAllGlobals(); });

const released = { ...manifest, id: "KW027", slug: "released-example", title: "Released example",
  reviewStatus: "published", release: "enabled", sourceIds: ["example-source"] } as const;
const capability = parseCapabilityManifest(released)!;
// The demo manifest is withdrawn (folded into household-home); a draft copy exercises the availability rules.
const draft = { ...manifest, reviewStatus: "draft" as const };

describe("fictional household and availability", () => {
  it("stays a dark, withdrawn registration tied to the family programme", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW002", dependencies: ["KW001"], reviewStatus: "withdrawn", release: "dark" });
  });

  it("advances and resets fictional next actions without accessing a user browser", () => {
    const access = vi.fn(() => { throw new Error("Unexpected browser access"); });
    vi.stubGlobal("window", Object.defineProperty({}, "localStorage", { get: access }));
    const first = startDemo();
    const next = markDemoAction(first, publicFacts);
    expect(demoProgramme(next, publicFacts).next?.task.id).not.toBe(demoProgramme(first, publicFacts).next?.task.id);
    expect(demoProgramme(next, publicFacts).records).toHaveLength(1);
    expect(demoProgramme(startDemo(), publicFacts).records).toHaveLength(0);

    const travel = startDemo("travel");
    expect(demoProgramme(travel, publicFacts).next?.task.id).toBe("screen-routine");
    expect(demoProgramme(markDemoAction(travel, publicFacts), publicFacts).next?.task.id).toBe("handover-sheet");
    expect(renderToStaticMarkup(<Demo facts={publicFacts} />)).toMatch(/Fictional household demo/);
    expect(access).not.toHaveBeenCalled();
  });

  it("treats public flags as configuration and keeps held or withdrawn information out", () => {
    const current = getAvailability([
      draft, capability, { ...capability, id: "KW028", title: "Held title", reviewStatus: "held" },
      { ...capability, id: "KW029", title: "Withdrawn title", reviewStatus: "withdrawn" },
    ]);
    expect(current.capabilities).toEqual([
      { id: "KW027", title: "Released example", state: "Awaiting an open launch route", href: undefined },
      { id: "KW002", title: manifest.title, state: "Preview", href: undefined },
    ]);
    expect(current.configured).toContainEqual({ title: "First-phone sample", href: "/sample", access: "Public route" });
    const output = renderToStaticMarkup(<Availability entries={current} />);
    expect(output).toContain("Hosted availability, device tests and provider checks have separate evidence");
    expect(output).not.toMatch(/Held title|Withdrawn title|href="\/library\/x\/released-example"|tests passed/);
  });

  it("links an enabled, published manifest only when its actual route is configured", () => {
    const open = (path: string) => path === "/library/x/released-example";
    expect(getAvailability([capability, draft], { launchPath: open }).capabilities[0]).toMatchObject({
      state: "Included in launch configuration", href: "/library/x/released-example",
    });
    expect(getAvailability([capability, draft], { launchPath: open }).capabilities[1].href).toBeUndefined();
  });

  it("keeps approved-but-switched-off content apart from drafts, and never calls it available", () => {
    const dark = { ...capability, id: "KW030", title: "Approved but dark", release: "dark" as const };
    const open = (path: string) => path === "/library/x/released-example";
    expect(getAvailability([dark], { launchPath: open }).capabilities).toEqual([
      { id: "KW030", title: "Approved but dark", state: "Content approved, switched off in this build", href: undefined },
    ]);
    expect(renderToStaticMarkup(<Availability entries={getAvailability([dark])} />)).not.toMatch(/Included in launch|href="\/library\/x\/released-example"/);
  });

  it("links browsable preview routes while still excluding held and withdrawn capabilities", () => {
    const preview = getAvailability([
      draft, { ...capability, reviewStatus: "held" }, { ...capability, reviewStatus: "withdrawn" },
    ], { preview: true });
    expect(preview.capabilities).toEqual([
      { id: "KW002", title: manifest.title, state: "Preview", href: "/library/x/ultimate-demo" },
    ]);
  });
});
