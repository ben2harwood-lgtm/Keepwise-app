import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PaperActivity } from "../../components/academy/PaperActivity";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { isLaunchPath } from "../../lib/launch";
import { describe, expect, it } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { parseMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import { ACADEMY_SLICE, ACTIVITY_KEYS, EMPTY_ACADEMY, MAX_ACADEMY_CHARS, doneIn, markActivity, readAcademyProgress } from "../../lib/academy/progress";
import { TRACKS, TRACK_IDS, activityRoute, findActivity } from "../../lib/academy/tracks";
import type { Step } from "../../components/course/types";

const today = "2026-12-07";
const text = (step: Step): string[] => {
  const out: string[] = [step.title];
  if (step.kind === "read" || step.kind === "end") out.push(...step.body);
  if (step.kind === "choice") {
    if (step.lead) out.push(step.lead);
    if (step.message) out.push(step.message.text);
    for (const c of step.cards ?? []) out.push(c.text);
    for (const o of step.options) out.push(o.label, o.feedback);
  }
  if (step.kind === "say") out.push(step.prompt, ...step.example);
  return out;
};

describe("academy progress record", () => {
  it("is a core member slice", () => {
    expect(sliceReaders[ACADEMY_SLICE]).toBe(readAcademyProgress);
  });

  it("keeps only known activities and days", () => {
    const key = ACTIVITY_KEYS[0];
    let p = markActivity(EMPTY_ACADEMY, key, true, today);
    expect(p.done).toEqual({ [key]: today });
    expect(markActivity(p, key, true, "2026-12-09").done[key]).toBe(today); // keeps the first day
    expect(markActivity(p, "8-10/made-up", true, today)).toBe(p);
    expect(markActivity(p, key, true, "soon")).toBe(p);
    expect(readAcademyProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
    expect(doneIn(p, "8-10")).toBe(1);
    p = markActivity(p, key, false, today);
    expect(p.done).toEqual({});
  });

  it("rejects names, answers, scores and anything extra", () => {
    const key = ACTIVITY_KEYS[0];
    expect(readAcademyProgress({ version: 1, done: { [key]: today } })).not.toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: today }, child: "Sam" })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: "Sam" } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [`${key}/score`]: today } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: { day: today, answer: 2 } } })).toBeNull();
    expect(readAcademyProgress({ version: 2, done: {} })).toBeNull();
    expect(readAcademyProgress(JSON.parse(`{"version":1,"done":{"__proto__":"${today}"}}`))).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { toString: today } })).toBeNull();
    expect(readAcademyProgress({ version: 1, done: { [key]: "2026-02-30" } })).toBeNull();
  });

  it("goes through the member record: valid kept, tampered dropped, cleared when empty", () => {
    const schema = { ...getMemberSchema(), sliceReaders };
    const key = ACTIVITY_KEYS[0];
    const member = (slice: unknown) => parseMember({ version: 2, lessons: {}, tools: {}, practice: {}, slices: { [ACADEMY_SLICE]: slice } }, schema);
    const valid = member({ version: 1, done: { [key]: today } });
    expect(valid?.version === 2 && valid.slices[ACADEMY_SLICE]).toEqual({ version: 1, done: { [key]: today } });
    for (const bad of [{ version: 1, done: { [key]: today }, name: "Sam" }, { version: 1, done: { [key]: "2026-02-30" } }, { version: 1, done: { toString: today } }]) {
      const read = member(bad);
      expect(read === null || (read.version === 2 && read.slices[ACADEMY_SLICE] === undefined)).toBe(true);
    }
    // After Undo of the only activity the record is empty, and the UI deletes the slice rather than store it.
    expect(markActivity(markActivity(EMPTY_ACADEMY, key, true, today), key, false, today).done).toEqual({});
  });

  it("fits the slice budget with every activity done", () => {
    const all = { version: 1 as const, done: Object.fromEntries(ACTIVITY_KEYS.map((k) => [k, today])) };
    expect(JSON.stringify(all).length).toBeLessThanOrEqual(MAX_ACADEMY_CHARS);
    expect(readAcademyProgress(all)).toEqual(all);
  });
});

describe("academy tracks", () => {
  });

  it("keeps the original bike photo’s location and has Mia share a checked retake", () => {
    const { activity } = findActivity("13-14", "what-your-photo-carries")!;
    const bike = activity.practice.find((s) => s.kind === "choice" && s.lead?.includes("7 Oak Road"));
    if (bike?.kind !== "choice") throw new Error("Missing bike caption choice");

    expect(bike.lead).toMatch(/setting off.*first photo still has its saved location.*retakes.*checks.*no saved location.*posts the new photo/i);
    const yes = bike.options.find((o) => o.label.startsWith("Yes."));
    expect(yes?.outcome).toBe("retry");
    expect(yes?.feedback).toContain("The new photo has no saved location.");
    expect(bike.options.find((o) => o.outcome === "next")?.label).toContain("The caption and the sign");
