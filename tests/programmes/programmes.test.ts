import { existsSync } from "node:fs";
import { isLaunchPath } from "../../lib/launch";
import { describe, expect, it } from "vitest";
import { sliceReaders } from "../../features/_shell/generated-state";
import { parseMember } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";
import { AI_TOOLS, CONSOLES } from "../../lib/household/catalogue";
import { startMap, updatePerson, type HouseholdMap, type Person } from "../../lib/household/state";
import { NEW_DEVICES, PROGRAMMES, PROGRAMME_IDS, fitsPerson, type ProgrammeId } from "../../lib/programmes/catalogue";
import {
  EMPTY, MAX_PROGRAMMES_CHARS, MAX_RUNS, PROGRAMMES_SLICE, context, finish, forMap, markStep, pruneRuns, readProgrammes, withoutPerson, remove, start, viewRun,
  type Run, type StoredProgrammes,
} from "../../lib/programmes/state";

const today = "2026-12-07";
const family = (): HouseholdMap => {
  let map = startMap({ adults: ["partner"], children: ["11-12", "15-16"], older: ["grandparent"] }, today);
  map = updatePerson(map, "p3", { devices: ["iphone", "switch"], ai: ["chatgpt"] });
  map = updatePerson(map, "p5", { devices: ["landline"] });
  return { ...map, marks: {} };
};
const json = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const picksFor = (id: ProgrammeId): (string | undefined)[] =>
  id === "new-device" ? [...NEW_DEVICES] : id === "first-ai-app" ? Object.keys(AI_TOOLS) : id === "new-console" ? [...CONSOLES] : [undefined];

