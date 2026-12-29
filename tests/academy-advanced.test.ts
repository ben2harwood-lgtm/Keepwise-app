// KW-ADVLIB: advanced library tracks (teens, AI at work, grandparent). Dark behind a default-OFF flag, never in
// production, noindex, not on the launch list, sitemap, robots or member nav, and every new line is a pending-ben
// claim in CLM-1600 and up.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import register from "../content/claims/register.json";
import { lintText } from "../lib/content-lint.mjs";
import { isLaunchPath } from "../lib/launch";
import { TRACKS } from "../lib/academy/tracks";
import { waitingUntouchedOrApproved } from "./helpers/switch-state";
import { COURSE_SESSIONS } from "../lib/course/sessions";
import { sitemapPaths } from "../app/sitemap";
import {
  ADVANCED_TRACKS, advancedCopy, advancedCopyClaims, advancedLibraryEnabled, advancedTracks, findAdvancedSession,
  findAdvancedTrack, sessionRoute, sessionSteps,
} from "../lib/academy/advanced";

const ROOT = join(__dirname, "..");
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const ON = { NODE_ENV: "test", ADVANCED_LIBRARY_PREVIEW: "1" };
const claimNumber = (id: string) => Number(id.slice(4));
/**
 * The advanced library opens address by address in the real ACADEMY_OPEN (lib/academy/open.mjs). The pages below are
 * rendered with it pinned closed; the register is read against the real list.
 */
const realOpen = await vi.importActual<{ academyOpens: (path: string) => boolean }>("../lib/academy/open.mjs");
const ADVANCED_OPEN = ["/library/advanced", "/library/advanced/teens", "/library/advanced/adults"].some((path) => realOpen.academyOpens(path));
const ours = register.claims.filter((c) => /^CLM-\d{4}$/.test(c.id) && claimNumber(c.id) >= 1600 && claimNumber(c.id) < 1700);
const byId = new Map(register.claims.map((c) => [c.id, c]));
const PAGES = ["app/library/advanced/page.tsx", "app/library/advanced/[track]/page.tsx", "app/library/advanced/[track]/[session]/page.tsx"];
const CONTENT = readdirSync(join(ROOT, "content/academy-advanced")).map((f) => `content/academy-advanced/${f}`);

const allSessionText = () => ADVANCED_TRACKS.flatMap((t) => [t.name, t.who, t.how, ...t.sessions.flatMap((s) => [
  s.title, s.aim, s.summary, ...s.rule, ...[s.scene, ...s.cases].flatMap((c) => [c.title, c.lead, ...c.options.flatMap((o) => [o.label, o.feedback])]),
  s.say.prompt, ...s.say.example, s.recall, s.back, s.action.title, ...s.action.steps, ...s.talk, s.facilitator,
])]);

const everySession = ADVANCED_TRACKS.flatMap((track) => track.sessions.map((s) => ({ at: `${track.id}/${s.id}`, track, s, choices: [s.scene, ...s.cases] })));
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** Flesch-Kincaid grade with a simple syllable count: a guard against drift, not an exact score. */
function grade(texts: string[]): number {
  const sentences = texts.flatMap((t) => t.split(/[.!?:]+/)).filter((t) => /[a-z]/i.test(t)).length;
  const list = texts.join(" ").toLowerCase().match(/[a-z’]+/g) ?? [];
  const syllables = list.reduce((n, w) => n + Math.max(1, (w.replace(/([^aeiouyl])e$/, "$1").match(/[aeiouy]+/g) ?? []).length), 0);
  return 0.39 * (list.length / sentences) + 11.8 * (syllables / list.length) - 15.59;
}

// The draft flag alone: nothing listed as open. tests/academy/open.test.tsx covers listed sessions.
vi.mock("../lib/academy/open.mjs", () => ({ ACADEMY_OPEN: [], academyOpens: () => false }));

