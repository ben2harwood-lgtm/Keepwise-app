import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../contracts/capability";
import { getCourse } from "../lib/member/content";
import { manifest } from "../features/ai-at-home/manifest";
import { permissionOutcome, schoolRule, services, sources } from "../features/ai-at-home/guidance";
import { claims, claimChecks } from "../features/ai-at-home/exercises";
import AiAtHome from "../features/ai-at-home/ui";

describe("H7 AI at home preview", () => {
  it("stays withdrawn (focused release) and keeps the restricted source course out of the loader", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW085", slug: "ai-at-home", release: "dark", reviewStatus: "withdrawn" });
    expect(manifest.sourceIds).toEqual(Object.keys(sources));
    expect(getCourse("recognising-pressure-and-manipulation")).toBeUndefined();
    expect(renderToStaticMarkup(<AiAtHome />)).not.toContain("Recognising Pressure and Manipulation");
  });

  it("preserves school authority across missing, conflicting, prohibited and specific instructions", () => {
    expect(schoolRule("homework", "missing", "hint")).toContain("pause AI use");
    expect(schoolRule("homework", "conflicting", "hint")).toContain("pause AI use");
    expect(schoolRule("homework", "prohibited", "hint")).toContain("work without AI");
    expect(schoolRule("homework", "bounded", "unspecified")).toContain("pause AI use");
    expect(schoolRule("homework", "bounded", "hint")).toContain("covers only one hint");
    expect(schoolRule("coursework", "bounded", "hint")).toContain("against the assessment rules");
  });

  it("compares distinct account and privacy facts without treating labels as permission", () => {
    for (const { facts } of services) {
      expect(Object.keys(facts)).toEqual(["purpose", "eligibility", "controls", "privacy"]);
      expect(Object.values(facts).every(({ source }) => sources[source][1].startsWith("https://"))).toBe(true);
    }
    expect(services.find(({ id }) => id === "gemini")?.facts.controls.text).toContain("unavailable for supervised accounts in the UK");
    const html = renderToStaticMarkup(<AiAtHome />);
    expect(html).toContain("3 services shown");
    expect(html).toContain("2026-11-27");
    expect(html).toContain("Type of service to show");
    expect(html).toContain("What should the learner do first?");
    expect(html).not.toMatch(/<form\b|<textarea\b|<input[^>]+type="(?:file|text)"/);
  });

  it("keeps unknown scope open and treats shown requests as questions for an adult", () => {
    expect(permissionOutcome({ read: "requested" })).toContain("Pause");
    const unshown = { read: "not-shown", change: "not-shown", send: "not-shown", spend: "not-shown" } as const;
    expect(permissionOutcome(unshown)).toContain("Check the provider’s settings and connected apps");
    for (const key of Object.keys(unshown)) expect(permissionOutcome({ ...unshown, [key]: "requested" })).toContain("Decline unrelated access");
  });

  it("uses fictional projects and multiple kinds of evidence for unconfirmed claims", () => {
    const html = renderToStaticMarkup(<AiAtHome />);
    expect(html).toContain("Fictional prompt");
    expect(html).toContain("Sample reply");
    expect(html).toContain("A library closure message");
    for (const claim of Object.values(claims)) expect(Object.keys(claim.checks)).toEqual(Object.keys(claimChecks));
    expect(claims.fair.checks.independent).toContain("no independent count");
    expect(claims.library.supported).toContain("remains unconfirmed");
  });
});
