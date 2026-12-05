import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { manifest } from "../../../features/academy-roles/manifest";
import { previewLessons } from "../../../features/academy/lesson/fixture";
import { chooseSession } from "../../../features/academy/roles/session";
import { RoleSessionView } from "../../../features/academy/roles/view";
import { simulationExamples } from "../../../features/academy/sim/ui/fixture";

const cases = simulationExamples.map(({ simulation }) => simulation);
const younger = { variant: "younger-together", ageBand: "5-10", adultLeading: true };

describe("temporary learning session selection", () => {
  it.each([
    ["adult", null, false, "Choose a plan with enough room", 1],
    ["easy-reading-adult", null, false, "Will it all fit?", 0],
    ["younger-together", "5-10", true, "A table for paper shapes", 1],
    ["pre-teen", "11-12", false, "Pick a place for the craft club", 0],
    ["teen", "15-16", false, "Decide when one detail is missing", 0],
    ["facilitator", "13-14", false, null, 1],
  ] as const)("uses only the %s role and age variant", (variant, ageBand, adultLeading, title, practices) => {
    const session = chooseSession({ variant, ageBand, adultLeading }, previewLessons, cases)!;
    expect(session.lesson?.content.title ?? null).toBe(title);
    expect(session.practice).toHaveLength(practices);
    expect(session.practice.every(({ simulation }) => simulation.content.variant === variant)).toBe(true);
    if (variant === "younger-together") {
      expect(session.lesson?.content.privacy).toMatchObject({ localSession: true, saveAdultProgress: false });
      expect(session.practice[0]).toMatchObject({ together: true, simulation: {
        content: { privacy: { localSession: true, saveAdultProgress: false } },
      } });
    }
  });

  it("requires adult leadership for the youngest band and rejects additional personal fields", () => {
    expect(chooseSession({ ...younger, adultLeading: false }, previewLessons, cases)).toBeNull();
    expect(chooseSession({ ...younger, ageBand: null }, previewLessons, cases)).toBeNull();
    expect(chooseSession({ ...younger, ageBand: "11-12" }, previewLessons, cases)).toBeNull();
    expect(chooseSession({ ...younger, name: "Imaginary" }, previewLessons, cases)).toBeNull();
    expect(chooseSession({ ...younger, variant: "adult", ageBand: null }, previewLessons, cases)).toBeNull();
  });

  it("has an empty route when the age-appropriate example is missing, held, or ambiguous", () => {
    const candidate = previewLessons.find(({ content }) => content.variant === "younger-together")!;
    const invalid = [
      { ...candidate, content: { ...candidate.content, holds: ["Outstanding review"] } },
      { ...candidate, content: { ...candidate.content, status: "withdrawn" } },
      { ...candidate, content: { ...candidate.content, ageBands: ["13-14"] } },
      { ...candidate, content: { ...candidate.content, privacy: { ...candidate.content.privacy, saveAdultProgress: true } } },
    ];
    const expected = { lesson: null, practice: [] };
    expect(chooseSession(younger, invalid, cases.slice(0, 2))).toMatchObject(expected);
    expect(chooseSession(younger, [candidate, candidate], [])).toMatchObject(expected);
    expect(chooseSession(younger, [], cases.map((simulation) =>
      ({ ...simulation, content: { ...simulation.content, status: "held" } })))).toMatchObject(expected);
  });

  it("starts with a labelled role form and keeps the route dark", () => {
    const html = renderToStaticMarkup(<RoleSessionView lessons={previewLessons} simulations={cases} />);
    expect(html).toContain("Who is taking part?");
    expect(html).toMatch(/<button[^>]+disabled="">Start session<\/button>/);
    expect(html).not.toMatch(/<input|<textarea|End session|Open the related mission/);
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW050", slug: "academy-roles", reviewStatus: "draft", release: "dark" });
  });
});
