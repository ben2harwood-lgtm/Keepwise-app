import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { runPermissionPractice } from "../../../features/ai-permission-lab/logic/lab";
import { manifest } from "../../../features/ai-permission-lab/manifest";

import AiPermissionLabScreen from "../../../features/ai-permission-lab/ui";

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
});
