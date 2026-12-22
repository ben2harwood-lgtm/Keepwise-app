import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { permissionOutcome, type PermissionState } from "../../../features/ai-permission-lab/logic/check";
import { runPermissionPractice } from "../../../features/ai-permission-lab/logic/lab";
import { manifest } from "../../../features/ai-permission-lab/manifest";

import AiPermissionLabScreen, { source } from "../../../features/ai-permission-lab/ui";
import { readFileSync } from "node:fs";

describe("KW115 AI permission lab", () => {
  it("keeps the draft adult-only and permission-free", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW115", audience: ["adult"], reviewStatus: "draft", release: "dark", requiredPermissions: [],
    });
  });

  it("keeps the reading task possible under every setting while narrowing pretend effects", () => {
    const readOnly = runPermissionPractice("read");
    const draftOnly = runPermissionPractice("draft");
    const broader = runPermissionPractice("send-spend");
    expect(readOnly.read).toBe(draftOnly.read);
    expect(draftOnly.read).toBe(broader.read);
    expect(readOnly.draft).toMatch(/^Blocked/);
    expect(draftOnly.draft).toMatch(/fictional message/);
    expect(broader.draft).toBe(draftOnly.draft);
    expect(draftOnly.send).toBe(readOnly.send);
    expect(draftOnly.spend).toBe(readOnly.spend);
    expect(broader.send).toMatch(/could send/);
    expect(broader.spend).toMatch(/could order/);
  });

  it("renders the preview's labelled practice controls", () => {
    const html = renderToStaticMarkup(React.createElement(AiPermissionLabScreen));
    expect(html).toContain("Run the pretend task");
    expect(html).toContain("Which permissions should the pretend assistant get?");
    expect(html).not.toContain("<form");
  });

  it("names the hidden note instead of jargon", () => {
    const broader = runPermissionPractice("send-spend");
    expect(broader.send).toContain("An assistant that follows the hidden note");
    expect(JSON.stringify(broader)).not.toMatch(/vulnerable/i);
  });

  it("ends with a real-world permission check and a primary run action", () => {
    const html = renderToStaticMarkup(React.createElement(AiPermissionLabScreen));
    expect(html).toContain('id="kw115-real-check"');
    expect(html).toContain("Check a real assistant’s permissions");
    expect(html).toMatch(/class="button button-primary"[^>]*>\s*Run the pretend task/);
    expect(html).not.toMatch(/<label[^>]*style=/);
    const record = JSON.parse(readFileSync("content/sources/household-skills-actions/household-agent-permissions-ncsc.json", "utf8"));
    expect(manifest.sourceIds).toContain(record.id);
    expect(source).toMatchObject({ url: record.url, consulted: record.consulted });
    expect(html).toContain(record.url);
  });

  it("never treats missing or unshown permission scope as connection authority", () => {
    const states: (PermissionState | undefined)[] = [undefined, "unknown", "requested", "not-shown"];
    for (const read of states) for (const change of states) for (const send of states) for (const spend of states) {
      const values = [read, change, send, spend];
      const result = permissionOutcome({ read, change, send, spend });
      if (values.some((value) => value === undefined || value === "unknown")) {
        expect(result).toContain("Pause and check the missing scope");
      } else if (values.includes("requested")) {
        expect(result).toContain("Decline unrelated access");
      } else {
        expect(result).toContain("any access already granted");
      }
    }
  });
});
