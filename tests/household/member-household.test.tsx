import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import React, { type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemberHousehold } from "../../components/MemberHousehold";
import { MemberChanges } from "../../components/MemberChanges";
import { hasLibraryAccess, type AccessUser } from "../../lib/access";
import { answersAreFor, setAnswers } from "../../lib/first-phone/browser";
import { sliceReaders } from "../../features/_shell/generated-state";
import { ACADEMY_SLICE, ACTIVITY_KEYS } from "../../lib/academy/progress";
import { COURSE_PROGRESS_KEY } from "../../lib/course/progress";
import { STORAGE_KEY, type FirstPhoneChoices } from "../../lib/first-phone/choices";
import { apps, pairings, steps } from "../../lib/first-phone/facts";
import { buildFirstPhonePlan } from "../../lib/first-phone/plan";
import { EMPTY_PROGRESS, PROGRESS_KEY, setTick, withProgress } from "../../lib/first-phone/progress";
import { keysFor } from "../../components/FirstPhoneWalkthrough";
import { markDone, startMap, updatePerson } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { readBackup, restoreBackup } from "../../lib/member/browser";
import { getCourses, getMemberSchema, getTools } from "../../lib/member/content";
import { emptyBackup, MEMBER_KEY, MEMBER_SLICES_KEY, toolDefaults } from "../../lib/member/state";
import { EMPTY, PROGRAMMES_SLICE, start } from "../../lib/programmes/state";
import { TICKS_KEY } from "../../lib/household/check-in-ticks";

// Exercise the real controls in the Node runner, retaining state and refs between renders (as in FIN-T2).
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useState(initial: unknown) {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === "function" ? initial() : initial;
    return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = value; }];
  },
  useRef(initial: unknown) {
    const i = hooks.cursor++;
    return hooks.slots[i] ??= { current: initial };
  },
  useEffect(effect: () => void) {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = effect();
  },
}));
const sharing = vi.hoisted(() => ({
  sharingState: vi.fn(), sharingHint: vi.fn(), markClearedHere: vi.fn(),
}));
vi.mock("../../lib/sync/client", () => sharing);

const schema = { ...getMemberSchema(), sliceReaders };
const day = "2026-12-10";
const courseProgress = JSON.stringify({ version: 1, done: { "the-voice-and-the-ask": day } });
const all = "Clear everything saved in this browser";
const mapOnly = "Clear only the household map";
const bytes = new Map<string, string>();
const storage = {
  getItem: vi.fn((key: string) => bytes.get(key) ?? null),
  setItem: vi.fn((key: string, value: string) => { bytes.set(key, value); }),
  removeItem: vi.fn((key: string) => { bytes.delete(key); }),
};
const network = vi.fn();
const session = vi.fn();
function screen(props?: {
  courses?: { id: string; title: string; lessons: { title: string }[] }[];
  tools?: { id: string; title: string }[];
}) {
  hooks.cursor = 0;
  const tree = MemberHousehold({
    schema,
    facts: { apps, pairings, steps },
    courses: props?.courses ?? [],
    tools: props?.tools ?? [],
  });
  const nodes: ReactElement[] = [];
  function visit(node: ReactNode) {
    React.Children.forEach(node, child => {
      if (!React.isValidElement<{ children: ReactNode }>(child)) return;
      nodes.push(child);
      visit(child.props.children);
    });
  }
  visit(tree);
  const dialogNode = nodes.find(node => node.type === "dialog")!;
  return {
    tree,
    html: renderToStaticMarkup(tree),
    dialog: renderToStaticMarkup(dialogNode),
    dialogNode,
    // The page's message, under whichever fold it belongs to ("Keep a copy" or "Clear everything"). It shows once.
    status: nodes.filter(node => node.props["aria-live"] === "polite").map(node => node.props.children).join(""),
    button(label: string) {
      return nodes.find(node => node.type === "button" && node.props.children === label);
    },
    click(label: string) {
      const button = nodes.find(node => node.type === "button" && node.props.children === label);
      expect(button, label).toBeDefined();
      expect(button!.props.disabled).toBeFalsy();
      return button!.props.onClick();
    },
    restore(file: File) {
      return nodes.find(node => node.props.type === "file")!.props.onChange({ currentTarget: { files: [file] } });
    },
  };
}

