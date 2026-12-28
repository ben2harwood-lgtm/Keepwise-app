import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The full version, for when keeping answers is switched on.
vi.mock("../../lib/first-phone/keep-switch", () => ({ KEEP_ANSWERS: true }));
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

  it("with answers in the file too, the kept answers, their Keep tick and their dated steps all stay (review, 25 Dec)", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    const progress = JSON.stringify({ version: 2, activeStage: "today", completed: { [schema.phoneStepKeys[0]]: "2026-12-20" } });
    data.set(PROGRESS_KEY, progress);
    const file = { ...emptyBackup(schema), choices: other };
    file.progress.completed[schema.phoneStepKeys[1]] = "2026-12-01";
    member.restoreBackup(file, schema);
    // The Keep box reflects what is stored: ticked, with the kept answers shown, now and after a reload.
    expect(answers.readAnswers()).toEqual(kept);
    expect(answers.answersKept()).toBe(true);
    expect(data.get(PROGRESS_KEY)).toBe(progress);
    member.restoreBackup(file, schema);
    vi.resetModules();
    const fresh = await import("../../lib/first-phone/browser");
    expect(fresh.readAnswers()).toEqual(kept);
    expect(fresh.answersKept()).toBe(true);
  });

  it("without kept answers, the file's answers and steps restore for this tab as before", async () => {
    const { answers, member } = await modules();
    const file = { ...emptyBackup(schema), choices: other };
    file.progress.completed[schema.phoneStepKeys[1]] = "2026-12-01";
    member.restoreBackup(file, schema);
    expect(answers.readAnswers()).toEqual(other);
    expect(answers.answersKept()).toBe(false);
    expect(JSON.parse(data.get(PROGRESS_KEY)!)).toEqual(file.progress);
  });

  it("Clear everything still removes them", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    member.restoreBackup(emptyBackup(schema), schema, { clear: true });
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(answers.readAnswers()).toBeNull();
  });

  it("a restore changes nothing after a removal the browser wouldn't confirm (Astra Q18 J01-2)", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    const { getItem, removeItem } = window.localStorage;
    window.localStorage.getItem = window.localStorage.removeItem = () => { throw new Error("blocked"); };
    expect(() => answers.setAnswers(null)).toThrow("Could not confirm");
    Object.assign(window.localStorage, { getItem, removeItem });
    // Another tab has saved healthy answers since.
    const healthy = JSON.stringify({ keep: true, choices: other });
    data.set(STORAGE_KEY, healthy);
    const before = new Map(data);
    expect(() => member.readBackup(schema)).toThrow();
    expect(() => member.restoreBackup(emptyBackup(schema), schema)).toThrow("Could not read");
    expect(data).toEqual(before);
    member.restoreBackup(emptyBackup(schema), schema, { clear: true });
    expect(data.has(STORAGE_KEY)).toBe(false);
  });

  it("a restore still clears a kept record that can't be read, as the error message promises", async () => {
    const { answers, member } = await modules();
    data.set(STORAGE_KEY, "{not json");
    member.restoreBackup(emptyBackup(schema), schema);
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(answers.readAnswers()).toBeNull();
  });

  it("changes nothing when the browser won't say what is kept (roll-6 J01-2)", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    const before = new Map(data);
    const get = window.localStorage.getItem;
    window.localStorage.getItem = () => { throw new Error("blocked"); };
    expect(() => member.restoreBackup({ ...emptyBackup(schema), choices: other }, schema)).toThrow("blocked");
    window.localStorage.getItem = get;
    expect(data).toEqual(before);
    expect(answers.readAnswers()).toEqual(kept);
  });

  it("puts everything back when a removal does nothing (roll-6 J01-3)", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    data.set(PROGRESS_KEY, JSON.stringify({ version: 2, activeStage: "today", completed: {} }));
    const before = new Map(data);
    window.localStorage.removeItem = (k) => { if (k !== STORAGE_KEY) data.delete(k); };
    expect(() => member.restoreBackup(emptyBackup(schema), schema, { clear: true })).toThrow("did not change");
    expect(data).toEqual(before);
    expect(answers.readAnswers()).toEqual(kept);
  });

  it("says so when putting things back fails too (roll-6 J01-3)", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    let writes = 0;
    const set = window.localStorage.setItem;
    window.localStorage.setItem = (k, v) => { if (++writes > 1) throw new Error("full"); set(k, v); };
    window.localStorage.removeItem = (k) => { data.delete(k); if (k === STORAGE_KEY) throw new Error("blocked"); };
    expect(() => member.restoreBackup(emptyBackup(schema), schema, { clear: true })).toThrow(member.NotPutBack);
  });
});

describe("The restore preview stays truthful while answers are kept here (review, 25 Dec)", () => {
  it("leaves out \"First-phone answers included\" when the file's answers won't be applied", async () => {
    const { restoredAnswersLine } = await import("../../components/MemberHousehold");
    expect(restoredAnswersLine(true, true)).toBeNull();
    expect(restoredAnswersLine(true, false)).toBe("First-phone answers included.");
    expect(restoredAnswersLine(false, true)).toBe("No first-phone answers in this download.");
  });
});
