/**
 * Astra roll-109 Q03 (member tools code recheck): J01-1 to J01-7, and the roll-109 dashboard words that touch the same code.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import type { CheckDecision } from "../../features/browser-check/logic/classify";
import { HISTORY_KEY, ROUTER_KEY, RUNNING_KEY, type SavedRun } from "../../features/browser-check/logic/history";
import BrowserCheckScreen, { CLEAR_FAILED, clearStore, saveRun, withStoreLock } from "../../features/browser-check/ui";
import { ADULT_NOT_CHECKED, adultUnchecked, comparisonText, nextSteps, runSummary } from "../../features/browser-check/ui/copy";
import { DNS_WARNING, ROUTER_STEPS, ROUTER_UNDO } from "../../features/browser-check/ui/setup-steps";
import { reportAddress } from "../../features/link-and-qr/ui/report";
import { readLink } from "../../features/link-and-qr/logic/sender";
import { describeQrPayload } from "../../features/link-and-qr/logic/qr-payload";
import { BY_HAND, byHandOnly, checkPrompt } from "../../features/prompt-privacy/logic/check";
import { checks } from "../../features/privacy-review/guidance";

const read = (path: string) => readFileSync(path, "utf8");

class FakeStorage {
  data = new Map<string, string>();
  stuck = new Set<string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, value); }
  removeItem(key: string) { if (!this.stuck.has(key)) this.data.delete(key); }
}
const withWindow = (storage: FakeStorage) => { (globalThis as { window?: unknown }).window = { localStorage: storage }; };
afterEach(() => { delete (globalThis as { window?: unknown }).window; });

const run = (at: string): SavedRun => ({ at, network: "home-wifi", browser: "Chrome", expectation: "cloudflare-family", headline: "block-observed", sites: { malware: "blocked", adult: "not-checked" } });

describe("J01-1: the iPhone location lock names Privacy Restrictions", () => {
  it("points to Location Services and Share My Location under Privacy Restrictions", () => {
    const lock = checks.find((check) => check.id === "iphone-location")!.steps.find((step) => step.id === "lock")!;
    expect(lock.instruction).toContain("Privacy Restrictions");
    expect(lock.instruction).toContain("Share My Location");
    expect(lock.instruction).toContain("Don’t Allow");
    expect(lock.instruction).not.toContain("Allow Changes to Settings");
  });
});

describe("J01-2: changing DNS can switch off existing controls", () => {
  it("warns before the router and phone steps, and the settings are found before they are written down", () => {
    expect(DNS_WARNING).toContain("Changing DNS could switch those controls off.");
    const html = renderToStaticMarkup(<BrowserCheckScreen />);
    expect(html.indexOf(DNS_WARNING)).toBeGreaterThan(-1);
    expect(html.indexOf(DNS_WARNING)).toBeLessThan(html.indexOf("On your router"));
    const ids = ROUTER_STEPS.map((step) => step.id);
    expect(ids.indexOf("find-dns")).toBeLessThan(ids.indexOf("note-current"));
    expect(ids.indexOf("note-current")).toBeLessThan(ids.indexOf("enter-addresses"));
    expect(ROUTER_UNDO).not.toMatch(/first step|automatic,/);
  });
});

describe("J01-3: the link checker leads with the whole host", () => {
  it("never names only the hosting company's ending as where the link starts", () => {
    const lines = reportAddress(readLink("https://royalmail-refunds.s3.amazonaws.com/x")).lines;
    expect(lines[0]).toBe("This link starts at royalmail-refunds.s3.amazonaws.com.");
  });
  it("labels a lightning: code as a Lightning request, not a payment", () => {
    expect(describeQrPayload("lightning:lnurl1dp68gurn8ghj7")).toEqual({ kind: "action", label: "Lightning request" });
  });
});

describe("J01-4: clearing the browser check", () => {
  it("says when a key couldn't be removed", () => {
    const storage = new FakeStorage();
    withWindow(storage);
    storage.setItem(HISTORY_KEY, "[]");
    storage.setItem(ROUTER_KEY, "{}");
    expect(clearStore()).toBe(true);
    storage.setItem(HISTORY_KEY, "[]");
    storage.stuck.add(HISTORY_KEY);
    expect(clearStore()).toBe(false);
    expect(CLEAR_FAILED).toMatch(/couldn’t confirm/);
  });
  it("takes turns, so a save queued behind a clear can't bring cleared runs back", async () => {
    const storage = new FakeStorage();
    withWindow(storage);
    saveRun(run("2026-12-29T10:00:00.000Z"));
    const order: string[] = [];
    await Promise.all([
      withStoreLock(() => { order.push("clear"); return clearStore(); }),
      withStoreLock(() => { order.push("save"); return saveRun(run("2026-12-29T10:01:00.000Z")); }),
    ]);
    expect(order).toEqual(["clear", "save"]);
    expect(JSON.parse(storage.getItem(HISTORY_KEY)!)).toHaveLength(1);
  });
  it("drops a check that a clear in another tab overtook, and shows a failed clear", () => {
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("tryStoreLock(() => run === active.current && !clearedSince(before) && endRun(token) ? saveRun(saved) : null)");
    expect(source).toMatch(/event\.newValue === null\) \{\n\s+active\.current \+= 1;/);
    expect(source).toContain("{clearFailed && <p role=\"alert\">{CLEAR_FAILED}</p>}");
  });
});

describe("J01-5: possible block everywhere, and an untested adult filter is said", () => {
  it("never states a block or a non-block as confirmed in steps or comparisons", () => {
    const sites = { malware: { outcome: "blocked", reason: "fast-failure-with-reference" }, adult: { outcome: "reached", reason: "reached" } };
    const text = (["expected-block-absent", "could-not-verify", "block-observed"] as const)
      .flatMap((headline) => nextSteps({ headline, expectation: "cloudflare-family", sites } as unknown as CheckDecision)).join(" ");
    expect(text).not.toMatch(/(?<!ossible )\b[Bb]locked here|Not blocked|Loaded here/);
    expect(text).toContain("Possible block here: Cloudflare’s malware test site.");
    for (const kind of ["both-filtered", "home-only", "mobile-only", "neither"] as const) {
      const result = comparisonText({ kind, category: "malware", otherCategory: { category: "adult", kind }, home: run("2026-12-07T10:00:00.000Z"), mobile: { ...run("2026-12-07T10:05:00.000Z"), network: "mobile-data" } });
      expect(`${result.title} ${result.body}`).not.toMatch(/(?<!possible )\bblocked on|not blocked/);
    }
  });
  it("says adult-content filtering wasn't checked in the result and the kept run", () => {
    expect(adultUnchecked("cloudflare-family")).toBe(true);
    expect(adultUnchecked("cloudflare-security")).toBe(false);
    expect(runSummary(run("2026-12-29T10:00:00.000Z"))).toContain(ADULT_NOT_CHECKED);
    expect(read("features/browser-check/ui/index.tsx")).toContain("adultUnchecked(decision.expectation) ? `${ADULT_NOT_CHECKED} ${unknownText}`");
  });
});

describe("J01-6: a password is removed by hand", () => {
  it("offers no automatic replacement for a possible credential", () => {
    const check = checkPrompt("Password is correct horse battery staple");
    expect(check.status).toBe("complete");
    const findings = check.status === "complete" ? check.findings : [];
    expect(findings.some(byHandOnly)).toBe(true);
    expect(BY_HAND).toMatch(/by hand/);
    expect(read("features/prompt-privacy/ui/index.tsx")).toContain("{!byHandOnly(finding) && <button");
  });
});

describe("J01-7: clearing the planner clears unsaved costs", () => {
  it("remounts the cost form after each successful clear", () => {
    const source = read("features/compatibility-planner/ui/planner.tsx");
    expect(source).toContain("if (saved) setClears((count) => count + 1);");
    expect(source).toContain("<CostForm key={clears}");
  });
});

describe("Astra roll-113 Q06 J01-1 and J01-2 (browser check)", () => {
  it("J01-1: a run started before Clear everything in another tab isn't saved, even when the clear sent no storage event", async () => {
    const { clearedSince, storeNow } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    // Router ticks saved, no results yet: the clear removes nothing new from the history key.
    storage.setItem(ROUTER_KEY, JSON.stringify({ a: "2026-12-29T10:00:00.000Z" }));
    const before = storeNow();
    expect(clearedSince(before)).toBe(false);
    expect(clearStore()).toBe(true);
    expect(clearedSince(before)).toBe(true);
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("run === active.current && !clearedSince(before) && endRun(token) ? saveRun(saved) : null");
  });
  it("a save or tick since the run began is not taken for a clear", async () => {
    const { clearedSince, storeNow } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    const before = storeNow();
    storage.setItem(HISTORY_KEY, "[]");
    expect(clearedSince(before)).toBe(false);
  });
  it("J01-2: a clear that fails never sends the parent to the whole site's data, which holds the household plan", () => {
    expect(CLEAR_FAILED).not.toMatch(/site’s data|site data/);
    expect(CLEAR_FAILED).toContain("Press Clear everything this check saved to try again.");
  });
});

describe("Round 4 dashboard (browser check)", () => {
  it("Q03 J01-1: a clear and then a new tick still stop an older check saving, and the clear leaves nothing in the store", async () => {
    const { beginRun, endRun, clearedSince, storeNow } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    storage.setItem(ROUTER_KEY, JSON.stringify({ a: "2026-12-29T10:00:00.000Z" }));
    const before = storeNow();
    beginRun("older");
    expect(clearStore()).toBe(true);
    // Nothing of this check is left in the store after a clear.
    expect([...storage.data.keys()]).toEqual([]);
    storage.setItem(ROUTER_KEY, JSON.stringify({ b: "2026-12-29T10:05:00.000Z" }));
    // The records alone no longer show the clear; the running note does.
    expect(clearedSince(before)).toBe(false);
    expect(endRun("older")).toBe(false);
    // Without a clear, a check saves, and its note goes with it.
    beginRun("newer");
    expect(endRun("newer")).toBe(true);
    expect(storage.getItem(RUNNING_KEY)).toBeNull();
  });
  it("Q03 J01-2: a check dropped for a clear goes back to the choice screen", () => {
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toMatch(/if \(!next\) \{\n\s+moveTo\(\{ step: "choose" \}\);\n\s+return;/);
  });
  it("CLM-422-708: nothing shows as kept after a save that failed, and neither label says by you", () => {
    const storage = new FakeStorage();
    withWindow(storage);
    storage.setItem = () => { throw new Error("full"); };
    expect(saveRun(run("2026-12-29T10:00:00.000Z"))).toEqual([]);
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).not.toMatch(/complete by you/i);
    expect(source).toContain("Router steps marked complete: ");
    expect(source).toContain("Marked complete, <time");
  });
  it("CLM-424-557: the button the failed message names shows whenever the message does", () => {
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("(history.length > 0 || Object.keys(marks).length > 0 || clearFailed || notesLeft) &&");
  });
});

describe("Round 5 dashboard, Astra roll-124 (browser check)", () => {
  it("J01-2: with storage off or full the note isn't kept, so the result is shown for this visit, not saved or dropped", async () => {
    const { beginRun, tooLong } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    expect(beginRun("ok")).toBe(true);
    storage.setItem = () => { throw new Error("full"); };
    expect(beginRun("full")).toBe(false);
    // After five minutes the note may have been removed as old: shown, not taken for a clear.
    expect(tooLong(0, 5 * 60 * 1000)).toBe(true);
    expect(tooLong(0, 35 * 1000)).toBe(false);
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toMatch(/if \(!keep \|\| tooLong\(startedAt\)\) \{[\s\S]{0,200}moveTo\(\{ step: "result", decision, run: saved \}\);\n\s+return;/);
  });
  it("J01-1: without Web Locks nothing is saved: results and ticks show for this visit only", async () => {
    const { canKeep } = await import("../../features/browser-check/ui");
    const had = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
    try { expect(canKeep()).toBe(false); } finally { if (had) Object.defineProperty(globalThis, "navigator", had); }
    Object.defineProperty(globalThis, "navigator", { value: { locks: {} }, configurable: true });
    try { expect(canKeep()).toBe(true); } finally { if (had) Object.defineProperty(globalThis, "navigator", had); }
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("const keep = canKeep() && (await tryStoreLock(() => beginRun(token)))?.value === true;");
    expect(source).toMatch(/if \(!canKeep\(\) \|\| visitMarks !== null\) \{\n\s+forVisit\(\);/);
    expect(source).toMatch(/const forVisit = \(\) => setVisitMarks/);
  });
  it("J01-4: old running notes are removed on the next visit, and the storage note says so", async () => {
    const { pruneRuns, STORAGE_NOTE_MORE } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    storage.setItem(RUNNING_KEY, JSON.stringify({ old: Date.now() - 6 * 60 * 1000 }));
    pruneRuns();
    expect(storage.getItem(RUNNING_KEY)).toBeNull();
    storage.setItem(RUNNING_KEY, JSON.stringify({ old: Date.now() - 6 * 60 * 1000, now: Date.now() }));
    pruneRuns();
    expect(Object.keys(JSON.parse(storage.getItem(RUNNING_KEY)!))).toEqual(["now"]);
    expect(read("features/browser-check/ui/index.tsx")).toContain("if (canKeep()) void tryStoreLock(pruneRuns)");
    expect(STORAGE_NOTE_MORE).toContain("it can stay until a later visit, once it is at least five minutes old");
  });
});

describe("Second list, Astra roll-127 Q02 (browser check)", () => {
  it("J01-1: when the browser refuses the lock itself, nothing is saved and the check still shows its result", async () => {
    const { tryStoreLock } = await import("../../features/browser-check/ui");
    const storage = new FakeStorage();
    withWindow(storage);
    const had = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", { value: { locks: { request: () => { throw new DOMException("refused", "SecurityError"); } } }, configurable: true });
    try {
      expect(await tryStoreLock(() => saveRun(run("2026-12-29T10:00:00.000Z")))).toBeNull();
      expect(storage.getItem(HISTORY_KEY)).toBeNull();
      Object.defineProperty(globalThis, "navigator", { value: { locks: { request: () => Promise.reject(new Error("refused")) } }, configurable: true });
      expect(await tryStoreLock(() => clearStore())).toBeNull();
    } finally { if (had) Object.defineProperty(globalThis, "navigator", had); else delete (globalThis as { navigator?: unknown }).navigator; }
    const source = read("features/browser-check/ui/index.tsx");
    // Only tryStoreLock itself calls the plain lock: every save, clear, clean-up and tick goes through the catch.
    expect(source.match(/withStoreLock\(/g)).toHaveLength(1);
    expect(source).toMatch(/if \(!locked\) \{[\s\S]{0,500}moveTo\(\{ step: "result", decision, run: saved \}\);/);
    expect(source).toContain("locked ? setMarks(locked.value) : forVisit()");
  });
  it("J01-2: the clear button shows when only running notes are left", () => {
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("(history.length > 0 || Object.keys(marks).length > 0 || clearFailed || notesLeft) &&");
    expect(source).toContain("setNotesLeft(readStore(RUNNING_KEY) !== null);");
  });
});

describe("Seventh list, Astra roll-134 (browser check)", () => {
  it("J01-1: once ticks fall back to this visit only, later ticks stay in that mode for the rest of the visit", () => {
    const source = read("features/browser-check/ui/index.tsx");
    const toggle = source.slice(source.indexOf("function toggleMark"), source.indexOf("const comparison"));
    // The visit's own ticks are shown in place of saved ones, so a later tick must not go to the store and vanish behind them.
    expect(source).toContain("const shownMarks = visitMarks ?? marks;");
    expect(toggle).toMatch(/if \(!canKeep\(\) \|\| visitMarks !== null\) \{\n\s+forVisit\(\);\n\s+return;/);
    expect(toggle.indexOf("visitMarks !== null")).toBeLessThan(toggle.indexOf("saveMark("));
  });
  it("J01-2: a second tab hears the running note, and a refused saving lock still tries to end the note; the words promise only a try", async () => {
    const { STORAGE_NOTE_MORE } = await import("../../features/browser-check/ui");
    const source = read("features/browser-check/ui/index.tsx");
    expect(source).toContain("event.key !== ROUTER_KEY && event.key !== RUNNING_KEY) return;");
    const refused = source.slice(source.indexOf("if (!locked) {"), source.indexOf("const next = locked.value;"));
    expect(refused).toContain("void tryStoreLock(() => endRun(token))");
    expect(STORAGE_NOTE_MORE).toContain("We try to remove the note when the check ends.");
    expect(STORAGE_NOTE_MORE).not.toContain("The note goes when");
  });
});
