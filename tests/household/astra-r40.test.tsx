/**
 * Astra R40 (28 Dec) on the household page, Safari and saved plans, and the carer sheet, J01-1 to J01-16, with R39's
 * plan lines where they meet the same code. Each test fails on 48862cdd.
 */
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";

const read = (path: string) => readFileSync(path, "utf8");
const between = (source: string, from: string, to: string) => source.slice(source.indexOf(from), source.indexOf(to, source.indexOf(from)));
const household = read("components/MemberHousehold.tsx");

let data: Map<string, string>;
beforeEach(() => {
  vi.resetModules();
  data = new Map();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  } }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("J01-1: unreadable storage never passes the replacement check", () => {
  it("never counts an unreadable read, or no confirmation, as unchanged", async () => {
    const { unchanged } = await import("../../components/MemberHousehold");
    expect(unchanged("unreadable", "unreadable")).toBe(false);
    expect(unchanged(null, "unreadable")).toBe(false);
    expect(unchanged(null, "{}")).toBe(false);
    expect(unchanged("{\"a\":1}", "unreadable")).toBe(false);
    expect(unchanged("{\"a\":1}", "{\"a\":1}")).toBe(true);
  });

  it("checks what the adult confirmed in the same step that writes, and writes nothing when it differs", async () => {
    const { restoreBackup, readBackup, savedState, SavedChoicesChanged } = await import("../../lib/member/browser");
    const { getMemberSchema } = await import("../../lib/member/content");
    const { emptyBackup } = await import("../../lib/member/state");
    const schema = getMemberSchema();
    const incoming = emptyBackup(schema);
    incoming.member.lessons[schema.lessonKeys[0]] = "2026-12-10";
    const before = new Map(data);
    // Confirmed while unreadable, readable now: nothing is written.
    expect(() => restoreBackup(incoming, schema, { expected: "unreadable" })).toThrow(SavedChoicesChanged);
    expect(data).toEqual(before);
    expect(() => restoreBackup(incoming, schema, { expected: "{}" })).toThrow(SavedChoicesChanged);
    expect(data).toEqual(before);
    restoreBackup(incoming, schema, { expected: savedState(schema) });
    expect(readBackup(schema).member.lessons).toEqual(incoming.member.lessons);
  });

  it("sends unreadable choices to the preview, which says so, and lets only that preview's press recover them", () => {
    const picker = between(household, "const sequence = ++selection.current;", "Could not restore the file.");
    expect(picker).toContain('needsPreview(schema, parsed, current) || isUnreadable(before)');
    expect(picker).toContain("if (!unchanged(before, now)) preview();");
    expect(picker).toContain("await applyBackup(parsed, before, () => stillHere()");
    expect(household).toContain("{recovering && <p>{UNREADABLE}</p>}");
    const replace = between(household, "const owner = previewFor.current;", "Replace saved choices</button>");
    expect(replace).toContain('const recovery = recovering && isUnreadable(now) && now === expected;');
    expect(replace).toContain("(!recovery && !unchanged(expected, now))");
    expect(replace).toContain("await applyBackup(pendingBackup, expected, () => still()");
    expect(household).not.toMatch(/savedNow\(schema\) !== before|now !== confirmed\.current/);
  });
});

describe("J01-2: replacing and clearing check the same adult at the end", () => {
  it("is never the same adult once the account is unavailable", async () => {
    const { sameAdult } = await import("../../components/MemberHousehold");
    const a = { owner: "a" } as never;
    const b = { owner: "b" } as never;
    expect(sameAdult(a, a)).toBe(true);
    expect(sameAdult(a, b)).toBe(false);
    expect(sameAdult(a, null)).toBe(false);
    expect(sameAdult(null, null)).toBe(false);
    // A different adult signed in on this browser: checkMember throws, so the account reads as unavailable.
    const { accountNow } = await import("../../components/MemberHousehold");
    data.set("keepwise:member-owner:v1", "someone-else");
    expect(accountNow()).toBeNull();
  });

  it("checks after every wait, before a restore, a clear or a download's result", () => {
    const picker = between(household, "const sequence = ++selection.current;", "Could not restore the file.");
    expect(picker).toContain("const adult = accountNow();");
    expect(picker.match(/if \(!stillHere\(\)\) return;/g)).toHaveLength(2);
    expect(picker.indexOf("if (!sameAdult(adult))")).toBeLessThan(picker.indexOf("applyBackup(parsed, before"));
    const replace = between(household, "const owner = previewFor.current;", "Replace saved choices</button>");
    expect(replace.indexOf("await refusedWhileSharing()")).toBeLessThan(replace.indexOf("!sameAdult(owner.adult)"));
    expect(replace.indexOf("!sameAdult(owner.adult)")).toBeLessThan(replace.indexOf("applyBackup("));
    const clear = between(household, "async function clear()", "const taskLabels");
    expect(clear.indexOf("const adult = accountNow();")).toBeLessThan(clear.indexOf("await prepareClear("));
    expect(clear.indexOf("await prepareClear(")).toBeLessThan(clear.indexOf("if (!sameAdult(adult))"));
    expect(clear.indexOf("if (!sameAdult(adult))")).toBeLessThan(clear.indexOf("restoreBackup(emptyBackup(schema)"));
    // A preview opened by an adult who has left goes when the page next reads its storage.
    expect(between(household, "function load()", "load(); window.addEventListener")).toContain("!sameAdult(previewFor.current.adult)");
  });
});

