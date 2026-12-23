import React from "react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { capabilityVisible } from "../../../features/_shell/catalogue";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { manifest } from "../../../features/photo-cleaner/manifest";
import { manifest as exportManifest } from "../../../features/privacy-export/manifest";
import { clipCovers } from "../../../features/photo-cleaner/logic/verify";
import PhotoCleaner from "../../../features/photo-cleaner/ui";
import { PhotoEditor } from "../../../features/photo-cleaner/ui/photo-editor";

const image = { width: 40, height: 30, close() {} } as unknown as ImageBitmap;

// 2026-12-21 focused release: privacy-export folded in as the export-and-verify step (withdrawn 22 Dec 2026).
describe("photo-cleaner with export and verify", () => {
  it("is a dark draft with existing source records, and privacy-export no longer lists separately", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({ audience: ["adult"], reviewStatus: "draft", release: "dark" });
    expect(manifest.sourceIds.length).toBeGreaterThan(0);
    for (const id of manifest.sourceIds) expect(existsSync(join("content/sources/08", `${id}.json`))).toBe(true);
    expect(exportManifest.reviewStatus).toBe("withdrawn");
    expect(capabilityVisible(manifest, true)).toBe(true);
    expect(capabilityVisible(parseCapabilityManifest(exportManifest)!, true)).toBe(false);
  });

  it("keeps only the part of each cover inside a new crop", () => {
    const crop = { x: 10, y: 10, width: 20, height: 10 };
    expect(clipCovers(crop, [
      { x: 5, y: 5, width: 10, height: 10 },
      { x: 12, y: 12, width: 4, height: 4 },
      { x: 0, y: 0, width: 5, height: 5 },
    ])).toEqual([{ x: 10, y: 10, width: 5, height: 5 }, { x: 12, y: 12, width: 4, height: 4 }]);
  });

  it("asks for a look at the edited picture before the checked copy, with Version B buttons", () => {
    const html = renderToStaticMarkup(<PhotoEditor image={image} info={{ format: "PNG", metadata: [] } as never} />);
    expect(html).toContain("I have looked at the edited picture");
    expect(html).toMatch(/<button type="button" class="button button-primary" disabled="">Prepare and check PNG copy<\/button>/);
    expect(html).not.toMatch(/<button(?![^>]*class=)/);
    expect(renderToStaticMarkup(<PhotoCleaner />)).not.toMatch(/<button(?![^>]*class=)/);
  });
});
