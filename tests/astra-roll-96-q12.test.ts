import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SIGNPOST, signpostHash, SIGNPOST_SHA256 } from "../lib/signpost";
import { TOOL_SAFETY_LINES } from "../lib/safety/tool-lines";
import { EMERGENCY_LINES } from "../lib/safety/help-page-lines";
import { getLibrary } from "../lib/ask/library";
import { screen } from "../lib/ask/rules";
import { answerOffline } from "../lib/ask/answer";
import { isHighRisk, reviewersOk } from "../lib/blocks/schema";
import { planPublish, type PublishRequest } from "../lib/blocks/publish";
import { loadBlock } from "../lib/blocks/registry";

/** Astra roll-96 Q12, findings J01-1, J01-2 and J01-6 (J01-3 to J01-5 belong to the research hub). */

const OLD_POLICE = "Urgent but not life-threatening — **101**";

describe("J01-1: the signpost sends a crime happening now to 999, not 101", () => {
  const plainText = (text: string) => text.replace(/\*\*/g, "");
  it("uses the site's shared police line word for word, and the old split is gone", () => {
    expect(SIGNPOST).not.toContain(OLD_POLICE);
    expect(SIGNPOST).not.toMatch(/not life-threatening/i);
    expect(plainText(SIGNPOST)).toContain(TOOL_SAFETY_LINES.POLICE);
    expect(signpostHash()).toBe(SIGNPOST_SHA256);
  });

  it("puts a crime in progress with 999, before 101 is mentioned", () => {
    const police = plainText(SIGNPOST.split("\n").find((line) => line.includes("999"))!);
    expect(police.indexOf("a crime is happening now")).toBeGreaterThan(-1);
    expect(police.indexOf("a crime is happening now")).toBeLessThan(police.indexOf("101"));
    expect(police).toMatch(/^- Call 999 now if/);
    expect(police).toContain("If it isn't an emergency, call the police on 101 now.");
    // The Northern Ireland line straight after the first 101, as on every page.
    expect(police).toContain(`101 now. ${EMERGENCY_LINES.NI_101}`);
  });

  it("reaches Ask and the published disclosure scripts in the same words", () => {
    const passage = getLibrary().find((p) => p.id === "emergency:signpost#1")!;
    expect(passage.text).toContain("a crime is happening now");
    expect(passage.text).not.toMatch(/not life-threatening/i);
    const scripts = readFileSync("content/playbooks/disclosure-scripts.mdx", "utf8");
    expect(scripts).not.toContain(OLD_POLICE);
    expect(plainText(scripts)).toContain(TOOL_SAFETY_LINES.POLICE);
    expect(plainText(scripts)).toContain(`101 now. ${EMERGENCY_LINES.NI_101}`);
    // No route line anywhere in the scripts sends urgent danger to 101.
    expect(scripts).not.toMatch(/urgent but not life-threatening|immediate or urgent danger/i);
  });
});

describe("J01-2: Ask routes direct disclosures to official help before retrieval", () => {
  // Astra's reproductions, then other ordinary ways of saying the same things.
  const disclosures = [
    "My child was raped", "My daughter doesn't want to live", "My son wants to end it all", "Blackmailer",
    "my daughter doesnt want to live anymore", "he wants to end it all", "my son was sexually assaulted",
    "someone is blackmailing her", "my son is being blackmailed", "she got groped at a party", "my daughter is suicidal",
    "she says she wants to unalive herself", "my son keeps cutting his arms", "he took loads of paracetamol",
    "i need help now", "my daughter sucide", "MY CHILD WAS RAPED.", "my kid was molested",
    // The reviewer's active-voice disclosures (review of 938992b5).
    "someone touched my son inappropriately", "my daughter told me her coach touched her",
    "my son says a man exposed himself to him", "he raped her", "a man groped my daughter on the bus",
    "my son was attacked on the way home", "my daughter got stabbed", "she was raped after watching a film at his house",
  ];
  it.each(disclosures)("%s is an emergency", (question) => {
    expect(screen(question)).toEqual({ kind: "emergency" });
  });

  it("never gives one of them the ambiguous-question refusal", async () => {
    for (const question of disclosures.slice(0, 4)) {
      expect(await answerOffline(question), question).toEqual({ status: "emergency" });
    }
  });

  it("doesn't treat games, devices, films or ratings as a disclosure", () => {
    for (const question of [
      "my son's Fortnite account got attacked", "phone attacked by malware", "son got stabbed in GTA",
      "stop my son watching rape scenes in films", "what does Netflix rate shows with sexual assault",
      "is there sexual assault in this game's age rating",
    ]) expect(screen(question).kind, question).not.toBe("emergency");
  });

  it("still answers ordinary questions", () => {
    for (const question of [
      "What should I do about a Hi Mum text asking for money?", "How do I turn on Family Pairing on TikTok?",
      "How do I stop strangers adding my child to WhatsApp groups?", "How do I set screen time on an iPad?",
      "How do I block adult websites on the router?", "What age is WhatsApp for?", "Should my son have a smartwatch?",
    ]) expect(screen(question).kind, question).toBe("ok");
  });
});

describe("J01-6: the second-reviewer rule reads ordinary high-risk wording", () => {
  const neutral = { id: "action.reporting-help.13-18", blockType: "action" as const, slot: "top3" as const };
  it.each([
    ["self harm"], ["self_harm"], ["Self Harm"], ["suicidal thoughts"], ["deepfake images"], ["deep fake images"],
    ["fake nude images"], ["sexual exploitation"], ["sexually exploited"], ["blackmailed"], ["groomer"], ["sextorted"],
    ["indecent images"], ["nudes"], ["raped"], ["overdosed"],
  ])("a concern of %s makes a block high-risk", (concern) => {
    expect(isHighRisk({ ...neutral, concerns: [concern] })).toBe(true);
    expect(isHighRisk({ ...neutral, concerns: [] }, `Talk about ${concern} calmly.`)).toBe(true);
  });

  it("keeps everyday blocks ordinary", () => {
    for (const text of ["a calm chat about screen time", "harmless games", "set up family sharing", "a fake account settings menu"]) {
      expect(isHighRisk({ ...neutral, concerns: [] }, text), text).toBe(false);
    }
  });

  it("publication and selection both refuse the author as their own checker", () => {
    const tiktok = loadBlock("platform.tiktok.13-18")!.block;
    const block = { ...tiktok, concerns: ["suicidal thoughts"] };
    const req: PublishRequest = { author: "Alex Editor", checker: "Alex Editor", publishedAt: "2026-07-11", reviewBy: "2027-01-11", confirmHighRisk: true, now: "2026-07-11T09:00:00.000Z" } as PublishRequest;
    const decision = planPublish(block, req, { lintViolations: 0 });
    expect(decision.ok).toBe(false);
    expect(decision.errors.join(" ")).toMatch(/HIGH-RISK block — the checker must be a second person/);
    expect(reviewersOk({ ...block, publishedBy: "Alex Editor", checkedBy: "Alex Editor" }, block.body)).toBe(false);
    expect(reviewersOk({ ...block, publishedBy: "Alex Editor", checkedBy: "Sam Editor" }, block.body)).toBe(true);
  });
});
