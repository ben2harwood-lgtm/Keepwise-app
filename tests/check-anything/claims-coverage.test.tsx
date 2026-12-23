import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import register from "../../content/claims/register.json";
import { CHECKER_OPEN, CHECKER_PATH } from "../../lib/launch";
import { visibleText } from "../../scripts/gate/visible-text.mjs";
import {
  CallResult, LINK_COPY, MESSAGE_ACTIONS, NextSteps, SCREENSHOT_ISSUES, SIGNAL_COPY, TEXT_ISSUES, VERDICT_COPY,
} from "../../components/check-anything/CheckAnything";
import { CALL_QUESTIONS } from "../../features/check-anything/logic/call";
import { CALL_NEXT_STEP, MESSAGE_NEXT_STEP } from "../../features/check-anything/ui/next-step";
import { SAFETY_LINE } from "../../features/check-anything/ui/safety-line";
import type { LinkResult } from "../../features/check-anything/logic/links";

type Claim = { id: string; wording: string; surfaces: string[]; status: string };
const claims = (register as { claims: Claim[] }).claims;
const checkerClaims = (list: Claim[]) =>
  list.filter((c) => c.surfaces.includes(CHECKER_PATH) && c.status !== "withdrawn");

/** Problems that keep the checker shut: an unapproved claim on its page, or no claims at all. */
export function checkerOpenProblems(open: boolean, list: Claim[]): string[] {
  if (!open) return [];
  const mine = checkerClaims(list);
  if (mine.length === 0) return [`no claims list ${CHECKER_PATH} in their surfaces`];
  return mine.filter((c) => c.status !== "approved").map((c) => `${c.id} is ${c.status}`);
}

const NINE_NINE_NINE = "If someone is in danger right now, call 999.";

/** Problems that keep the checker shut: the call result must start with the 999 line, as PR 374's pages do. */
export function callResultOpenProblems(open: boolean, html: string): string[] {
  if (!open) return [];
  const steps = html.match(/<ol[^>]*data-call-steps[^>]*>([\s\S]*?)<\/ol>/)?.[1];
  const first = steps?.match(/<li>([\s\S]*?)<\/li>/)?.[1];
  if (!first) return ["the call result has no steps"];
  const line = first.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  return line === NINE_NINE_NINE ? [] : [`the call result starts with "${line}", not the 999 line`];
}

const callResults = (["check-first", "second-look", "nothing-matched"] as const).map((v) => renderToStaticMarkup(<CallResult verdict={v} />));

describe("checker launch gate", () => {
  it("The checker can't open while any of its lines is unapproved", () => {
    expect(checkerOpenProblems(CHECKER_OPEN, claims)).toEqual([]);
  });
  it("The checker can't open unless the call result starts with the 999 line", () => {
    for (const html of callResults) expect(callResultOpenProblems(CHECKER_OPEN, html)).toEqual([]);
  });
  it("puts the 999 line first in every call result, and the gate catches it when it isn't", () => {
    for (const html of callResults) expect(callResultOpenProblems(true, html)).toEqual([]);
    const moved = callResults[0].replace(/(<ol[^>]*data-call-steps[^>]*>)(<li>[\s\S]*?<\/li>)(<li>[\s\S]*?<\/li>)/, "$1$3$2");
    expect(callResultOpenProblems(true, moved)).toHaveLength(1);
    expect(callResultOpenProblems(false, moved)).toEqual([]);
    expect(callResultOpenProblems(true, "<section></section>")).toEqual(["the call result has no steps"]);
  });
  it("the gate fails when open with a pending claim or with no claims, and ignores withdrawn ones", () => {
    const base = { wording: "x", surfaces: [CHECKER_PATH] };
    expect(checkerOpenProblems(true, [{ ...base, id: "CLM-1", status: "pending-ben" }])).toEqual(["CLM-1 is pending-ben"]);
    expect(checkerOpenProblems(true, [])).toHaveLength(1);
    expect(checkerOpenProblems(true, [{ ...base, id: "CLM-2", status: "withdrawn" }])).toHaveLength(1);
    expect(checkerOpenProblems(true, [{ ...base, id: "CLM-3", status: "approved" }, { ...base, id: "CLM-4", status: "withdrawn" }])).toEqual([]);
  });
  it("has checker claims on the checker's page, including CLM-9618 to CLM-9658", () => {
    const ids = new Set(claims.filter((c) => c.surfaces.includes(CHECKER_PATH)).map((c) => c.id)); // withdrawn ones too
    for (let n = 9618; n <= 9658; n++) expect(ids.has(`CLM-${n}`), `CLM-${n}`).toBe(true);
    for (const c of claims.filter((c) => c.status !== "withdrawn" && /check-anything/.test(JSON.stringify((c as unknown as { sources: string[] }).sources)))) {
      expect(c.surfaces, c.id).toContain(CHECKER_PATH);
    }
  });
});

// Same reading of text as the rendered-claims gate: entities and curly quotes decoded, spacing and case ignored.
const normalise = (text: string) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"').replace(/\s+/g, " ").trim().toLowerCase();
const textOf = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+([.,;:!?])/g, "$1");
const listItems = (html: string, selector: RegExp) => [...html.matchAll(selector)].map((m) => textOf(m[1]));
// A brand name is filled in at run time, so link lines are registered in their source form, "${l.brand}" and all.
const BRAND = "${l.brand}";
const sentences = (text: string) => normalise(text).split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);

function resultLines(): string[] {
  const link = { brand: BRAND } as unknown as LinkResult;
  const calls = (["check-first", "second-look", "nothing-matched"] as const).map((v) => renderToStaticMarkup(<CallResult verdict={v} />));
  const steps = renderToStaticMarkup(<NextSteps actions={[]} family={false} />);
  return [
    ...Object.values(VERDICT_COPY).flatMap((v) => [v.title, v.line]),
    ...Object.values(TEXT_ISSUES),
    ...Object.values(SCREENSHOT_ISSUES),
    ...Object.values(LINK_COPY).map((f) => f(link)),
    ...Object.values(SIGNAL_COPY),
    ...CALL_QUESTIONS.map((q) => q.text),
    ...calls.flatMap((html) => [
      ...listItems(html, /<li>([\s\S]*?)<\/li>/g),
      ...listItems(html, /<p><strong>[^<]*<\/strong> ([\s\S]*?)<\/p>/g),
      ...listItems(html, /<\/div><p>([\s\S]*?)<\/p>/g),
    ]),
    ...listItems(steps, /<li[^>]*>([\s\S]*?)<\/li>/g),
    ...Object.values(MESSAGE_ACTIONS),
    MESSAGE_NEXT_STEP,
    CALL_NEXT_STEP,
    SAFETY_LINE,
  ];
}

describe("checker result wording is registered", () => {
  it("finds the result lists", () => {
    expect(resultLines().length).toBeGreaterThan(80);
  });
  it("every sentence in the checker's result lists belongs to a registered claim on the checker's page", () => {
    // Approved words reused exactly (PR 374's emergency lines) count too: a pending copy of them would fail the
    // pending-wording check on the pages that already show them.
    const reused = claims.filter((c) => c.status === "approved").map((c) => normalise(visibleText(c.wording)));
    const registered = [...checkerClaims(claims).map((c) => normalise(visibleText(c.wording))), ...reused];
    const missing = [...new Set(resultLines().flatMap(sentences))].filter((s) => !registered.some((w) => w.includes(s)));
    expect(missing).toEqual([]);
  });
});