beforeEach(() => {
  hooks.slots = [];
  bytes.clear();
  sharing.markClearedHere.mockResolvedValue("private");
  sharing.sharingState.mockResolvedValue("private");
  sharing.sharingHint.mockReturnValue(null);
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("navigator", { locks: { request: async (_name: string, options: unknown, work?: () => unknown) => await (work ?? options as () => unknown)() } });
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: storage, fetch: network }));
  Object.defineProperty(window, "sessionStorage", { get: session });
  const backup = emptyBackup(schema);
  if (backup.version !== 2) throw new Error("Expected household slices");
  backup.choices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["youtube"] };
  backup.progress.completed[schema.phoneStepKeys[0]] = day;
  backup.member.lessons[schema.lessonKeys[0]] = day;
  backup.member.practice[schema.practice[0].id] = "1";
  backup.member.tools["gaming-spending"] = toolDefaults(getTools().find(tool => tool.id === "gaming-spending")!);
  const map = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { ai: ["chatgpt"] });
  backup.member.slices = storeHousehold({
    [PROGRAMMES_SLICE]: start(EMPTY, map, "first-ai-app", "p2", "chatgpt", day),
    [ACADEMY_SLICE]: { version: 1, done: { [ACTIVITY_KEYS[0]]: day } },
  }, markDone(map, "codeword", 1, day));
  restoreBackup(backup, schema);
  bytes.set(COURSE_PROGRESS_KEY, courseProgress);
  bytes.set("unrelated", "kept");
  bytes.set("session", "unchanged");
  screen();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  expect(network).not.toHaveBeenCalled();
  expect(session).not.toHaveBeenCalled();
  expect(bytes.get("session")).toBe("unchanged");
  expect(bytes.get("unrelated")).toBe("kept");
  for (const method of [storage.getItem, storage.setItem, storage.removeItem]) {
    const keys = [MEMBER_KEY, MEMBER_SLICES_KEY, STORAGE_KEY, PROGRESS_KEY];
    if (method !== storage.setItem) keys.push(COURSE_PROGRESS_KEY);
    for (const [key] of method.mock.calls) expect(keys).toContain(key);
  }
});

describe("first-phone answers kept for this visit only", () => {
  const answers: FirstPhoneChoices = { ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: ["roblox"] };
  beforeEach(() => {
    setAnswers(answers);
    hooks.slots = [];
    hooks.cursor = 0;
    vi.clearAllMocks();
  });

  it("shows the plan and includes the answers in the household download without saving them", async () => {
    screen();
    const view = screen();
    expect(renderToStaticMarkup(view.tree)).toContain("Your set-up and conversation steps");
    vi.stubGlobal("document", { createElement: () => ({ click: vi.fn() }) });
    const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:fixture");
    await view.click("Download household JSON");
    await vi.waitFor(() => expect(url).toHaveBeenCalled());
    const blob = url.mock.calls[0][0];
    if (!(blob instanceof Blob)) throw new Error("Expected a JSON download");
    expect(JSON.parse(await blob.text()).choices).toEqual(answers);
    expect(bytes.has(STORAGE_KEY)).toBe(false);
  });

  it("matches source consultations against the same temporary phone and apps", () => {
    const source = { id: "one", title: "Matched source", href: "#one", consultedOn: day, childPhone: "android", app: "roblox" };
    const consultations = [source, { ...source, id: "two", title: "Other source", app: "youtube" }];
    MemberChanges({ consultations });
    hooks.cursor = 0;
    const html = renderToStaticMarkup(MemberChanges({ consultations }));
    expect(html).toContain("Matched source");
    expect(html).not.toContain("Other source");
    expect(bytes.has(STORAGE_KEY)).toBe(false);
  });
});