describe("advanced library flag", () => {
  it("is off by default", () => {
    expect(advancedLibraryEnabled({})).toBe(false);
    expect(advancedLibraryEnabled({ NODE_ENV: "development" })).toBe(false);
    expect(advancedLibraryEnabled({ NODE_ENV: "test", ADVANCED_LIBRARY_PREVIEW: "0" })).toBe(false);
  });

  it("opens only on a local development or test server", () => {
    expect(advancedLibraryEnabled(ON)).toBe(true);
    expect(advancedLibraryEnabled({ ...ON, NODE_ENV: "development" })).toBe(true);
    expect(advancedLibraryEnabled({ ...ON, NODE_ENV: "production" })).toBe(false);
    expect(advancedLibraryEnabled({ ADVANCED_LIBRARY_PREVIEW: "1" })).toBe(false);
    expect(advancedLibraryEnabled({ ...ON, KEEPWISE_RELEASE: "r0" })).toBe(false);
    expect(advancedLibraryEnabled({ ...ON, KEEPWISE_PREVIEW: "1" })).toBe(false);
  });

  it("shows tracks only when the flag is on", () => {
    expect(advancedTracks({})).toEqual([]);
    expect(advancedTracks({ ...ON, NODE_ENV: "production" })).toEqual([]);
    expect(findAdvancedTrack("teens", {})).toBeNull();
    expect(findAdvancedSession("teens", ADVANCED_TRACKS[0].sessions[0].id, {})).toBeNull();
    expect(advancedTracks(ON).map((t) => t.id)).toEqual(["teens", "ai-at-work", "grandparent"]);
    expect(findAdvancedTrack("teens", ON)?.id).toBe("teens");
    expect(findAdvancedSession("teens", "made-up", ON)).toBeNull();
  });
});

