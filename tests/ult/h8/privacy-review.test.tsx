import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { reviewGroups, reviews, reviewSources, sourcesConsulted } from "../../../features/privacy-review/guidance";
import { manifest } from "../../../features/privacy-review/manifest";
import { addReview, findReview, markReviewTask, planItems, type PrivacyPlan } from "../../../features/privacy-review/plan";
import PrivacyReviewScreen from "../../../features/privacy-review/ui";

describe("privacy review catalogue", () => {
  it("declares a dark draft with three bounded review groups and a dated source for every guide", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest.release).toBe("dark");
    expect(Object.keys(reviewGroups)).toEqual(["settings", "footprint", "connected"]);
    expect(reviews).toHaveLength(10);
    expect(sourcesConsulted).toBe("2026-11-27");
    expect(new Set(reviews.map(({ id }) => id)).size).toBe(reviews.length);
    for (const review of reviews) {
      expect(review.sources.length).toBeGreaterThan(0);
      for (const id of review.sources) {
        const url = new URL(reviewSources[id].href);
        expect(url.protocol).toBe("https:");
        expect(url.username).toBe("");
        expect(manifest.sourceIds).toContain(id);
      }
    }
  });

  it("distinguishes the provider and device scopes and the original page from a result", () => {
    expect(findReview("iphone-location")?.applies).toContain("iOS 26");
    expect(findReview("google-ads")?.applies).toContain("signed-in adult");
    expect(findReview("nest-camera")?.limits).toContain("separate");
    expect(findReview("nest-mini")?.limits).toContain("account history");
    expect(findReview("samsung-tv")?.limits).toContain("streaming apps");
    expect(findReview("search-result")?.limits).toContain("leaves the source page in place");
    expect(findReview("other-device")?.limits).toContain("No model-specific setting");
  });
});

describe("local review plan", () => {
  it("combines selected checklists and keeps an unavailable step separate from a completed one", () => {
    const settings = addReview({}, "whatsapp");
    const multiple = addReview(settings, "search-result");
    const complete = markReviewTask(multiple, "whatsapp", "profile", "complete");
    const unknown = markReviewTask(complete, "search-result", "source-page", "unknown");
    expect(planItems(unknown).map(({ id, status }) => [id, status])).toEqual([
      ["whatsapp/profile", "complete"], ["whatsapp/invitations", "pending"],
      ["search-result/source-page", "unknown"], ["search-result/search-route", "pending"],
    ]);
    expect(planItems({})).toEqual([]);
  });

  it("accepts only declared review, task and status IDs", () => {
    const empty: PrivacyPlan = {};
    const plan = addReview(empty, "whatsapp");
    expect(addReview(empty, "__proto__")).toBe(empty);
    expect(addReview(plan, "whatsapp")).toBe(plan);
    expect(markReviewTask(plan, "search-result", "source-page", "complete")).toBe(plan);
    expect(markReviewTask(plan, "whatsapp", "__proto__", "complete")).toBe(plan);
    expect(markReviewTask(plan, "whatsapp", "profile", "removed-automatically")).toBe(plan);
  });
});

it("renders a labelled choice and no input for credentials, identifiers or free text", () => {
  const markup = renderToStaticMarkup(<PrivacyReviewScreen />);
  expect(markup).toContain("Choose a review");
  expect(markup).toContain("<optgroup label=\"Account and phone settings\">");
  expect(markup).toContain("<optgroup label=\"Connected home\">");
  expect(markup).toContain("fictional setup");
  expect(markup).not.toMatch(/<(?:form|input|textarea)\b/);
});