describe("first-phone re-check date on the household page", () => {
  const family: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["youtube"] };
  const keys = keysFor(buildFirstPhonePlan(family, "2026-12-01"));

  function renderAt(isoTime: string, progress: ReturnType<typeof readBackup>["progress"]) {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(isoTime));
    restoreBackup({ ...readBackup(schema), choices: family, progress }, schema);
    // An adult has said that these answers are for both children.
    for (const child of [1, 2]) answersAreFor(child, family);
    hooks.slots = [];
    hooks.cursor = 0;
    screen();
    return renderToStaticMarkup(screen().tree);
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  it("marks incomplete estimates provisional instead of showing an unlabelled moving pack date", () => {
    const html = renderAt("2026-12-11T12:00:00Z", EMPTY_PROGRESS);
    expect(html).toContain("Provisional: about 10 January 2027 if you finish today");
    expect(html).not.toContain("Re-check date in a pack made today");
    expect(html).not.toContain("2027-01-10");
  });

  it("keeps one completion-based date (31 Dec) when reopened later (11 Dec) and isolates siblings", () => {
    const completedOnDec1 = keys.reduce(
      (progress, key, index) => setTick(progress, key, true, index === 0 ? "2026-12-01" : "2026-11-29"),
      EMPTY_PROGRESS,
    );
    const childOneComplete = withProgress({ version: 3, child: 1, completed: {} }, "iphone", completedOnDec1);

    const htmlChild1 = renderAt("2026-12-11T12:00:00Z", childOneComplete);
    expect(htmlChild1).toContain("31 December 2026");
    expect(htmlChild1).not.toContain("10 January 2027");
    expect(htmlChild1).not.toContain("2027-01-10");
    expect(htmlChild1).not.toContain("Provisional");

    const htmlChild2 = renderAt("2026-12-11T12:00:00Z", { ...childOneComplete, child: 2 });
    expect(htmlChild2).toContain("Provisional: about 10 January 2027 if you finish today");
    expect(htmlChild2).not.toContain("31 December 2026");
  });

  it("does not invent a date when all ticks are undated", () => {
    const undated = { version: 2 as const, activeStage: "today" as const, completed: Object.fromEntries(keys.map((key) => [key, null])) };
    const html = renderAt("2026-12-11T12:00:00Z", undated);
    expect(html).toContain("No completion date was saved. Choose a re-check date together.");
    expect(html).not.toContain("10 January 2027");
    expect(html).not.toContain("2027-01-10");
  });
});