describe("advanced library content", () => {
  it("has three tracks of six short sessions with unique ids", () => {
    expect(ADVANCED_TRACKS).toHaveLength(3);
    for (const track of ADVANCED_TRACKS) {
      expect(track.sessions, track.id).toHaveLength(6);
      expect(new Set(track.sessions.map((s) => s.id)).size).toBe(6);
      for (const s of track.sessions) {
        expect(s.id).toMatch(/^[a-z0-9-]+$/);
        expect(s.minutes).toBeGreaterThan(0);
        expect(s.minutes).toBeLessThanOrEqual(15);
      }
    }
  });

  it.each(everySession)("$at: chooses first, then hears the rule, then says it back", ({ track, s }) => {
    expect(s.aim).toMatch(/^After this, you can /);
    const steps = sessionSteps(s);
    expect(steps.map((x) => x.kind)).toEqual(["choice", "read", ...s.cases.map(() => "choice"), "say", "end"]);
    expect(sessionRoute(track, s).steps).toEqual(steps);
    const rule = steps[1];
    if (rule.kind !== "read") throw new Error("Missing rule");
    expect(rule.title).toBe("What you just did");
    expect(rule.body).toEqual([...s.rule, s.summary]);
    expect(rule.body.length).toBeGreaterThanOrEqual(2);
    expect(rule.body.length).toBeLessThanOrEqual(4);
    expect(s.say.prompt).toMatch(/finish: “If .+, then I \.\.\.”/);
    expect(s.say.example.join(" ")).toMatch(/“If .+, then /);
    const end = steps.at(-1)!;
    if (end.kind !== "end") throw new Error("Missing end");
    expect(end.body).toEqual([s.recall, s.back, advancedCopy.end]);
    expect(s.recall).toMatch(/^Without scrolling up, /);
    expect(s.back).toMatch(/^Come back .+Your practice answers aren’t saved\.$/);
  });

  it.each(everySession)("$at: has a changed case and one where the answer is yes", ({ s }) => {
    expect(s.cases.length).toBeGreaterThanOrEqual(2);
    expect(s.cases.length).toBeLessThanOrEqual(3);
    expect(s.cases.filter((c) => c.kind === "genuine")).toHaveLength(1);
    expect(s.cases.some((c) => c.kind === "changed")).toBe(true);
  });

  it.each(everySession)("$at: gives each choice one best answer, one partial and one wrong turn, with a next thing to look at", ({ choices }) => {
    for (const c of choices) {
      expect(c.lead, c.title).toMatch(/\?$/);
      expect(c.options.map((o) => o.outcome).sort(), c.title).toEqual(["next", "retry", "stay"]);
      for (const o of c.options) {
        expect(o.feedback, o.label).not.toMatch(/what the trick wanted|^(?:no|wrong)\b/i);
        if (o.outcome === "next") expect(o.feedback, o.label).toMatch(/^Yes\./);
        else expect(o.feedback, o.label).toMatch(/\?/);
      }
    }
  });

  it.each(everySession)("$at: moves the best answer about and doesn’t give it away by length", ({ choices }) => {
    const spots = [0, 1, 2].map((i) => choices.filter((c) => c.options[i].outcome === "next").length);
    expect(Math.max(...spots) - Math.min(...spots)).toBeLessThanOrEqual(1);
    const longest = choices.filter((c) => {
      const best = c.options.find((o) => o.outcome === "next")!;
      return c.options.every((o) => o === best || o.label.length < best.label.length);
    });
    expect(longest.length, longest.map((c) => c.title).join(", ")).toBeLessThanOrEqual(1);
  });

  it.each(everySession)("$at: ends with an action, two questions and a line for whoever runs it", ({ track, s }) => {
    expect(s.action.title.trim().length).toBeGreaterThan(3);
    expect(s.action.steps.length).toBeGreaterThanOrEqual(3);
    expect(s.action.steps.length).toBeLessThanOrEqual(5);
    expect(s.action.steps.join(" ")).toMatch(/\b(?:Pick an? (?:day|evening|meal)|Before the next visit)\b/);
    expect(s.action.steps.at(-1)).toMatch(/if-then.*“If .+, then /);
    expect(s.talk).toHaveLength(2);
    expect(s.facilitator).toMatch(track.id === "teens" ? /^Adult: / : /^Facilitator: /);
    expect(s.facilitator).toMatch(/“.+”/);
    expect(s.facilitator).toMatch(/\b(?:Stop if|we can stop)\b/);
  });

  it.each(everySession)("$at: states an honest length and stays readable", ({ track, s, choices }) => {
    expect(s.minutes).toBeLessThanOrEqual(track.id === "teens" ? 20 : 9);
    // Every option read, one feedback line heard per choice plus one retry, time to think, and a minute or more to talk.
    const teens = track.id === "teens";
    const heard = [s.aim, ...s.rule, s.summary, s.say.prompt, ...s.say.example, s.recall, s.back, s.facilitator,
      ...choices.flatMap((c) => [c.title, c.lead, ...c.options.map((o) => o.label), ...c.options.slice(0, 2).map((o) => o.feedback)])];
    const minutes = words(heard.join(" ")) / (teens ? 130 : 160) + choices.length * 0.4 + (teens ? 1.5 : 1);
    expect(minutes).toBeLessThanOrEqual(s.minutes + 0.5);
    expect(minutes).toBeGreaterThan(s.minutes - 2);
    const all = [s.aim, ...s.rule, s.summary, s.say.prompt, ...s.say.example, s.recall, s.back, ...s.action.steps, ...s.talk,
      ...choices.flatMap((c) => [c.lead, ...c.options.flatMap((o) => [o.label, o.feedback])])];
    expect(grade(all)).toBeLessThan(teens ? 7 : 9);
  });

  it("cites only NCSC pages, for facts about AI tools", () => {
    for (const { at, s } of everySession) {
      const named = JSON.stringify(s).match(/NCSC|National Cyber Security Centre|\bICO\b/);
      if (named) expect(at).toMatch(/^ai-at-work\/|ai-and-homework$/);
    }
    for (const f of ["teens", "ai-at-work"]) expect(read(`content/academy-advanced/${f}.ts`)).toContain("https://www.ncsc.gov.uk/");
  });

  it("references only claim ids that exist, in its own range, pending Ben", () => {
    const referenced = [
      ...ADVANCED_TRACKS.flatMap((t) => [t.claim, ...t.sessions.map((s) => s.claim)]),
      ...Object.values(advancedCopyClaims),
    ];
    expect(new Set(referenced).size).toBe(referenced.length);
    for (const id of referenced) {
      const claim = byId.get(id);
      expect(claim, id).toBeDefined();
      expect(claimNumber(id)).toBeGreaterThanOrEqual(1600);
      expect(claimNumber(id)).toBeLessThan(1700);
      if (!ADVANCED_OPEN) {
        expect(claim!.status).toBe("pending-ben");
        expect(claim).not.toHaveProperty("approvedBy");
        expect(claim).not.toHaveProperty("approvedOn");
      } else {
        // Open (an advanced address in ACADEMY_OPEN): every line it shows is approved, by a named approver on a real date.
        expect(claim!.status, id).toBe("approved");
        expect(waitingUntouchedOrApproved(claim as never), id).toBe(true);
      }
    }
    // Nothing in our range is left unreferenced.
    expect(ours.map((c) => c.id).sort()).toEqual([...referenced].sort());
  });

  it("registers the exact wording each claim id points at", () => {
    for (const track of ADVANCED_TRACKS) {
      expect(byId.get(track.claim)?.wording).toBe(track.how);
      for (const s of track.sessions) expect(byId.get(s.claim)?.wording, s.id).toBe(s.summary);
    }
    for (const [key, id] of Object.entries(advancedCopyClaims)) {
      expect(byId.get(id)?.wording, key).toBe(advancedCopy[key as keyof typeof advancedCopy]);
    }
  });

  it("passes content-lint and keeps to the wording rules", () => {
    const text = [...allSessionText(), ...Object.values(advancedCopy)];
    for (const line of text) expect(lintText(line, { filePath: "content/academy-advanced/x.ts", allow: [] }), line).toEqual([]);
    const banned = /\b(safe|safer|safely|protect\w*|verified|certif\w*|guarantee\w*|reviewed|certificate|monitor\w*|spy\w*|secretly|track(?:ing)? (?:their|your child)|read (?:their|your child’s) messages|proven|coach\w*|detects?|better than|per cent|effective\w*)\b/i;
    // Shared emergency wording says "If safe," so nobody is told to stand up to a collector. Nothing else may use the word.
    for (const line of text) expect(line.replace("If safe, don’t hand anything over.", ""), line).not.toMatch(banned);
    for (const line of text) expect(line, line).not.toMatch(/[—–'"]|\d ?%/);
    // UK spelling for the words this content uses.
    for (const line of text) expect(line, line).not.toMatch(/\b(color|realize|organize|apologize|program\b|behavior)/i);
  });

  it("names no price, buy link, plan or checker", () => {
    const files = [...PAGES, ...CONTENT, "lib/academy/advanced.ts"];
    for (const f of files) {
      const src = read(f);
      expect(src, f).not.toMatch(/£|\bprice\b|checkout|data-kw-buy|\/pricing|Family Plus|PLUS_ON_SALE|CHECKER_OPEN|\/library\/check\b|request-check/);
    }
  });
});

describe("advanced library routes", () => {
  it("show the aim first and keep the rule for after the first choice", () => {
    expect(read(PAGES[1])).toContain("{s.aim}");
    expect(read(PAGES[2])).toContain("{session.aim}");
    for (const f of PAGES) expect(read(f), f).not.toMatch(/\.summary\b/);
    expect(read(PAGES[2]).indexOf("{session.facilitator}")).toBeLessThan(read(PAGES[2]).indexOf('id="practice"'));
  });

  it("carry the disclosure script wherever a child may be in the room", () => {
    const src = read(PAGES[2]);
    expect(src).toContain('const family = track.id !== "ai-at-work";');
    // The words live in the one shared component; tests/academy/disclosure.test.ts pins them.
    expect(src).toContain("{family && <SomethingReal />}");
  });

  it("404 when the flag is off, then require library access, and are noindex", () => {
    for (const f of PAGES) {
      const src = read(f);
      expect(src, f).toMatch(/if \(!advancedLibraryEnabled\(\)\) notFound\(\);\s*await requireLibraryAccess\(\);/);
      expect(src, f).toContain("robots: { index: false, follow: false }");
      expect(src, f).toContain('export const dynamic = "force-dynamic";');
    }
  });

  it("stay off the launch list, sitemap, robots and member nav", () => {
    for (const path of ["/library/advanced", "/library/advanced/teens", "/library/advanced/teens/group-chat-screenshots"]) {
      expect(isLaunchPath(path), path).toBe(false);
    }
    expect(sitemapPaths(true).some((p) => p.includes("advanced"))).toBe(false);
    expect(sitemapPaths(false).some((p) => p.includes("advanced"))).toBe(false);
    // middleware.ts mentions the route only to refuse it with a real 404: tests/advanced-library-404.test.ts.
    for (const f of ["lib/launch.ts", "lib/release.ts", "app/sitemap.ts", "app/robots.ts", "lib/search.ts", "lib/member/ui.tsx", "app/library/page.tsx"]) {
      expect(read(f), f).not.toMatch(/library\/advanced|academy-advanced|ADVANCED_LIBRARY/);
    }
  });

  it("do not leak into the free course lists or the existing academy tracks", () => {
    const ids = new Set(ADVANCED_TRACKS.flatMap((t) => [t.id, ...t.sessions.map((s) => s.id)]));
    expect(TRACKS.some((t) => ids.has(t.id))).toBe(false);
    expect(TRACKS.flatMap((t) => t.activities).some((a) => ids.has(a.id))).toBe(false);
    expect(COURSE_SESSIONS.some((s) => ids.has(s.id))).toBe(false);
    expect(read("lib/academy/tracks.ts")).not.toMatch(/advanced/i);
    expect(read("lib/course/sessions.ts")).not.toMatch(/advanced/i);
  });
});