describe("programmes record", () => {
  it("is registered as a core member slice and survives the member record", () => {
    expect(sliceReaders[PROGRAMMES_SLICE]).toBe(readProgrammes);
    const stored = start(EMPTY, family(), "new-console", "p3", "switch", today);
    const member = parseMember({ version: 2, lessons: {}, tools: {}, practice: {}, slices: { [PROGRAMMES_SLICE]: json(stored) } },
      { ...getMemberSchema(), sliceReaders });
    expect(member?.version === 2 && member.slices[PROGRAMMES_SLICE]).toEqual(stored);
  });

  it("starts, marks, finishes and removes a programme", () => {
    const map = family();
    let stored = start(EMPTY, map, "new-console", "p3", "switch", today);
    expect(stored.runs).toEqual([{ p: "new-console", who: "p3", pick: "switch", on: today, done: {} }]);
    const run = stored.runs[0];
    stored = markStep(stored, run, "spending", true, "2026-12-08");
    expect(stored.runs[0].done).toEqual({ spending: "2026-12-08" });
    stored = markStep(stored, run, "not-a-step", true, today);
    expect(stored.runs[0].done).toEqual({ spending: "2026-12-08" });
    stored = markStep(stored, run, "spending", false, today);
    expect(stored.runs[0].done).toEqual({});
    stored = finish(stored, run, "2026-12-09");
    expect(stored.runs[0].end).toBe("2026-12-09");
    expect(readProgrammes(json(stored))).toEqual(stored);
    expect(remove(stored, run).runs).toEqual([]);
  });

  it("refuses programmes that don't fit, duplicates and picks from outside the catalogue", () => {
    const map = family();
    const once = start(EMPTY, map, "first-ai-app", "p3", "chatgpt", today);
    expect(start(once, map, "first-ai-app", "p3", "gemini", today)).toBe(once);
    expect(start(EMPTY, map, "secondary-school", "p4", undefined, today)).toBe(EMPTY); // 15-16
    expect(start(EMPTY, map, "new-console", "p1", "xbox", today)).toBe(EMPTY); // an adult
    expect(start(EMPTY, map, "relative-online", "p3", undefined, today)).toBe(EMPTY); // a child
    expect(start(EMPTY, map, "new-device", "p3", "my phone", today)).toBe(EMPTY);
    expect(start(EMPTY, map, "new-device", "p3", undefined, today)).toBe(EMPTY);
    expect(start(EMPTY, map, "travel", "p1", undefined, today)).toBe(EMPTY);
    expect(start(EMPTY, map, "travel", "home", undefined, today).runs).toHaveLength(1);
    expect(start(EMPTY, map, "new-device", "p9", "iphone", today)).toBe(EMPTY);
  });

  it("rejects free text, names, extra fields, unknown steps and bad days", () => {
    const ok: Run = { p: "new-device", who: "p2", pick: "iphone", on: today, done: { account: today } };
    const read = (run: unknown) => readProgrammes({ version: 1, runs: [run] });
    expect(read(ok)).not.toBeNull();
    expect(read({ ...ok, name: "Sam" })).toBeNull();
    expect(read({ ...ok, pick: "Sam's iPhone" })).toBeNull();
    expect(read({ ...ok, pick: "xbox" })).toBeNull();
    expect(read({ ...ok, done: { note: today } })).toBeNull();
    expect(read({ ...ok, done: { account: "yesterday" } })).toBeNull();
    expect(read({ ...ok, done: { account: "2026-12-01" } })).toBeNull(); // before it started
    expect(read({ ...ok, who: "Grandma" })).toBeNull();
    expect(read({ ...ok, who: "home" })).toBeNull();
    expect(read({ p: "travel", who: "p1", on: today, done: {} })).toBeNull();
    expect(read({ p: "travel", who: "home", on: today, done: {}, pick: "iphone" })).toBeNull();
    expect(read({ ...ok, end: "2026-12-01" })).toBeNull();
    expect(read({ ...ok, on: "2026-02-30" })).toBeNull();
    expect(readProgrammes({ version: 1, runs: [ok, ok] })).toBeNull(); // two running for one person
    expect(readProgrammes({ version: 1, runs: [{ ...ok, on: "2026-12-01", done: {}, end: today }, ok] })).not.toBeNull();
    expect(readProgrammes({ version: 2, runs: [] })).toBeNull();
    expect(readProgrammes({ version: 1, runs: [], extra: 1 })).toBeNull();
    expect(readProgrammes(JSON.parse('{"version":1,"runs":[{"p":"new-device","who":"p2","pick":"iphone","on":"2026-12-07","done":{"__proto__":"2026-12-07"}}]}'))).toBeNull();
  });

  it("fits the slice budget in the worst case: the most runs, longest values, every step done", () => {
    const size = (id: ProgrammeId) => PROGRAMMES[id].stepIds.join("").length + PROGRAMMES[id].stepIds.length * 16 + id.length;
    const longest = [...PROGRAMME_IDS].sort((a, b) => size(b) - size(a))[0];
    expect(longest).toBe("new-device");
    const runs: Run[] = Array.from({ length: MAX_RUNS }, (_, i) => ({
      p: longest, who: `p${10 + i}` as Run["who"], pick: "android-tablet", on: today,
      done: Object.fromEntries(PROGRAMMES[longest].stepIds.map((id) => [id, today])), end: "2026-12-31",
    }));
    const worst: StoredProgrammes = { version: 1, runs };
    expect(JSON.stringify(worst).length).toBeLessThanOrEqual(MAX_PROGRAMMES_CHARS);
    expect(readProgrammes(json(worst))).toEqual(worst);
    // One run too many, or a record over the size cap, is rejected whole.
    expect(readProgrammes({ version: 1, runs: [...runs, { ...runs[0], who: "p40" }] })).toBeNull();
    expect(MAX_PROGRAMMES_CHARS).toBeLessThan(8000);
  });

  it("rejects a tampered slice through the member record, keeping the rest of the record", () => {
    const schema = { ...getMemberSchema(), sliceReaders };
    const bad = [
      { version: 1, runs: [{ p: "new-device", who: "p2", pick: "iphone", on: today, done: {}, child: "Sam" }] },
      { version: 1, runs: [{ p: "new-device", who: "p2", pick: "iphone", on: "2015-05-04", done: {}, birthday: "2015-05-04" }] },
      { version: 0, runs: [] },
      { version: 1, runs: [{ p: "first-ai-app", who: "p2", pick: "toString", on: today, done: {} }] },
      { version: 1, runs: [{ p: "first-ai-app", who: "p2", pick: "__proto__", on: today, done: {} }] },
    ];
    for (const slice of bad) {
      expect(readProgrammes(slice)).toBeNull();
      const member = parseMember({ version: 2, lessons: {}, tools: {}, practice: {}, slices: { [PROGRAMMES_SLICE]: slice } }, schema);
      expect(member === null || (member.version === 2 && member.slices[PROGRAMMES_SLICE] === undefined)).toBe(true);
    }
  });

  it("never keeps two runs of the same programme, person and start day", () => {
    const ok: Run = { p: "travel", who: "home", on: today, done: {} };
    expect(readProgrammes({ version: 1, runs: [{ ...ok, end: today }, ok] })).toBeNull();
    const map = family();
    let stored = start(EMPTY, map, "travel", "home", undefined, today);
    stored = finish(stored, stored.runs[0], today);
    stored = start(stored, map, "travel", "home", undefined, today); // same day: carries on with the same run
    expect(stored.runs).toHaveLength(1);
    expect(stored.runs[0].end).toBeUndefined();
    expect(readProgrammes(json(stored))).toEqual(stored);
  });

  it("refuses write dates that aren't days", () => {
    const map = family();
    expect(start(EMPTY, map, "travel", "home", undefined, "tomorrow")).toBe(EMPTY);
    const stored = start(EMPTY, map, "travel", "home", undefined, today);
    expect(markStep(stored, stored.runs[0], "backup", true, "2026-13-01")).toBe(stored);
    expect(finish(stored, stored.runs[0], "")).toBe(stored);
  });

  it("never drops a saved programme to make room: one has to be removed first", () => {
    const map = family();
    let stored: StoredProgrammes = EMPTY;
    for (let i = 0; i < MAX_RUNS; i++) {
      const day = `2026-12-${String(i + 1).padStart(2, "0")}`;
      stored = start(stored, map, "travel", "home", undefined, day);
      stored = finish(stored, stored.runs.at(-1)!, day);
    }
    expect(start(stored, map, "travel", "home", undefined, "2027-01-05")).toBe(stored);
    const after = start(remove(stored, stored.runs[3]), map, "travel", "home", undefined, "2027-01-05");
    expect(after.runs).toHaveLength(MAX_RUNS);
    expect(after.runs[0].on).toBe("2026-12-01");
  });

  it("keeps a secondary school run when the child moves up an age band", () => {
    const map = family();
    const stored = start(EMPTY, map, "secondary-school", "p3", undefined, today);
    const older = { ...map, people: map.people.map((p) => p.id === "p3" ? { ...p, ageBand: "13-14" as const } : p) };
    expect(forMap(stored, older)).toHaveLength(1);
    expect(pruneRuns(stored, older)).toBe(stored);
    expect(start(EMPTY, older, "secondary-school", "p3", undefined, today)).toBe(EMPTY);
  });

  it("drops runs for people no longer on the map, from view and from what is stored", () => {
    const map = family();
    const stored = start(start(EMPTY, map, "new-console", "p3", "xbox", today), map, "travel", "home", undefined, today);
    const smaller = { ...map, people: map.people.filter((p) => p.id !== "p3") };
    expect(forMap(stored, smaller).map((r) => r.p)).toEqual(["travel"]);
    expect(pruneRuns(stored, smaller).runs.map((r) => r.p)).toEqual(["travel"]);
    expect(pruneRuns(stored, map)).toBe(stored);
    // A removed child's id reused for an adult: the console programme doesn't fit, so it isn't shown or kept.
    const reused = { ...map, people: map.people.map((p) => p.id === "p3" ? { ...p, role: "adult" as const, ageBand: undefined, bandOn: undefined, relation: "partner" as const } : p) };
    expect(forMap(stored, reused).map((r) => r.p)).toEqual(["travel"]);
    expect(withoutPerson(stored, "p3").runs.map((r) => r.p)).toEqual(["travel"]);
    expect(withoutPerson(stored, "p2")).toBe(stored);
  });

  it("starts fresh when restarted the same day with a different device", () => {
    const map = family();
    let stored = start(EMPTY, map, "new-console", "p3", "switch", today);
    stored = markStep(stored, stored.runs[0], "child-account", true, today);
    stored = finish(stored, stored.runs[0], today);
    // Another console would overwrite today's finished marks, so it has to be confirmed.
    expect(start(stored, map, "new-console", "p3", "xbox", today)).toBe(stored);
    const xbox = start(stored, map, "new-console", "p3", "xbox", today, true);
    expect(xbox.runs).toEqual([{ p: "new-console", who: "p3", pick: "xbox", on: today, done: {} }]);
    const again = start(stored, map, "new-console", "p3", "switch", today);
    expect(again.runs[0].done).toEqual({ "child-account": today });
  });
});

