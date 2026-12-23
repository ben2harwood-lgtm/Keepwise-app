import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import PrivacyReviewScreen from "../../../features/privacy-review/ui";
import { findReview, addReview, markReviewTask, planItems } from "../../../features/privacy-review/plan";

// 2026-12-04: fictional adult choices only, no accounts or provider calls.
describe("FIN-H8 practice boundaries", () => {
  it("shows the own-account and no-live-operation boundary before any choice, including print", () => {
    const html = renderToStaticMarkup(<PrivacyReviewScreen />);
    expect(html.indexOf("Draft adult practice")).toBeLessThan(html.indexOf("Choose a review"));
    expect(html).toContain("your own account, public page or a device you manage, never another person’s");
    expect(html).toContain("A tick records your choice only: it changes no setting, and removal may not happen.");
    // These limits precede the no-print selection so a printed plan retains them.
    expect(html.indexOf("removal may not happen")).toBeLessThan(html.indexOf('class="'));
    // 2026-12-21: house ban on "guaranteed" (review batch E).
    expect(html).not.toMatch(/guarantee/i);
    // The folded sharing practice (KW131) adds fixed radio choices only: still no free text, credentials or identifiers.
    expect(html).not.toMatch(/<(?:textarea|form)\b/);
    expect(html.match(/<input\b[^>]*>/g)?.every((input) => input.includes('type="radio"')) ?? true).toBe(true);
  });

  it("narrows managed pages to own exposure and leaves untested service versions unknown", () => {
    expect(findReview("own-page")?.applies).toContain("your own page, post or adult account");
    expect(findReview("own-page")?.applies).toContain("never another person’s private information");
    for (const id of ["whatsapp", "google-ads", "nest-camera"]) {
      expect(findReview(id)?.applies).toContain("unknown here");
    }
    for (const id of ["publisher", "search-result"]) {
      expect(findReview(id)?.limits).not.toMatch(/guarantee/i);
    }
    expect(findReview("publisher")?.limits).toContain("The organisation decides whether to remove it");
    expect(findReview("search-result")?.limits).toContain("Google decides what qualifies");
  });

  it("can return a manual completion to unknown or pending without changing another review", () => {
    const selected = addReview(addReview({}, "whatsapp"), "publisher");
    const complete = markReviewTask(selected, "whatsapp", "profile", "complete");
    const unavailable = markReviewTask(complete, "whatsapp", "profile", "unknown");
    expect(planItems(complete).find(item => item.id === "whatsapp/profile")?.status).toBe("complete");
    expect(planItems(unavailable).find(item => item.id === "whatsapp/profile")?.status).toBe("unknown");
    expect(unavailable.publisher).toBe(selected.publisher);
    const pending = markReviewTask(unavailable, "whatsapp", "profile", "pending");
    expect(planItems(pending).every(item => item.status === "pending")).toBe(true);
    expect(markReviewTask(pending, "whatsapp", "profile", "provider-removed")).toBe(pending);
    expect(addReview(pending, "unsupported-version")).toBe(pending);
  });
});
