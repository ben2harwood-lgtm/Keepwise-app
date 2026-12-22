import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { previewAudience } from "../../../features/who-can-see-this/logic/preview";
import { manifest } from "../../../features/who-can-see-this/manifest";

import WhoCanSeeThisScreen from "../../../features/who-can-see-this/ui";

describe("KW131 pretend audience", () => {
  it("starts as a permission-free dark draft", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW131", reviewStatus: "draft", release: "dark", requiredPermissions: [],
    });
  });

  it("distinguishes public access and forwarded links from a signed-out visitor", () => {
    expect(previewAudience("public", "organiser").every(({ canOpen }) => canOpen)).toBe(true);
    expect(previewAudience("link", "organiser")).toMatchObject([
      { id: "organiser", canOpen: true, mismatch: null },
      { id: "helper", canOpen: false, mismatch: null },
      { id: "forwarded", canOpen: true, mismatch: "Unexpected access" },
      { id: "visitor", canOpen: false, mismatch: null },
    ]);
  });

  it("shows when even a named-recipient setting reaches the wrong person", () => {
    expect(previewAudience("named", "organiser").every(({ mismatch }) => mismatch === null)).toBe(true);
    expect(previewAudience("named", "helper")).toMatchObject([
      { id: "organiser", canOpen: false, mismatch: "Intended viewer blocked" },
      { id: "helper", canOpen: true, mismatch: "Unexpected access" },
      { id: "forwarded", canOpen: false, mismatch: null },
      { id: "visitor", canOpen: false, mismatch: null },
    ]);
  });

  it("shows access inherited from a shared folder reaching an unnamed person", () => {
    expect(previewAudience("folder", "organiser")).toMatchObject([
      { id: "organiser", canOpen: true, mismatch: null },
      { id: "helper", canOpen: true, mismatch: "Unexpected access", context: "Has no link, but can open the shared folder" },
      { id: "forwarded", canOpen: false, mismatch: null },
      { id: "visitor", canOpen: false, mismatch: null },
    ]);
  });

  it("is adult-held and says so before the controls", () => {
    expect(manifest.audience).toEqual(["adult"]);
    const html = renderToStaticMarkup(React.createElement(WhoCanSeeThisScreen));
    expect(html.indexOf("An adult runs this practice")).toBeLessThan(html.indexOf("How should people get access?"));
  });

  it("renders the preview's labelled practice controls", () => {
    const html = renderToStaticMarkup(React.createElement(WhoCanSeeThisScreen));
    expect(html).toContain("Preview who can open it");
    expect(html).toContain("How should people get access?");
    expect(html).not.toContain("<form");
  });
});