describe("programme steps", () => {
  const map = family();
  const people = map.people;
  const cases = PROGRAMME_IDS.flatMap((id) => {
    const programme = PROGRAMMES[id];
    const who: (Person | undefined)[] = programme.household ? [undefined] : people.filter((p) => fitsPerson(programme, p));
    return who.flatMap((person) => picksFor(id).map((pick) => ({ id, person, pick })));
  });

  it("every programme can be started by someone in a typical household", () => {
    for (const id of PROGRAMME_IDS) expect(cases.some((c) => c.id === id), id).toBe(true);
  });

  it("uses only declared step ids, once each, with copy inside the rules", () => {
    for (const { id, person, pick } of cases) {
      const steps = PROGRAMMES[id].steps({ map, person, pick });
      expect(steps.length, id).toBeGreaterThanOrEqual(5);
      const ids = steps.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const step of steps) {
        expect(PROGRAMMES[id].stepIds).toContain(step.id);
        const words = [step.title, step.why, ...step.steps].join(" ").replace("“safe account”", "")
          // Shared item 1 (SETTLED C): the step after it starts with these words, as the emergency thread settled them.
          .replace("Otherwise, if safe,", "");
        expect(words, `${id}/${step.id}`).not.toMatch(/\b(safe|safely|protected|guarantee[ds]?|coach|better than)\b/i);
        expect(words).not.toMatch(/undefined|null|\[object/);
        expect(step.minutes).toBeGreaterThan(0);
      }
    }
  });

  it("links only to pages and guides that exist and are on the launch list", () => {
    const routes = new Set<string>();
    for (const { id, person, pick } of cases) for (const step of PROGRAMMES[id].steps({ map, person, pick })) if (step.link) routes.add(step.link.href);
    for (const href of routes) {
      expect(isLaunchPath(href), `${href} is switched off`).toBe(true);
      const [, section, kind, slug] = href.split("/");
      if (section === "library" && kind === "platforms" && slug) expect(existsSync(`content/platforms/${slug}.mdx`), href).toBe(true);
      else if (section === "library" && kind === "playbooks" && slug) expect(existsSync(`content/playbooks/${slug}.mdx`), href).toBe(true);
      else if (section === "guides" && kind) expect(existsSync(`content/guides/${kind}.mdx`), href).toBe(true);
      else expect(existsSync(`app${href}/page.tsx`), href).toBe(true);
    }
  });

  it("shows what's for now and what's for later, by phase", () => {
    const stored = start(EMPTY, map, "new-console", "p3", "switch", today);
    const view = viewRun(map, stored.runs[0], today);
    expect(view.next?.id).toBe("child-account");
    expect(view.steps.find((s) => s.id === "recheck")).toMatchObject({ status: "soon", from: "2027-01-06" });
    const later = viewRun(map, stored.runs[0], "2027-01-06");
    expect(later.steps.every((s) => s.status === "now")).toBe(true);
    expect(context(map, stored.runs[0]).person?.id).toBe("p3");
  });

  it("names the device, tool or console chosen, and never a person's name", () => {
    const steps = PROGRAMMES["new-console"].steps({ map, person: people[2], pick: "switch" });
    expect(steps[0].title).toContain("Nintendo Switch");
    expect(steps.some((s) => s.steps.join(" ").includes("Nintendo Switch Parental Controls app"))).toBe(true);
    const ai = PROGRAMMES["first-ai-app"].steps({ map, person: people[2], pick: "chatgpt" });
    expect(ai.map((s) => s.id)).toContain("pact");
    expect(ai.map((s) => s.id)).toContain("school");
  });
});