describe("household clear controls", () => {
  it("lists the full scope and cancels without touching storage or sharing", () => {
    const before = new Map(bytes);
    screen().click(all);
    const { dialog, click } = screen();
    for (const text of ["Lessons and progress", "Course progress", "First-phone answers", "Practice", "tools", "household map and its done marks", "Programme progress"]) {
      expect(dialog).toMatch(new RegExp(`<li>[^<]*${text}`, "i"));
    }
    expect(dialog).toContain("You keep both your account and membership");
    click("Cancel");
    expect(screen().dialog).not.toContain("Confirm clear");
    expect(bytes).toEqual(before);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(sharing.sharingState).not.toHaveBeenCalled();
    expect(sharing.sharingHint).not.toHaveBeenCalled();
    expect(sharing.markClearedHere).not.toHaveBeenCalled();
  });

  it("downloads without clearing, clears household and course progress, then restores only the household backup", async () => {
    const before = readBackup(schema);
    const click = vi.fn();
    vi.stubGlobal("document", { createElement: () => ({ click }) });
    const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:fixture");
    screen().click(all);
    await screen().click("Download first");
    expect(click).toHaveBeenCalledOnce();
    expect(readBackup(schema)).toEqual(before);
    const blob = url.mock.calls[0][0];
    if (!(blob instanceof Blob)) throw new Error("Expected a JSON download");
    const file = new File([blob], "household-choices.json");
    // B03 F4 (25 Dec): a download also carries the day it was saved.
    expect(JSON.parse(await file.text())).toEqual({ ...before, savedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    expect(bytes.get(COURSE_PROGRESS_KEY)).toBe(courseProgress);
    await screen().click("Confirm clear everything");
    expect(bytes.has(COURSE_PROGRESS_KEY)).toBe(false);
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
    expect(bytes.has(MEMBER_SLICES_KEY)).toBe(false);
    expect(bytes.has(STORAGE_KEY)).toBe(false);
    await screen().restore(file);
    await screen().click("Replace saved choices");
    expect(readBackup(schema)).toEqual(before);
    expect(bytes.has(COURSE_PROGRESS_KEY)).toBe(false);
  });

  it("clears only the map, its marks and programmes, preserving all other progress and choices", async () => {
    const before = readBackup(schema);
    if (before.version !== 2) throw new Error("Expected household slices");
    expect(Object.keys(before.member.slices).sort()).toEqual(["academy-progress", "household-map", "household-marks", "household-programmes"]);
    screen().click(mapOnly);
    expect(screen().dialog).toContain("Programme progress");
    expect(screen().dialog).not.toMatch(/<li>[^<]*course progress/i);
    await screen().click("Confirm clear map");
    expect(bytes.get(COURSE_PROGRESS_KEY)).toBe(courseProgress);
    expect(storage.getItem).not.toHaveBeenCalledWith(COURSE_PROGRESS_KEY);
    expect(storage.removeItem).not.toHaveBeenCalledWith(COURSE_PROGRESS_KEY);
    before.member.slices = storeHousehold(before.member.slices, null);
    expect(Object.keys(before.member.slices)).toEqual([ACADEMY_SLICE]);
    expect(readBackup(schema)).toEqual(before);
  });

  it("keeps both children's first-phone steps on map clear and removes them on full clear", async () => {
    const first = withProgress({ version: 3, child: 1, completed: {} }, "iphone",
      setTick(EMPTY_PROGRESS, "today:iphone-family-group", true, day));
    const plans = withProgress({ ...first, child: 2 }, "iphone", setTick(EMPTY_PROGRESS, "agreement:come-to-me", true, day));
    restoreBackup({ ...readBackup(schema), progress: plans }, schema);
    screen().click(mapOnly);
    await screen().click("Confirm clear map");
    expect(readBackup(schema).progress).toEqual(plans);
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(readBackup(schema).progress).toEqual(EMPTY_PROGRESS);
  });

  it("reports when the browser keeps course progress after clearing household choices", async () => {
    storage.removeItem.mockImplementation((key) => {
      if (key !== COURSE_PROGRESS_KEY) bytes.delete(key);
    });
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
    expect(bytes.get(COURSE_PROGRESS_KEY)).toBe(courseProgress);
    expect(screen().status).toContain("couldn’t clear course progress");
  });

  it.each([[all, "Confirm clear everything"], [mapOnly, "Confirm clear map"]])("rolls back a failed write and reports it for %s", async (open, confirm) => {
    const before = new Map(bytes);
    const write = storage.setItem.getMockImplementation()!;
    // The first write goes in and the next step fails: a second write for the map, a removal for everything.
    if (open === mapOnly) storage.setItem.mockImplementationOnce(write).mockImplementationOnce(() => { throw new Error("quota"); });
    else storage.removeItem.mockImplementationOnce(() => { throw new Error("quota"); });
    screen().click(open);
    await screen().click(confirm);
    expect(bytes).toEqual(before);
    expect(screen().status).toContain("Your previous data was kept");
  });

  it("refuses an unmarked clear on a shared browser or an unreadable sharing record", async () => {
    const before = new Map(bytes);
    sharing.markClearedHere.mockResolvedValueOnce("unknown").mockRejectedValueOnce(new Error("unreadable"));
    for (const [open, confirm] of [[all, "Confirm clear everything"], [mapOnly, "Confirm clear map"]]) {
      screen().click(open);
      await screen().click(confirm);
      expect(bytes).toEqual(before);
      expect(screen().status).toContain("Nothing was cleared");
    }
    expect(sharing.markClearedHere).toHaveBeenCalledTimes(2);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it.each(["shared", "unknown"])("refuses to replace saved choices when sharing is %s", async (state) => {
    const before = new Map(bytes);
    sharing.sharingState.mockResolvedValueOnce(state);
    await screen().restore(new File([JSON.stringify(emptyBackup(schema))], "empty.json"));
    await screen().click("Replace saved choices");
    expect(screen().status).toContain(state === "shared" ? "Stop sharing" : "nothing was replaced");
    expect(bytes).toEqual(before);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it("leaves the record alone while sharing starts or the pause cannot be recorded", async () => {
    const before = new Map(bytes);
    sharing.sharingHint.mockReturnValueOnce({ state: "starting" });
    sharing.markClearedHere.mockResolvedValueOnce("unknown").mockRejectedValueOnce(new Error("blocked"));
    for (let i = 0; i < 3; i++) {
      screen().click(all);
      await screen().click("Confirm clear everything");
      expect(screen().status).toContain("Nothing was cleared");
    }
    expect(sharing.markClearedHere).toHaveBeenCalledTimes(2);
    expect(bytes).toEqual(before);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it("reports a sharing pause even when the clear rolls back", async () => {
    const before = new Map(bytes);
    sharing.markClearedHere.mockResolvedValueOnce("marked");
    storage.removeItem.mockImplementationOnce(() => { throw new Error("blocked"); });
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(bytes).toEqual(before);
    expect(screen().status).toContain("Your previous data was kept");
    expect(screen().status).toContain("Sharing is paused");
    expect(screen().status).toContain("Stop sharing");
  });

  it.each([[all, "Confirm clear everything"], [mapOnly, "Confirm clear map"]])("marks the sharing pause before writing for %s when supported", async (open, confirm) => {
    sharing.markClearedHere.mockResolvedValueOnce("marked");
    screen().click(open);
    await screen().click(confirm);
    expect(sharing.markClearedHere.mock.invocationCallOrder[0]).toBeLessThan(storage.setItem.mock.invocationCallOrder[0]);
    expect(screen().status).toContain("Sharing is paused");
  });

  it("names course progress among kept items on map-only clear and cancels cleanly via Cancel or Escape", () => {
    const before = new Map(bytes);
    screen().click(mapOnly);
    const opened = screen();
    expect(opened.dialog).toContain("The household map and its done marks");
    expect(opened.dialog).toContain("Programme progress");
    expect(opened.dialog).toContain("You keep your lessons, course progress, first-phone answers and steps, practice, tools and academy progress.");
    expect(opened.dialog).toContain("You keep both your account and membership");
    opened.click("Cancel");
    expect(screen().dialog).not.toContain("Confirm clear");

    screen().click(all);
    const preventDefault = vi.fn();
    screen().dialogNode.props.onCancel({ preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
    expect(screen().dialog).not.toContain("Confirm clear");
    expect(bytes).toEqual(before);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(sharing.markClearedHere).not.toHaveBeenCalled();
  });

  it("disables map-only clear when saved data is unreadable while keeping full clear available to recover", async () => {
    bytes.set(MEMBER_KEY, "{not-valid-json");
    hooks.slots = [];
    screen();
    const corrupt = screen();
    expect(corrupt.button("Download household JSON")?.props.disabled).toBe(true);
    expect(corrupt.button(mapOnly)?.props.disabled).toBe(true);
    expect(corrupt.button(all)?.props.disabled).toBeFalsy();

    corrupt.click(all);
    const dialogView = screen();
    expect(dialogView.button("Download first")?.props.disabled).toBe(true);
    await dialogView.click("Confirm clear everything");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
    expect(screen().button("Download household JSON")?.props.disabled).toBe(false);
    expect(screen().button(mapOnly)?.props.disabled).toBe(false);
  });

  it("keeps paid account cookies, session and access intact across backup, clear and restore of lessons, practice, tools and progress", async () => {
    const courses = getCourses().map(({ id, title, lessons }) => ({ id, title, lessons: lessons.map(({ title }) => ({ title })) }));
    const tools = getTools().map(({ id, title }) => ({ id, title }));
    const paidUser: AccessUser = {
      id: "adult-paid-1",
      email: "fictional@example.test",
      hasPaidPurchase: true,
      isCurrent: true,
      isAdmin: false,
      accessEndsAt: "2027-12-10T00:00:00Z",
    };
    const click = vi.fn();
    const cookieSet = vi.fn();
    let cookieValue = "keepwise_session=paid-session-fixture";
    const fakeDocument = { createElement: () => ({ click }) };
    Object.defineProperty(fakeDocument, "cookie", {
      get: () => cookieValue,
      set: (next: string) => { cookieSet(next); cookieValue = next; },
    });
    vi.stubGlobal("document", fakeDocument);
    const url = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:paid-backup");

    const before = readBackup(schema);
    const initial = screen({ courses, tools });
    expect(initial.html).toContain(courses[0].lessons[0].title);
    expect(initial.html).toContain(tools.find(tool => tool.id === "gaming-spending")!.title);
    expect(initial.html).toContain("Fictional openings are saved for your next visit.");
    expect(initial.html).toContain("Your set-up and conversation steps");

    initial.click(all);
    const downloading = screen({ courses, tools }).click("Download first");
    // Confirm clear waits for the download to finish (Astra B03 J03-3).
    expect(screen({ courses, tools }).button("Confirm clear everything")!.props.disabled).toBe(true);
    await downloading;
    const blob = url.mock.calls[0][0];
    if (!(blob instanceof Blob)) throw new Error("Expected a JSON download");
    const file = new File([blob], "household-choices.json");

    await screen({ courses, tools }).click("Confirm clear everything");
    const cleared = screen({ courses, tools });
    expect(cleared.html).toContain("No lessons marked complete in this browser.");
    expect(cleared.html).toContain("No fictional openings chosen yet.");
    expect(cleared.html).toContain("No saved plan is available here yet.");
    expect(cookieSet).not.toHaveBeenCalled();
    expect(cookieValue).toBe("keepwise_session=paid-session-fixture");
    expect(hasLibraryAccess(paidUser)).toBe(true);

    // Previewing and cancelling restore keeps storage cleared.
    await cleared.restore(file);
    screen({ courses, tools }).click("Cancel restore");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));

    // Restoring the backup brings back lessons, tools, practice, first-phone plan and household slices.
    await screen({ courses, tools }).restore(file);
    await screen({ courses, tools }).click("Replace saved choices");
    const restored = screen({ courses, tools });
    expect(readBackup(schema)).toEqual(before);
    expect(restored.html).toContain(courses[0].lessons[0].title);
    expect(restored.html).toContain(tools.find(tool => tool.id === "gaming-spending")!.title);
    expect(restored.html).toContain("Fictional openings are saved for your next visit.");
    expect(restored.html).toContain("Your set-up and conversation steps");
    expect(cookieSet).not.toHaveBeenCalled();
    expect(hasLibraryAccess(paidUser)).toBe(true);
  });

  it("household and sharing recovery messages name the current clear controls, not the removed one-click button", () => {
    const householdApp = readFileSync(resolve(process.cwd(), "components/household/HouseholdApp.tsx"), "utf8");
    const sharingApp = readFileSync(resolve(process.cwd(), "components/sync/SharingApp.tsx"), "utf8");
    expect(householdApp).not.toContain("Clear saved household choices");
    expect(householdApp).toContain("Clear only the household map");
    expect(sharingApp).not.toContain("Clear saved household choices");
    expect(sharingApp).toContain("Clear only the household map");
  });
});

describe("Astra R40 (28 Dec): restores and downloads in the real controls", () => {
  const fileOf = (backup: unknown) => new File([JSON.stringify(backup)], "household-choices.json");

  it("J01-1: a preview over unreadable choices says so, and only its own press recovers them", async () => {
    const file = fileOf(readBackup(schema));
    bytes.set(MEMBER_KEY, "{not-valid-json");
    hooks.slots = [];
    screen();
    await screen().restore(file);
    // Nothing is replaced unseen: the preview opens and says the saved choices can't be read.
    expect(bytes.get(MEMBER_KEY)).toBe("{not-valid-json");
    expect(screen().html).toContain("Preview household download");
    expect(screen().html).toContain("Saved choices could not be read.");
    await screen().click("Replace saved choices");
    expect(bytes.get(MEMBER_KEY)).not.toBe("{not-valid-json");
    expect(readBackup(schema).member.lessons).toEqual(JSON.parse(await file.text()).member.lessons);
  });

  it("J01-1: a preview opened on readable choices never replaces them once they can't be read", async () => {
    await screen().restore(fileOf(readBackup(schema)));
    expect(screen().html).not.toContain("Saved choices could not be read.");
    bytes.set(MEMBER_KEY, "{not-valid-json");
    await screen().click("Replace saved choices");
    expect(bytes.get(MEMBER_KEY)).toBe("{not-valid-json");
  });

  it("J01-3: a restore that can't be read back shows no plan and no success line", async () => {
    await screen().restore(fileOf(readBackup(schema)));
    let broken = false;
    // Reads fail from the moment the restore has written (another tab, a storage fault).
    window.addEventListener("keepwise:member-change", () => { broken = true; });
    storage.getItem.mockImplementation((key: string) => { if (broken) throw new Error("blocked"); return bytes.get(key) ?? null; });
    try {
      await screen().click("Replace saved choices");
      const after = screen();
      expect(after.status).toContain("Saved choices could not be read.");
      expect(after.status).not.toContain("restored");
      expect(after.html).not.toContain("Your set-up and conversation steps");
    } finally {
      storage.getItem.mockImplementation((key: string) => bytes.get(key) ?? null);
    }
  });

  it("J01-4: a download that finishes after another tab changed the choices never puts the old ones back", async () => {
    vi.stubGlobal("document", { createElement: () => ({ click: vi.fn() }) });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:fixture");
    expect(screen().html).not.toContain("No lessons marked complete in this browser.");
    const pending = screen().click("Download household JSON");
    // Another tab clears the lessons while the download is being prepared.
    const stored = JSON.parse(bytes.get(MEMBER_KEY)!);
    bytes.set(MEMBER_KEY, JSON.stringify({ ...stored, lessons: {} }));
    window.dispatchEvent(new Event("storage"));
    await pending;
    expect(screen().html).toContain("No lessons marked complete in this browser.");
  });
});

describe("Astra Q17 (28 Dec): nothing saved or shared meanwhile is replaced or cleared", () => {
  const fileOf = (backup: unknown) => new File([JSON.stringify(backup)], "household-choices.json");
  const lesson = () => { const saved = JSON.parse(bytes.get(MEMBER_KEY)!); saved.lessons[schema.lessonKeys[1]] = day; bytes.set(MEMBER_KEY, JSON.stringify(saved)); return bytes.get(MEMBER_KEY); };

  it("J01-1: recovery from one damaged record never overwrites a newer change in another", async () => {
    const file = fileOf(readBackup(schema));
    bytes.set(MEMBER_KEY, "{not-valid-json");
    hooks.slots = []; screen();
    await screen().restore(file);
    bytes.set(MEMBER_SLICES_KEY, '{"newer":"elsewhere"}');
    const before = new Map(bytes);
    await screen().click("Replace saved choices");
    expect(bytes).toEqual(before);
  });

  it("J01-1: a browser without Web Locks takes no file, even when it looks empty, and can still clear", async () => {
    const saved = readBackup(schema);
    vi.stubGlobal("navigator", {});
    const before = new Map(bytes);
    await screen().restore(fileOf(emptyBackup(schema)));
    await screen().click("Replace saved choices");
    expect(bytes).toEqual(before);
    expect(screen().status).toContain("Could not restore the file.");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "restore-old-browser");
    await screen().click("Replace saved choices");
    vi.unstubAllEnvs();
    expect(screen().status).toContain("We can’t safely replace saved choices in this browser.");
    // Clearing on purpose always works. Another tab could still save while a file is taken, so an empty browser takes none.
    await screen().click("Cancel restore");
    screen().click(all);
    await screen().click("Confirm clear everything");
    await screen().restore(fileOf(saved));
    await screen().click("Replace saved choices");
    expect(readBackup(schema).member).toEqual(emptyBackup(schema).member);
  });

  it("J01-2: a restore or clear stops when sharing starts while it waits", async () => {
    let during = () => {};
    vi.stubGlobal("navigator", { locks: { request: async (name: string, options: unknown, work?: () => unknown) => { if (name === "keepwise-household") during(); return await (work ?? options as () => unknown)(); } } });
    await screen().restore(fileOf(emptyBackup(schema)));
    const kept = bytes.get(MEMBER_KEY);
    during = () => { bytes.set("keepwise:sync-here:v1", '{"state":"starting","at":1}'); };
    await screen().click("Replace saved choices");
    expect(bytes.get(MEMBER_KEY)).toBe(kept);
    expect(screen().status).toContain("nothing was replaced");
    bytes.delete("keepwise:sync-here:v1");
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(bytes.get(MEMBER_KEY)).toBe(kept);
    expect(screen().status).toContain("Nothing was cleared.");
  });

  it("J01-3: a clear never deletes what was saved after its dialog opened, and asks again", async () => {
    screen().click(all);
    const newer = lesson();
    await screen().click("Confirm clear everything");
    expect(bytes.get(MEMBER_KEY)).toBe(newer);
    expect(sharing.markClearedHere).not.toHaveBeenCalled();
    expect(screen().html).toContain("Nothing was changed.");
    expect(screen().html).toContain("Download first");
    // Seen now, so a fresh Confirm goes ahead.
    await screen().click("Confirm clear everything");
    expect(readBackup(schema)).toEqual(emptyBackup(schema));
  });

  it("J01-3: nor what was saved while the clear waited its turn", async () => {
    let newer: string | undefined;
    vi.stubGlobal("navigator", { locks: { request: async (name: string, options: unknown, work?: () => unknown) => { if (name === "keepwise-household") newer ??= lesson(); return await (work ?? options as () => unknown)(); } } });
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(bytes.get(MEMBER_KEY)).toBe(newer);
    expect(screen().html).toContain("Nothing was changed.");
  });
});

describe("Astra R40 J01-1 (b-join2 review): restores and clears hold the household Web Lock", () => {
  it("writes only while holding 'keepwise-household', and re-checks once the lock is held", async () => {
    let held = false;
    const turns: boolean[] = [];
    const request = vi.fn(async (name: string, options: unknown, work?: () => unknown) => {
      // The first-phone writers' turn (lib/first-phone/lock), taken only inside the household lock (Astra R38 J01-2).
      if (name !== "keepwise-household") { turns.push(held); return await (work ?? options as () => unknown)(); }
      // Another tab holds it first: the work runs later, never straight away. Held until the work settles, as Web Locks do.
      await Promise.resolve();
      held = true;
      try { return await work!(); } finally { held = false; }
    });
    const household = () => request.mock.calls.filter(([name]) => name === "keepwise-household").length;
    vi.stubGlobal("navigator", { locks: { request } });
    const write = (key: string, value: string) => { bytes.set(key, value); };
    const remove = (key: string) => { bytes.delete(key); };
    const outside: string[] = [];
    storage.setItem.mockReset().mockImplementation((key: string, value: string) => { if (!held) outside.push(key); write(key, value); });
    storage.removeItem.mockReset().mockImplementation((key: string) => { if (!held) outside.push(key); remove(key); });
    try {
      const file = new File([JSON.stringify(readBackup(schema))], "household-choices.json");
      screen().click(all);
      await screen().click("Confirm clear everything");
      expect(household()).toBe(1);
      expect(readBackup(schema)).toEqual(emptyBackup(schema));
      await screen().restore(file);
      await screen().click("Replace saved choices");
      expect(household()).toBe(2);
      expect(readBackup(schema).member).toEqual(JSON.parse(await file.text()).member);
      // Cancel pressed while the lock is still held elsewhere: nothing is written once it is granted.
      const before = new Map(bytes);
      await screen().restore(new File([JSON.stringify(emptyBackup(schema))], "household-choices.json"));
      const pending = screen().click("Replace saved choices");
      screen().click("Cancel restore");
      await pending;
      expect(bytes).toEqual(before);
      expect(outside).toEqual([]);
      expect(turns.length).toBeGreaterThan(0);
      expect(turns.every(Boolean)).toBe(true);
    } finally {
      storage.setItem.mockImplementation(write);
      storage.removeItem.mockImplementation(remove);
    }
  });

  it("runs at once, with nothing awaited, where the browser has no Web Locks", async () => {
    const { withHouseholdLock } = await import("../../lib/member/browser");
    vi.stubGlobal("navigator", {});
    let ran = false;
    expect(withHouseholdLock(() => { ran = true; return 7; })).toBe(7);
    expect(ran).toBe(true);
  });
});

describe("Astra H07 J01-3: check-in ticks and Clear", () => {
  it("Clear everything deletes and checks the check-in record before it says it's done", async () => {
    bytes.set(TICKS_KEY, JSON.stringify({ v: 3, plan: "", since: day, first: true, day, rev: "r1", open: true, done: ["changed"], kids: [] }));
    screen().click(all);
    await screen().click("Confirm clear everything");
    expect(bytes.has(TICKS_KEY)).toBe(false);
    expect(screen().status).toContain("All the listed choices and progress were cleared from this browser.");
  });

  it("a tick saved after the list was shown asks again, and nothing is cleared", async () => {
    screen().click(all);
    bytes.set(TICKS_KEY, JSON.stringify({ v: 3, plan: "", since: day, first: true, day, rev: "r2", open: true, done: ["changed"], kids: [] }));
    await screen().click("Confirm clear everything");
    expect(bytes.has(TICKS_KEY)).toBe(true);
    expect(bytes.has(MEMBER_SLICES_KEY)).toBe(true);
  });
});
