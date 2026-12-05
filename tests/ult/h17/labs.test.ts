import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { capabilityVisible } from "../../../features/_shell/catalogue";
import type { SimulationState } from "../../../features/academy/sim/logic/player";
import { manifest as creator } from "../../../features/creator-studio/manifest";
import { audiences, canSeeProject, sponsorChoices, viewers } from "../../../features/creator-studio/project";
import CreatorStudio from "../../../features/creator-studio/ui";
import { manifest as earnings } from "../../../features/first-earnings-lab/manifest";
import { makeOpportunityPlayer, opportunities } from "../../../features/first-earnings-lab/opportunities";
import FirstEarningsLab from "../../../features/first-earnings-lab/ui";

it("distinguishes public, forwarded-link and named viewers in the rehearsal", () => {
  const access = audiences.map(({ id }) => viewers.map((viewer) => canSeeProject(id, viewer.id)));
  expect(access).toEqual([[true, false, false], [true, true, false], [true, true, true]]);
  expect(sponsorChoices.find(({ id }) => id === "independent")?.feedback).toContain("share the original project");
});

describe("first earnings stories", () => {
  for (const opportunity of opportunities) {
    it(`keeps the outcome tied to the evidence in ${opportunity.id}`, () => {
      const player = makeOpportunityPlayer(opportunity);
      function take(state: SimulationState, choiceId: string): SimulationState {
        if (state.stage !== "choices") throw new Error("Expected a choice");
        const selection = { nodeId: state.nodeId, choiceId };
        const feedback = player.transition(state, { type: "choose", ...selection });
        expect(feedback).toMatchObject({ stage: "feedback", feedback: expect.any(String) });
        return player.transition(feedback, { type: "continue", ...selection });
      }

      const later = take(player.start(), "look");
      expect(take(later, "sender")).toMatchObject({ stage: "exit", outcome: "inconclusive",
        feedback: opportunity.reasonToPause });
      expect(take(later, "independent")).toMatchObject({ stage: "exit", prompt: opportunity.observed,
        outcome: opportunity.id === "weekend-job" ? "completed" : "inconclusive" });
      expect(take(later, "help")).toMatchObject({ stage: "exit", feedback: expect.stringContaining("separate contact") });
      expect(take(later, "decline")).toMatchObject({ stage: "exit", feedback: expect.stringContaining("won’t use") });
      expect(take(player.start(), "pause")).toMatchObject({ stage: "exit" });
    });
  }
});

it.each([[creator, CreatorStudio], [earnings, FirstEarningsLab]] as const)(
  "registers a draft dark route and exposes only the cited, non-interactive source links",
  (manifest, Screen) => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(capabilityVisible(manifest, true)).toBe(true);
    expect(capabilityVisible(manifest, false)).toBe(false);
    const html = renderToStaticMarkup(React.createElement(Screen));
    for (const id of manifest.sourceIds) {
      const { url, consulted } = JSON.parse(readFileSync(`content/sources/household-creative-ai/${id}.json`, "utf8"));
      expect(html).toContain(url);
      expect(html).toContain(consulted);
    }
    expect(html).not.toMatch(/<form|<textarea|type="(?:text|file|email)"/);
  },
);
