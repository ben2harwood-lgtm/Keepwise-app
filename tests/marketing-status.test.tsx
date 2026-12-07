import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import HomePage from "../app/page";
import WhatYouGetPage from "../app/what-you-get/page";
import HowItWorksPage from "../app/how-it-works/page";

afterEach(() => { vi.unstubAllEnvs(); });

const pages = () => [HomePage(), WhatYouGetPage(), HowItWorksPage()].map((p) => renderToStaticMarkup(p));

/** Team 7: unbuilt features are labelled on every public build; Ben's preview build shows the full product unlabelled. */
describe("feature status labels", () => {
  it("label unbuilt features on public builds", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    for (const html of pages()) expect(html).toMatch(/>Planned<|Course planned for February/);
  });

  it("show no status labels on the preview build", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    for (const html of pages()) {
      expect(html).not.toContain(">Planned<");
      expect(html).not.toContain("Course planned for February");
      expect(html).not.toContain("Available now");
      expect(html).not.toContain("Items marked Planned");
    }
  });
});