describe("corrected programme words", () => {
  const map = family();
  const text = (id: ProgrammeId, who: string | undefined, pick?: string) =>
    PROGRAMMES[id].steps(context(map, { who: (who ?? "home") as never, pick })).flatMap((s) => [s.title, ...s.steps]).join(" ");

  it("never offers a helper's own details as an older relative's recovery", () => {
    const older = map.people.find((p) => p.role === "older")!.id;
    expect(text("relative-online", older)).toContain("Don’t add your own email or phone for recovery.");
    expect(text("relative-online", older)).not.toMatch(/agree together whether your email/);
    // Roll-44 Q06 J01-6: closed, no callback shows, and so no landline line either (astra-roll44-q06.test.ts).
    expect(text("relative-online", older)).not.toContain("landline");
  });

  it("checks the school's AI rule for every child, before first use", () => {
    const young = { ...map, people: map.people.map((p) => p.id === "p3" ? { ...p, ageBand: "5-10" as const } : p) };
    const ids = PROGRAMMES["first-ai-app"].steps(context(young, { who: "p3", pick: "claude" })).map((s) => s.id);
    expect(ids.indexOf("school")).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf("school")).toBeLessThan(ids.indexOf("together"));
    expect(text("first-ai-app", "p3", "claude")).not.toContain("use it only together");
  });

  it("gives a Fire tablet words that are true for it, and a basic mobile no app steps", () => {
    expect(text("new-device", "p3", "android-tablet")).toContain("Amazon Kids child profile on a Fire tablet");
    const basic = PROGRAMMES["new-device"].steps(context(map, { who: "p3", pick: "basic-phone" })).map((s) => s.id);
    expect(basic).not.toContain("apps");
    expect(basic).not.toContain("controls");
  });
});

