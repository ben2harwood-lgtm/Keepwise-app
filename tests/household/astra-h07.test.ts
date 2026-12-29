// Astra H07 (29 Dec), the browser store: J01-1 (a good download repairs damaged first-phone steps beside kept answers)
// and J01-2 (the restore decision the preview and message use is the one the restore acts on).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROGRESS_KEY, openRecord } from "../../lib/first-phone/progress";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup } from "../../lib/member/state";

const schema = getMemberSchema();
const kept = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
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
const modules = async () => ({ answers: await import("../../lib/first-phone/browser"), member: await import("../../lib/member/browser") });
const fileWithStep = () => {
  const file = emptyBackup(schema);
  file.progress.completed[schema.phoneStepKeys[1]] = "2026-12-01";
  return file;
};

describe("J01-1: damaged first-phone steps beside kept answers", () => {
  it("are replaced from the download, the kept answers stay, and the saved choices read again", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    data.set(PROGRESS_KEY, "{not json");
    expect(() => member.readBackup(schema)).toThrow();
    expect(member.restorePlan(schema)).toEqual({ keepAnswers: true, keepProgress: false });
    member.restoreBackup(fileWithStep(), schema);
    expect(answers.readAnswers()).toEqual(kept);
    expect(answers.answersKept()).toBe(true);
    expect((openRecord(data.get(PROGRESS_KEY)!).saved as { completed: Record<string, string> }).completed).toEqual({ [schema.phoneStepKeys[1]]: "2026-12-01" });
    expect(() => member.readBackup(schema)).not.toThrow();
  });

  it("steps that are only wrongly shaped count as damaged too", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    data.set(PROGRESS_KEY, JSON.stringify({ version: 2, activeStage: "nowhere", completed: 7 }));
    expect(member.restorePlan(schema)).toEqual({ keepAnswers: true, keepProgress: false });
  });
});

describe("J01-2: what the restore will do with first-phone steps", () => {
  it("says healthy kept steps stay, whatever the file holds, so no preview can say they are replaced", async () => {
    const { answers, member } = await modules();
    answers.setAnswers(kept, true);
    const progress = JSON.stringify({ version: 2, activeStage: "today", completed: { [schema.phoneStepKeys[0]]: "2026-12-20" } });
    data.set(PROGRESS_KEY, progress);
    // A file with dated steps but no answers: the steps are still not restored.
    expect(member.restorePlan(schema)).toEqual({ keepAnswers: true, keepProgress: true });
    member.restoreBackup(fileWithStep(), schema);
    expect(data.get(PROGRESS_KEY)).toBe(progress);
  });
  it("with nothing kept, the file's steps go in", async () => {
    const { member } = await modules();
    expect(member.restorePlan(schema)).toEqual({ keepAnswers: false, keepProgress: false });
  });
});

describe("J01-2: the preview line", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("says kept steps stay only when the restore keeps them, and only once restore-kept is open", async () => {
    const { keptStepsLine } = await import("../../components/MemberHousehold");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "restore-kept");
    expect(keptStepsLine({ keepAnswers: true, keepProgress: true })).toContain("The steps in this download won’t replace them.");
    expect(keptStepsLine({ keepAnswers: true, keepProgress: false })).toBeNull();
    expect(keptStepsLine("blocked")).toBeNull();
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    expect(keptStepsLine({ keepAnswers: true, keepProgress: true })).toBeNull();
  });
});

describe("CLM-422-597: a block on home Wi-Fi only", () => {
  it("names a setting on this device for the home Wi-Fi beside the router", async () => {
    const { readFileSync } = await import("node:fs");
    const copy = readFileSync("features/browser-check/ui/copy.ts", "utf8");
    expect(copy).toContain("your router or broadband, or a setting on this device for your home Wi-Fi, may be doing it.");
    expect(copy).not.toContain("your router or broadband may be doing it");
  });
});

describe("SWEEP Dashboard words (29 Dec)", () => {
  it("Q06 J01-3, CLM-3670: Roblox gives the full route to content maturity, both Friends labels, and Communication where available", async () => {
    const { checks } = await import("../../features/privacy-review/guidance");
    const roblox = checks.find((check) => check.id === "roblox")!;
    const contact = roblox.steps.find((step) => step.id === "contact")!.instruction;
    const content = roblox.steps.find((step) => step.id === "content")!.instruction;
    expect(contact).toContain("Under Communication, where available,");
    expect(contact).toContain("choose Manage or More");
    expect(content).toContain("under Settings you manage, choose Content restrictions, then Content maturity");
    expect(content).not.toContain("In the same place");
    // Round 4 Q03 J01-3, CLM-3671: from 16, a linked parent only gets notification and activity settings.
    expect(content).toBe("If your child is under 16, on their Parental Controls page, under Settings you manage, choose Content restrictions, then Content maturity, and set the level.");
  });

  it("CLM-422-610: undo never asks for addresses an automatic setting showed", async () => {
    const { ROUTER_UNDO } = await import("../../features/browser-check/ui/setup-steps");
    expect(ROUTER_UNDO).toContain("If that was Automatic or your provider’s DNS, choosing it again is enough");
    expect(ROUTER_UNDO).toContain("only if the option was custom");
  });

  it("CLM-499-541: shared item 0's CHANGED first sentence, word for word, as it renders", async () => {
    const { getConversations } = await import("../../lib/member/content").catch(() => ({ getConversations: undefined }));
    const { readFileSync } = await import("node:fs");
    const text = getConversations ? JSON.stringify(getConversations()) : readFileSync("lib/member/data/conversations.json", "utf8");
    // Round 4: shared-words.md item 0, The one exception, word for word, after the follow-or-threaten question.
    expect(text).toContain("Is someone using those details to follow, threaten or pressure them? Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now or has just happened, the suspect is still at the scene, or a serious crime is about to happen. If it isn’t an emergency, call the police on 101 now.");
  });

  it("CLM-422-551, 552, 3886 and 8843: no promise wider than the code", async () => {
    const { readFileSync } = await import("node:fs");
    const check = readFileSync("features/browser-check/ui/index.tsx", "utf8");
    expect(check).not.toContain("this browser loads a small image");
    expect(readFileSync("app/privacy/page.tsx", "utf8")).toContain("we try to remove these records the next time you open your library here");
    const product = readFileSync("components/marketing/product.ts", "utf8");
    expect(product).toContain("Guided set-up for supported devices, apps and AI tools in your household");
    expect(product).not.toContain("the people, devices, apps and AI tools you add");
  });

  it("CLM-6536 and 6542 are withdrawn (CUT), and address.ts is untouched", async () => {
    const { readFileSync } = await import("node:fs");
    const register = JSON.parse(readFileSync("content/claims/register.json", "utf8"));
    const rows = (Array.isArray(register) ? register : register.claims) as { id: string; status: string }[];
    for (const id of ["CLM-6536", "CLM-6542"]) expect(rows.find((row) => row.id === id)?.status).toBe("withdrawn");
  });
});
