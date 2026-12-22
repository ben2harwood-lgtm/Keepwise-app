import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { capabilityVisible } from "../../../features/_shell/catalogue";
import { manifest as memory } from "../../../features/ai-memory-planner/manifest";
import { makePlan, surfaces, updateReview } from "../../../features/ai-memory-planner/plan";
import MemoryPlanner from "../../../features/ai-memory-planner/ui";
import { manifest as companion } from "../../../features/ai-companion-boundaries/manifest";
import { adultNotes, makePractice, situations } from "../../../features/ai-companion-boundaries/practice";
import CompanionBoundaries from "../../../features/ai-companion-boundaries/ui";

describe("AI memory review", () => {
  it("keeps each surface's evidence independent, including when chat removal is observed", () => {
    const review = updateReview(updateReview({ memory: "requested" }, "apps", "adult-confirmed"), "history", "observed");
    const plan = makePlan(review);
    expect(plan.map(({ stage }) => stage)).toEqual([
      "observed", "requested", "unexamined", "adult-confirmed", "unexamined", "unexamined",
    ]);
    expect(plan.filter(({ observation }) => observation !== null).map(({ id }) => id)).toEqual(["history"]);
    expect(makePlan(updateReview(review, "history", "unexamined"))[0].stage).toBe("unexamined");
    expect(review.memory).toBe("requested");
  });

  it("shows the current source links and collects only fictional choices", () => {
    const html = renderToStaticMarkup(React.createElement(MemoryPlanner));
    for (const id of memory.sourceIds) {
      const folder = readdirSync("content/sources").find((dir) => readdirSync(`content/sources/${dir}`).includes(`${id}.json`));
      expect(folder, id).toBeDefined();
      const { url, consulted } = JSON.parse(readFileSync(`content/sources/${folder}/${id}.json`, "utf8"));
      expect(html).toContain(url);
      expect(html).toContain(consulted);
    }
    expect(html).not.toMatch(/<textarea|type="(?:text|file|email)"/);
    expect(html).toContain("What the model retains remains unknown.");
  });

  it("cites the app-connection article for connected apps and makes the plan the primary action", () => {
    expect(surfaces.find(({ id }) => id === "apps")?.source.url).toContain("connecting-and-managing-app-accounts");
    const html = renderToStaticMarkup(React.createElement(MemoryPlanner));
    expect(html).toMatch(/class="button button-primary"[^>]*>Show review plan/);
    expect(html.match(/<details class="kw-glass/g)).toHaveLength(surfaces.length);
  });
});

describe("AI companion rehearsal", () => {
  it.each(situations)("gives feedback and an exit for every choice in $id", (situation) => {
    const player = makePractice(situation);
    const start = player.start();
    for (const choice of start.choices) {
      const choiceKey = { nodeId: start.nodeId, choiceId: choice.id };
      const feedback = player.transition(start, { type: "choose", ...choiceKey });
      expect(feedback).toMatchObject({ stage: "feedback", feedback: expect.any(String) });
      expect(player.transition(feedback, { type: "continue", ...choiceKey })).toMatchObject({ stage: "exit" });
    }
  });

  it("offers three choices per story with one keyed best action, rotated and without a length cue", () => {
    const positions = [0, 0, 0];
    let uniquelyLongest = 0;
    for (const situation of situations) {
      expect(situation.choices).toHaveLength(3);
      const best = situation.choices.filter(({ nextNodeId }) => nextNodeId === "boundary");
      expect(best).toHaveLength(1);
      const index = situation.choices.findIndex(({ nextNodeId }) => nextNodeId === "boundary");
      positions[index] += 1;
      const lengths = situation.choices.map(({ text }) => text.length);
      if (lengths.filter((length) => length >= lengths[index]).length === 1) uniquelyLongest += 1;
    }
    expect(Math.max(...positions) - Math.min(...positions)).toBeLessThanOrEqual(1);
    expect(uniquelyLongest).toBeLessThanOrEqual(Math.ceil(situations.length / 3));
  });

  it("gives the adult notes before practice, with no bulleted button lists", () => {
    const html = renderToStaticMarkup(React.createElement(CompanionBoundaries));
    const notes = html.indexOf("Before you start");
    expect(notes).toBeGreaterThan(-1);
    for (const note of adultNotes) expect(html).toContain(note.replace(/'/g, "&#x27;"));
    expect(notes).toBeLessThan(html.indexOf(situations[0].label));
    expect(html).not.toMatch(/<li><button/);
    expect(html).not.toContain("min-inline-size");
  });

  it("keeps each A7 child and teen fixture held and outside the adult UI", () => {
    const html = renderToStaticMarkup(React.createElement(CompanionBoundaries));
    expect(companion.audience).toEqual(["adult"]);
    for (const variant of ["younger-together", "pre-teen", "teen"]) {
      const held = JSON.parse(readFileSync(`features/ai-companion-boundaries/fixtures/held/lab-14/${variant}.json`, "utf8"));
      expect(held).toMatchObject({ capabilityId: "KW117", lab: 14, variant, status: "held", reviews: [] });
      expect(held.holds[0]).toContain("G-REVIEWER");
      expect(html).not.toContain(held.practice.prompt);
    }
    expect(html).toContain("Try a fresh example");
    expect(html).not.toMatch(/<textarea|<input/);
  });
});

it.each([memory, companion])("registers $id for guarded preview only", (manifest) => {
  expect(parseCapabilityManifest(manifest)).toEqual(manifest);
  expect(capabilityVisible(manifest, true)).toBe(true);
  expect(capabilityVisible(manifest, false)).toBe(false);
});
