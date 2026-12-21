import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createCatalogue, listCapabilities } from "../../../features/_shell/catalogue";
import { simulationExamples } from "../../../features/academy/sim/ui/fixture";
import { prepareSimulation } from "../../../features/academy/sim/ui/records";
import { manifest as lesson } from "../../../features/lesson-player/manifest";
import { manifest as simulation } from "../../../features/simulation-player/manifest";
import SimulationPlayerScreen from "../../../features/simulation-player/ui";
import { shouldServe } from "../../../lib/launch";

describe("draft simulation player", () => {
  it("renders the adult and family choices on the same text-only screen", () => {
    const html = renderToStaticMarkup(<SimulationPlayerScreen />);
    expect(html).toContain("Practise on your own · Adult");
    expect(html).toContain("Discuss together · Ages 11 to 18, with family");
    expect(html).toContain("Discuss together · Ages 5 to 10, with an adult");
    expect(html).not.toMatch(/<form|<input|<img|<audio|<video/i);
  });

  it("uses the engine's feedback, pause and second decision for the family branch", () => {
    const entry = prepareSimulation(simulationExamples[1].simulation)!;
    const { player } = entry;
    const initial = player.start();
    const feedback = player.transition(initial, { type: "choose", nodeId: "shelves", choiceId: "ask-upper" });
    expect(feedback).toMatchObject({ stage: "feedback", feedback: "The empty shelf might be free or reserved." });
    const paused = player.transition(feedback, { type: "pause" });
    expect(player.transition(paused, { type: "resume" })).toBe(feedback);
    const second = player.transition(feedback, { type: "continue", nodeId: "shelves", choiceId: "ask-upper" });
    expect(second).toMatchObject({ stage: "choices", nodeId: "reply" });
    const secondFeedback = player.transition(second, { type: "choose", nodeId: "reply", choiceId: "wait" });
    expect(player.transition(secondFeedback, { type: "continue", nodeId: "reply", choiceId: "wait" }))
      .toMatchObject({ stage: "exit", outcome: "inconclusive" });
  });

  it("rejects ineligible records and graph content outside the text-only preview", () => {
    const { simulation: base } = simulationExamples[0];
    const withContent = (fields: Partial<typeof base.content>) => ({ ...base, content: { ...base.content, ...fields } });
    expect(prepareSimulation(simulationExamples[2].simulation)?.player.start().choices).toHaveLength(2);
    expect(prepareSimulation(withContent({ status: "held" }))).toBeNull();
    expect(prepareSimulation(withContent({ status: "withdrawn" }))).toBeNull();
    expect(prepareSimulation(withContent({ riskTier: "safeguarding" }))).toBeNull();
    expect(prepareSimulation(withContent({ locale: "fr-FR" }))).toBeNull();
    const [start, ...rest] = base.nodes;
    expect(prepareSimulation({ ...base, nodes: [{ ...start, assetIds: ["unavailable-asset"] }, ...rest] })).toBeNull();
    const choices = start.choices.map((choice) => ({ ...choice, nextNodeId: start.id }));
    expect(prepareSimulation({ ...base, nodes: [{ ...start, choices }, ...rest] })).toBeNull();
  });

  it("keeps the crosswalk IDs withdrawn from every catalogue and outside the launch list", () => {
    const catalogue = createCatalogue([
      { directory: lesson.slug, manifest: lesson },
      { directory: simulation.slug, manifest: simulation, Screen: SimulationPlayerScreen },
    ]);
    expect([lesson.id, simulation.id]).toEqual(["KW049", "KW058"]);
    // Both are withdrawn (folded into the Academy), so even preview lists neither.
    expect(listCapabilities(catalogue, true)).toEqual([]);
    expect(listCapabilities(catalogue, false)).toEqual([]);
    for (const { slug } of [lesson, simulation]) {
      expect(shouldServe(`/library/x/${slug}`, undefined)).toBe(false);
      expect(shouldServe(`/library/x/${slug}`, "1")).toBe(true);
    }
  });
});
