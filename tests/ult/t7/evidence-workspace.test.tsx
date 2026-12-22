import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import c2pa from "../../../content/sources/evidence-workspace/t7-c2pa-explainer.json";
import imageSearch from "../../../content/sources/evidence-workspace/t7-google-image-search.json";
import { manifest } from "../../../features/evidence-workspace/manifest";
import { aiPractice, c2pa as c2paReference, imageSearch as searchReference, provenance, summariseEvidence } from "../../../features/evidence-workspace/practice";
import EvidenceWorkspace from "../../../features/evidence-workspace/ui";

describe("evidence workspace", () => {
  it("keeps missing, single, and duplicate sources open", () => {
    expect(summariseEvidence("venue", []).outcome).toBe("unknown");
    expect(summariseEvidence("venue", ["repost", "organiser-notice", "organiser-notice", "invented"]).outcome).toBe("unknown");
    expect(summariseEvidence("venue", ["hall-notice"]).outcome).toBe("disputed");
  });

  it("preserves disputing and supporting sources with dates", () => {
    expect(summariseEvidence("venue", ["hall-notice", "organiser-notice"])).toMatchObject({
      outcome: "disagreement",
      supports: [{ id: "organiser-notice", date: "2026-11-03" }],
      disputes: [{ id: "hall-notice", date: "2026-11-04" }],
    });
    expect(summariseEvidence("oldPoster", ["hall-notice", "organiser-notice"]).outcome).toBe("unknown");
    expect(summariseEvidence("oldPoster", ["organiser-archive", "hall-archive"]).outcome).toBe("supported-in-example");
  });

  it("separates five simulated metadata states and leaves factual uncertainty in each", () => {
    expect(Object.keys(provenance)).toEqual(["valid", "invalid", "missing", "unsupported", "error"]);
    expect(new Set(Object.values(provenance).map(({ status }) => status)).size).toBe(5);
    expect(Object.values(provenance).every(({ limit }) => limit.includes("unknown"))).toBe(true);
    expect(provenance.valid.record).toMatch(/origin.*colour edit.*signer/i);
  });

  it("offers separate action-based practice for citations, arithmetic, current dates and unsupported assertions", () => {
    expect(aiPractice.map(({ id }) => id)).toEqual(["citation", "calculation", "date", "unsupported"]);
    expect(aiPractice.every(({ options }) => options.length === 2 && options.every(({ feedback }) => feedback))).toBe(true);
    expect(aiPractice.find(({ id }) => id === "calculation")?.options[1].feedback).toContain("54");
  });

  it("registers a held, dark screen (SDK licence check open) with draft sources and a JPEG-only local picker", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({ reviewStatus: "held", release: "dark" });
    expect([c2pa, imageSearch].map((source) => parseSourceRecord(source)?.id)).toEqual(manifest.sourceIds);
    expect([c2pa, imageSearch].every(({ status, review }) => status === "draft" && review === null)).toBe(true);
    expect(c2pa).toMatchObject(c2paReference);
    expect(imageSearch).toMatchObject(searchReference);
    const page = renderToStaticMarkup(<EvidenceWorkspace />);
    expect(page).toContain("Claim worksheet");
    expect(page).toContain("Unknown.");
    expect(page).toContain("Read simulated Content Credentials");
    expect(page).toContain('accept=".jpeg,.jpg,image/jpeg"');
    expect(page).toContain("Signer trust, current revocation status");
    expect(page).not.toMatch(/type="(?:url|text)"|<textarea|<iframe|<form/);
    const buttons = [...page.matchAll(/<button\b[^>]*>/g)].map((match) => match[0]);
    expect(buttons).toHaveLength(4);
    expect(buttons.every((tag) => tag.includes('class="button button-secondary"'))).toBe(true);
    expect([...page.matchAll(/href="([^"]+)"/g)].map((match) => match[1]).sort()).toEqual(["/emergency", imageSearch.url, c2pa.url].sort());
  });
});
