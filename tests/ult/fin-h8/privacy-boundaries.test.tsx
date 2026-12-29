import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PrivacyReviewScreen from "../../../features/privacy-review/ui";
import { ChecklistView } from "../../../features/privacy-review/ui/checklist";
import { checks, findCheck, generalAppSteps, type Check } from "../../../features/privacy-review/guidance";
import { allSteps, checklistFromChoices, markStep, nextStep } from "../../../features/privacy-review/plan";

// 2026-12-22: a real checklist for the family's own accounts and devices. Marks live in page memory only.
describe("FIN-H8 checklist boundaries", () => {
  it("shows the no-live-operation and nothing-stored boundary before any choice, including print", () => {
    const html = renderToStaticMarkup(<PrivacyReviewScreen />);
    expect(html.indexOf("Your family’s privacy checklist.")).toBeLessThan(html.indexOf("<input"));
    expect(html).toContain("A mark records your choice only: it changes no setting, and removal may not happen.");
    expect(html).toContain("Your marks stay on this page only. KeepWise doesn’t save or send your marks. Your browser may keep a record of pages you visit.");
    // These limits precede the no-print parts so a printed plan retains them.
    expect(html.indexOf("KeepWise doesn’t save or send your marks")).toBeLessThan(html.indexOf("no-print"));
    // 2026-12-21: house ban on "guaranteed" (review batch E), and the other banned words.
    const steps = [...(checks as readonly Check[]).flatMap((c) => c.steps), ...generalAppSteps].map((s) => `${s.title} ${s.instruction}`).join(" ");
    for (const text of [html, steps]) expect(text).not.toMatch(/guarantee|\bsafe\b|protected|accredited|expert reviewed/i);
    expect(html).not.toMatch(/<(?:textarea|form)\b/);
  });

  it("keeps the footprint checks to the adult's own exposure and names what removal leaves", () => {
    expect(findCheck("own-page")?.title).toBe("A page or profile you control");
    expect(findCheck("search-result")?.steps[0].instruction).toContain("leaves the source page in place");
  });

  it("can move a step between Done and Not now, or back to unmarked, without changing another step", () => {
    const sections = checklistFromChoices(["whatsapp", "tiktok"]);
    const [first, second] = allSteps(sections).map(({ key }) => key);
    const done = markStep({}, sections, first, "done");
    const later = markStep(done, sections, first, "later");
    expect(later[first]).toBe("later");
    expect(later[second]).toBeUndefined();
    expect(nextStep(later, sections).next?.key).toBe(second);
    expect(markStep(later, sections, first, "later")[first]).toBeUndefined();
    expect(markStep(later, sections, first, "provider-removed")).toBe(later);
  });

  it("shows a next step and a result card once there is something to check", () => {
    const html = renderToStaticMarkup(<ChecklistView ready map={null} />);
    expect(html).not.toContain("Your review plan");
    expect(html).not.toContain("Checking this browser");
    expect(renderToStaticMarkup(<ChecklistView ready={false} map={null} />)).toContain("Checking this browser for your household map");
    // A map that can't be read is said plainly, never shown as "no map", and the short app choice still works.
    const unreadable = renderToStaticMarkup(<ChecklistView ready map={null} unreadable />);
    expect(unreadable).toContain("Your household map could not be read here, so this checklist starts without it.");
    expect(unreadable).not.toContain("No household map is saved");
    expect(unreadable).toContain("Which apps and devices does your family use?");
  });
});