describe("programmes on a shared plan", () => {
  const steps = (map: HouseholdMap, id: ProgrammeId, who: string, pick: string | undefined, viewer: string | null) =>
    PROGRAMMES[id].steps(context(map, { who: who as never, pick }, viewer as never));
  const find = (list: { id: string; title: string; why: string; steps: string[] }[], stepId: string) => list.find((s) => s.id === stepId)!;

  it("say \"you\" to the adult reading, and call the maker \"your partner\" when the partner reads", () => {
    const map = family();
    const partner = map.people.find((p) => p.relation === "partner")!.id;
    expect(partner).toBe("p2");
    // A first-AI-app run for the maker, read by the partner.
    expect(find(steps(map, "first-ai-app", "p1", "chatgpt", partner), "check-answer").steps[0]).toBe("Pick something ChatGPT told your partner this week.");
    expect(find(steps(map, "first-ai-app", "p1", "chatgpt", null), "check-answer").steps[0]).toBe("Pick something ChatGPT told you this week.");
    // A new-device run for the partner, read by the partner, and by the maker.
    expect(find(steps(map, "new-device", partner, "iphone", partner), "practice").title).toBe("Go through a made-up scam text");
    expect(find(steps(map, "new-device", partner, "iphone", null), "practice").title).toBe("Go through a made-up scam text with your partner");
    expect(find(steps(map, "new-device", "p1", "iphone", partner), "practice").title).toBe("Go through a made-up scam text with your partner");
    // A child id is never a viewer: the map's "you" entry reads it, exactly as unshared.
    expect(JSON.stringify(steps(map, "new-device", partner, "iphone", "p3"))).toBe(JSON.stringify(steps(map, "new-device", partner, "iphone", null)));
    expect(context(map, { who: "p1", pick: undefined }, partner).viewer).toBe(partner);
  });

  it("give a relative going online who reads it themselves a version written to them, same steps", () => {
    const map = family();
    const relative = map.people.find((p) => p.role === "older")!.id;
    const own = steps(map, "relative-online", relative, undefined, relative);
    const helper = steps(map, "relative-online", relative, undefined, null);
    expect(own.map((s) => s.id)).toEqual(helper.map((s) => s.id)); // marks keep working whoever reads
    expect(find(own, "ask-first").title).toBe("Decide what you want to be able to do");
    expect(find(own, "recovery").steps[1]).toMatch(/^If you’d like, add someone you trust as an Apple Recovery Contact, which helps you get back in without letting them see your account\./);
    expect(find(helper, "ask-first").title).toMatch(/^Ask your .+ what they want to be able to do$/);
    expect(find(helper, "recovery").steps[1]).toMatch(/^If they’d like, add you as an Apple Recovery Contact/);
    for (const step of own) for (const text of [step.title, step.why, ...step.steps]) expect(text).not.toMatch(/\bAsk you\b|\badd you\b|\bwith you\b/);
  });
});
