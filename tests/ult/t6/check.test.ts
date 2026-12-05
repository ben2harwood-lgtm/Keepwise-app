import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { sliceTextSpan } from "../../../features/request-check/logic/text-span";
import { checkPrompt, MAX_PROMPT_LENGTH, replaceFinding } from "../../../features/prompt-privacy/logic/check";
import { manifest } from "../../../features/prompt-privacy/manifest";

import PromptPrivacyScreen from "../../../features/prompt-privacy/ui";

describe("KW022 prompt privacy", () => {
  it("keeps the checker an adult, permission-free dark draft", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW022", audience: ["adult"], reviewStatus: "draft", release: "dark", requiredPermissions: [],
    });
  });

  it("marks supported details inside quotes and links at their original offsets", () => {
    const text = "🚲 ‘organiser@example.test’\nPhone +44 7700‑900123\nFull name: Imaginary Organiser\nSite https://example.test/x?sample=demo";
    const result = checkPrompt(text);
    expect(result.status).toBe("complete");
    if (result.status !== "complete") return;
    expect(result.findings.map((finding) => sliceTextSpan(text, finding))).toEqual([
      "organiser@example.test", "+44 7700‑900123", "Imaginary Organiser", "https://example.test/x?sample=demo",
    ]);
  });

  it("merges overlapping labels and replaces the complete detail without moving surrounding text", () => {
    const text = "Password: \"demo@example.test\"\nPlease rewrite the note.";
    const result = checkPrompt(text);
    if (result.status !== "complete") throw new Error("Expected a complete result");
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0].labels).toEqual(["Possible credential or code", "Email address"]);
    const edited = replaceFinding(text, result.findings[0]);
    expect(edited).toBe("Password: [removed]\nPlease rewrite the note.");
    expect(checkPrompt(edited)).toEqual({ status: "complete", findings: [] });
    expect(replaceFinding("🚲", { start: 0, end: 1 })).toBe("🚲");
  });

  it("includes address commas and keeps long Unicode details on whole characters", () => {
    const text = "Address: 1 Imaginary Lane, Exampleville\nName: " + "x".repeat(100) + "🚲";
    const result = checkPrompt(text);
    if (result.status !== "complete") throw new Error("Expected a complete result");
    expect(result.findings.map((finding) => sliceTextSpan(text, finding))).toEqual([
      "1 Imaginary Lane, Exampleville", "x".repeat(100) + "🚲",
    ]);
  });

  it("keeps no-match, empty and bounded failures distinct", () => {
    expect(checkPrompt("Summarise two ways to organise a toy swap.")).toEqual({ status: "complete", findings: [] });
    expect(checkPrompt(" ")).toEqual({ status: "empty" });
    expect(checkPrompt("x".repeat(MAX_PROMPT_LENGTH + 1))).toEqual({ status: "too-long" });
    expect(checkPrompt("a@example.test ".repeat(61))).toEqual({ status: "too-many-matches" });
  });

  it("renders the preview's labelled practice controls", () => {
    const html = renderToStaticMarkup(React.createElement(PromptPrivacyScreen));
    expect(html).toContain("Check this text");
    expect(html).toContain("Text to check");
    expect(html).not.toContain("<form");
  });
});
