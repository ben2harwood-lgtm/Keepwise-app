import React from "react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { manifest } from "../../../features/link-and-qr/manifest";
import LinkAndQrScreen from "../../../features/link-and-qr/ui";

const sourceRecord = (id: string) => ["04"].some((dir) => existsSync(join("content/sources", dir, `${id}.json`)));

// 2026-12-21 focused release: adult-only, Version B buttons, real source records.
describe("link-and-qr focused release", () => {
  it("is an adult-held dark draft with existing source records", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({ audience: ["adult"], reviewStatus: "draft", release: "dark" });
    expect(manifest.sourceIds.length).toBeGreaterThan(0);
    for (const id of manifest.sourceIds) expect(sourceRecord(id)).toBe(true);
  });

  it("states the adult-held framing first and styles both buttons", () => {
    const html = renderToStaticMarkup(<LinkAndQrScreen />);
    expect(html.indexOf("An adult runs this check.")).toBeLessThan(html.indexOf("Compare a web address"));
    expect(html).toMatch(/<button type="submit" class="button button-primary"[^>]*>Compare address<\/button>/);
    expect(html).toMatch(/<button type="button" class="button button-secondary"[^>]*>Clear inputs and results<\/button>/);
    expect(html).not.toMatch(/<button(?![^>]*class=)/);
  });
});
