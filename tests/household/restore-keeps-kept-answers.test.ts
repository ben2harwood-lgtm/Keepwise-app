import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "../../lib/first-phone/choices";
import { PROGRESS_KEY } from "../../lib/first-phone/progress";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup } from "../../lib/member/state";

// A08 F3 / B03 F1 (practice check, 25 Dec): restoring a household copy deleted first-phone answers this device was
// keeping. A restore never deletes kept answers now; only the parent's own Keep tick (or Clear everything) changes them.
const schema = getMemberSchema();
const kept = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
const other = { ageBand: "13-14", childPhone: "android", parentPhone: "android", apps: ["youtube"] } as never;
let data: Map<string, string>;

beforeEach(() => {
  vi.resetModules();
  data = new Map();
  vi.stubGlobal("window", { localStorage: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  }, dispatchEvent: () => true });
});
afterEach(() => { vi.unstubAllGlobals(); });

async function modules() {
  return { answers: await import("../../lib/first-phone/browser"), member: await import("../../lib/member/browser") };
}

describe("Restoring a household copy keeps first-phone answers kept on this device", () => {
  it("keeps them, and their dated steps, when the file holds no answers", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    const progress = JSON.stringify({ version: 2, activeStage: "today", completed: { [schema.phoneStepKeys[0]]: "2026-12-20" } });
    data.set(PROGRESS_KEY, progress);
    member.restoreBackup(emptyBackup(schema), schema);
    expect(answers.readAnswers()).toEqual(kept);
    expect(answers.answersKept()).toBe(true);
    expect(data.get(PROGRESS_KEY)).toBe(progress);
    vi.resetModules();
    expect((await import("../../lib/first-phone/browser")).readAnswers()).toEqual(kept);
  });

  it("shows the file's answers in this tab without deleting the kept ones: the file holds no Keep tick", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    member.restoreBackup({ ...emptyBackup(schema), choices: other }, schema);
    expect(answers.readAnswers()).toEqual(other);
    expect(answers.answersKept()).toBe(false);
    expect(data.has(STORAGE_KEY)).toBe(true);
    // A second restore does not delete them either.
    member.restoreBackup({ ...emptyBackup(schema), choices: other }, schema);
    vi.resetModules();
    expect((await import("../../lib/first-phone/browser")).readAnswers()).toEqual(kept);
  });

  it("the parent's Keep tick replaces them with the restored answers", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    member.restoreBackup({ ...emptyBackup(schema), choices: other }, schema);
    answers.setAnswers(answers.readAnswers(), true);
    vi.resetModules();
    expect((await import("../../lib/first-phone/browser")).readAnswers()).toEqual(other);
  });

  it("Clear everything still removes them", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    member.restoreBackup(emptyBackup(schema), schema, { clear: true });
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(answers.readAnswers()).toBeNull();
  });

  it("a restore still clears a kept record that can't be read, as the error message promises", async () => {
    const { answers, member } = await modules();
    data.set(STORAGE_KEY, "{not json");
    member.restoreBackup(emptyBackup(schema), schema);
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(answers.readAnswers()).toBeNull();
  });
});
