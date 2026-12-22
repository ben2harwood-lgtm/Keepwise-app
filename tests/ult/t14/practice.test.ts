import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseSourceRecord } from "../../../contracts/source";
import source from "../../../content/sources/household-skills-actions/household-purchase-approvals-google-play.json";
import { settingsPractice } from "../../../features/settings-practice/logic/practice";
import { manifest } from "../../../features/settings-practice/manifest";

import SettingsPracticeScreen from "../../../features/settings-practice/ui";

describe("KW129 purchase approval practice", () => {
  it("registers an inert dark draft with a dated source record", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW129", audience: ["adult"], reviewStatus: "draft", release: "dark", requiredPermissions: [], sourceIds: [source.id],
    });
    expect(parseSourceRecord(source)).toMatchObject({ status: "draft", review: null, consulted: "2026-11-27" });
  });

  it.each([
    ["require", "approval", "Purchase paused for approval"],
    ["skip", "no-approval", "Purchase could continue"],
    ["ask", "ask-first", "Purchase could still continue"],
  ])("reaches the correct consequence for %s and can be replayed", (choiceId, nodeId, prompt) => {
    if (!settingsPractice.ok) throw new Error(settingsPractice.errors.join(", "));
    const start = settingsPractice.start();
    const matchingChoice = { nodeId: start.nodeId, choiceId };
    const feedback = settingsPractice.transition(start, { ...matchingChoice, type: "choose" });
    expect(feedback).toMatchObject({ stage: "feedback", canRetry: true });
    const result = settingsPractice.transition(feedback, { ...matchingChoice, type: "continue" });
    expect(result).toMatchObject({ stage: "exit", nodeId, prompt });
    expect(settingsPractice.start()).toEqual(start);
  });

  it("keeps talking first separate from changing the setting", () => {
    if (!settingsPractice.ok) throw new Error(settingsPractice.errors.join(", "));
    const start = settingsPractice.start();
    const ask = { nodeId: start.nodeId, choiceId: "ask" };
    const result = settingsPractice.transition(settingsPractice.transition(start, { ...ask, type: "choose" }), { ...ask, type: "continue" });
    expect(result).toMatchObject({ stage: "exit", outcome: "inconclusive" });
    if (result.stage !== "exit") throw new Error("Expected an exit");
    expect(result.feedback).toMatch(/setting has not changed/);
  });

  it("ignores a choice outside the authored practice", () => {
    if (!settingsPractice.ok) throw new Error(settingsPractice.errors.join(", "));
    const start = settingsPractice.start();
    expect(settingsPractice.transition(start, {
      nodeId: start.nodeId, choiceId: "provider-action", type: "choose",
    })).toBe(start);
  });

  it("renders the preview's labelled practice controls", () => {
    const html = renderToStaticMarkup(React.createElement(SettingsPracticeScreen));
    expect(html).toContain("Require adult approval");
    expect(html).toContain("Ask the family member why they want it first");
    expect(html).toContain("An adult runs this, alone or with a young person.");
    expect(html).not.toContain("<figure");
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain("<form");
    expect(html).toContain(source.url.replace("&", "&amp;"));
    expect(html).toContain(`dateTime="${source.consulted}"`);
  });
});