describe("J01-3, J01-4: the screen never shows the file, or choices cleared elsewhere", () => {
  it("withholds the plan when a restore can't be read back", () => {
    const apply = between(household, "function applyBackup(", "async function download(");
    expect(apply).not.toMatch(/let saved = incoming|saved = incoming/);
    expect(apply).toContain("catch { setBackup(emptyBackup(schema)); setReady(false); setMessage(UNREADABLE); return true; }");
  });
  it("never sets the screen back when a download finishes", () => {
    expect(between(household, "async function download()", "function askToClear")).not.toContain("setBackup(");
  });
});

describe("J01-5: Clear everything deletes only records it listed", () => {
  it("fixes the records line when the dialog opens and deletes records only if that line was shown", () => {
    expect(between(household, "function askToClear(", "async function clear()")).toContain('setIncidents(value === "all" ? incidentLine(hasIncidents() ?? (incidentsLeft.current || null)) : null);');
    expect(household).toContain("{incidents && <li>{incidents}</li>}");
    expect(household).toContain("clearRest(forgetCourseProgress, hasIncidents, () => deleteRecords(), incidents !== null)");
  });
});

describe("J01-6, J01-7: household selections stay in this tab, for this adult and this map", () => {
  it("puts no person in a programme link, and Programmes never reads one from the address", () => {
    expect(read("components/household/MapHome.tsx")).not.toContain("#person=");
    const programmes = read("components/programmes/ProgrammesApp.tsx");
    // An older address counts only as "somebody was chosen", never as who (roll-14 Q16 J01-10).
    expect(programmes.match(/location\.hash/g)).toHaveLength(2);
    expect(programmes).toContain('window.addEventListener("hashchange", older)');
    expect(programmes).toContain('/^#person=/.test(window.location.hash)) setAim({ person: "older", on })');
    expect(programmes).toContain("takePersonTarget(map ?? undefined)");
  });

  it("hands a step or person over once, only to the adult who set it", async () => {
    const { aimAtPerson, takePersonTarget, aimAtStep, takeStepTarget } = await import("../../lib/household/concern");
    aimAtPerson("p2");
    expect(takePersonTarget()).toBe("p2");
    expect(takePersonTarget()).toBeNull();
    aimAtPerson("p3");
    aimAtStep("bedtime:p3");
    data.set("keepwise:member-owner:v1", "someone-else");
    expect(takePersonTarget()).toBeNull();
    expect(takeStepTarget()).toBeNull();
  });

  it("never gives a replacement map the earlier concern, and clear or restore forgets everything", async () => {
    const { rememberConcern, setupConcern, forgetSelections, aimAtStep, takeStepTarget, aimAtPerson, takePersonTarget } = await import("../../lib/household/concern");
    const first = startMap({ adults: [], children: ["11-12"], older: [] }, "2026-12-10");
    const replacement = startMap({ adults: [], children: ["11-12"], older: [] }, "2026-12-20");
    rememberConcern("apps", "p2", first);
    expect(setupConcern(first)).toEqual({ concern: "apps", person: "p2" });
    expect(setupConcern(replacement)).toBeNull();
    expect(setupConcern(updatePerson(first, "p2", { ageBand: "13-14" }))).toBeNull();
    aimAtStep("bedtime:p2"); aimAtPerson("p2");
    forgetSelections();
    expect(setupConcern(first)).toBeNull();
    expect(takeStepTarget()).toBeNull();
    expect(takePersonTarget()).toBeNull();
    expect(household).not.toContain("rememberConcern(null)");
    expect(household.match(/forgetSelections\(\);/g)).toHaveLength(2);
  });

  it("sets a target only for a plain click that opens in this tab", async () => {
    const { sameTabClick } = await import("../../lib/household/concern");
    const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(sameTabClick(click)).toBe(true);
    for (const other of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
      expect(sameTabClick({ ...click, ...other })).toBe(false);
    }
    expect(read("components/household/HouseholdGlance.tsx")).toContain("if (sameTabClick(e)) aimAtStep(a.key, map);");
    expect(read("components/household/MapHome.tsx").match(/if \(sameTabClick\(e\)\) aimAtPerson\(/g)).toHaveLength(2);
  });
});

describe("J01-8: the incident reminder follows the record", () => {
  it("reads again on storage changes, saved-choice changes and return to the tab, and forgets it without an account", () => {
    const hook = between(read("components/household/HouseholdGlance.tsx"), "function useKeptProblem(", "/** \"21:30\"");
    for (const event of ['addEventListener("storage", read)', "addEventListener(MEMBER_CHANGE_EVENT, read)", 'addEventListener("visibilitychange", shown)']) expect(hook).toContain(event);
    expect(hook).toContain("try { checkMember(); setKept(openProblem(today)); } catch { setKept(null); }");
    expect(hook).toContain("if (!open || problem !== undefined || !ready) { setKept(null); return; }");
  });
});

describe("J01-10: the household page never asks where the phone charges", () => {
  const today = "2026-12-12";
  const page = (map: HouseholdMap) => renderToStaticMarkup(<ViewerProvider viewer={null} flags={{ syncOn: false, shared: false, corrections: false }}>
    <MapHome map={map} today={today} justMade={false} save={() => true} clear={() => {}} />
  </ViewerProvider>);
  const child = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, "2026-12-11"), "p2", { devices: ["iphone"], charge: "kitchen", away: "20:30" });
  it("closed: nothing about the place; open: where it stays", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,child");
    const closed = page(child);
    expect(closed).not.toMatch(/charg|stays overnight|the kitchen/i);
    expect(closed).toContain("Phone away on school nights · 20:30");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,child,overnight-place");
    const open = page(child);
    expect(open).toContain("Phone away at 20:30 on school nights, overnight in the kitchen");
    expect(open).toContain("Where the phone stays overnight");
    expect(open).not.toMatch(/charg/i);
  });
});

