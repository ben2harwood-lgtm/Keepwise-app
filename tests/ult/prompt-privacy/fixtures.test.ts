// P13 synthetic regression fixtures for the KW022 prompt privacy checker. No provider calls or real data.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sliceTextSpan } from "../../../features/_kit/text-span";
import { checkPrompt, MAX_PROMPT_LENGTH } from "../../../features/prompt-privacy/logic/check";
import PromptPrivacyScreen from "../../../features/prompt-privacy/ui";
import fixtures from "./fixtures.json";

describe("KW022 synthetic fixtures", () => {
  it.each(fixtures.risky)("finds every invented detail in a risky extract: $text", ({ text, found }) => {
    const result = checkPrompt(text);
    if (result.status !== "complete") throw new Error(`Expected a complete check, got ${result.status}`);
    expect(result.findings.map((finding) => sliceTextSpan(text, finding))).toEqual(found);
  });

  it.each(fixtures.genuine)("finds nothing in an everyday prompt: %s", (text) => {
    expect(checkPrompt(text)).toEqual({ status: "complete", findings: [] });
  });

  it.each(fixtures.knownMisses)("records a known miss without claiming the text is clear: $why", ({ text }) => {
    expect(checkPrompt(text)).toEqual({ status: "complete", findings: [] });
    const html = renderToStaticMarkup(React.createElement(PromptPrivacyScreen));
    expect(html).toContain("can miss secrets, names and other identifying details");
  });

  it.each(fixtures.empty)("asks for text when the extract is empty (%j)", (text) => {
    expect(checkPrompt(text)).toEqual({ status: "empty" });
  });

  it("checks text at the limit and refuses text one character over", () => {
    const filler = "Plan a picnic. ";
    const atLimit = (filler.repeat(Math.ceil(MAX_PROMPT_LENGTH / filler.length))).slice(0, MAX_PROMPT_LENGTH);
    expect(atLimit).toHaveLength(MAX_PROMPT_LENGTH);
    expect(checkPrompt(atLimit)).toEqual({ status: "complete", findings: [] });
    expect(checkPrompt(`${atLimit}x`)).toEqual({ status: "too-long" });
  });

  it("gives the editor a card radius instead of the clipping pill and makes Check this text primary", () => {
    const html = renderToStaticMarkup(React.createElement(PromptPrivacyScreen));
    expect(html).toMatch(/<textarea[^>]*class="_editor_/);
    expect(html).not.toMatch(/<textarea[^>]*style=/);
    expect(html).toMatch(/class="button button-primary"[^>]*>Check this text</);
  });
});