describe("J01-16: search keeps keyboard focus", () => {
  it("returns focus to the opening button on close, and opens when the menu focuses the row", () => {
    const row = read("components/household/FindRow.tsx");
    expect(row).toContain("requestAnimationFrame(() => opener.current?.focus());");
    expect(row).toContain('if (query) setQuery(""); else close();');
    expect(row).toContain("ref={opener}");
    expect(row).toContain("onFocus={(event) => { if (event.target === event.currentTarget && !open) start(); }}");
  });
});

describe("b-join2 review: programmes, the bank-call rule and the closed recovery check", () => {
  const child = () => updatePerson(startMap({ adults: [], children: ["11-12"], older: ["grandparent"] }, "2026-12-11"), "p2", { devices: ["iphone"] });

  it("J01-10: programmes never say where a phone charges; the overnight lines wait for overnight-place", async () => {
    const { OVERNIGHT } = await import("../../lib/programmes/catalogue");
    expect(read("lib/programmes/catalogue.ts")).not.toMatch(/charges overnight|charge overnight/);
    const { PROGRAMMES } = await import("../../lib/programmes/catalogue");
    const map = child();
    const shown = () => JSON.stringify([PROGRAMMES["new-device"].steps({ map, person: map.people[1], pick: "iphone" }),
      PROGRAMMES["secondary-school"].steps({ map, person: map.people[1] })]);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    const closed = shown();
    expect(closed).toContain("Set up family controls with");
    expect(closed).toContain("Agree a rule for the adults too.");
    expect(closed).not.toMatch(/charg|stays? overnight/);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child,overnight-place");
    const open = shown();
    expect(open).toContain(OVERNIGHT.controls);
    expect(open).toContain(OVERNIGHT.quiet);
    expect(open).not.toMatch(/charg/);
    expect(OVERNIGHT).toEqual({
      controls: "Agree where it stays overnight. Outside the bedroom is easiest to keep to.",
      quiet: "Choose a time phones go quiet, and where they stay overnight.",
    });
  });

  it("shared words item 1: the bank-call rule asks the abuse question before any call to the bank", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,plan-safety");
    const { buildPlan } = await import("../../lib/household/plan");
    const { PLAN_SAFETY: P } = await import("../../lib/household/plan-safety-copy");
    const { BANK, PLAN_LANDLINE: LANDLINE } = await import("../../lib/free-tools/code-word-fixes");
    const map = updatePerson(child(), "p3", { apps: ["banking"] });
    const steps = buildPlan(map, "2027-01-04").actions.find((a) => a.key === "bank:p3")!.steps;
    expect(steps.indexOf(P.bankHangUp)).toBeLessThan(steps.indexOf(P.watched));
    expect(steps.indexOf(P.watched)).toBeLessThan(steps.indexOf(LANDLINE));
    expect(steps.indexOf(LANDLINE)).toBeLessThan(steps.indexOf(BANK));
  });

  it("J01-12: closed, the recovery check shows no out-of-date menu path and no claim that phone and email recover every account", async () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const { buildPlan } = await import("../../lib/household/plan");
    for (const account of ["apple", "google"] as const) {
      const map = updatePerson(child(), "p1", { account, recovery: "unsure", devices: ["iphone"] });
      const recovery = buildPlan(map, "2027-01-04").actions.find((a) => a.key === "recovery:p1")!;
      expect(recovery.why).not.toContain("the recovery phone and email are how you get it back");
      expect(recovery.why).toBe("The main account unlocks email, photos and backups. It’s the first thing to know if a phone is lost or taken over.");
      expect(recovery.steps.join(" ")).not.toMatch(/choose Security\.|then Sign-In & Security\.$/);
      expect(recovery.steps.length).toBeGreaterThan(0);
    }
  });
});
