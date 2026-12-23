// KW-ADVLIB: advanced library tracks (teens, AI at work, grandparent). Dark behind a default-OFF flag, never in
// production, noindex, not on the launch list, sitemap, robots or member nav, and every new line is a pending-ben
// claim in CLM-1600 and up.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import register from "../content/claims/register.json";
import { lintText } from "../lib/content-lint.mjs";
import { isLaunchPath } from "../lib/launch";
import { TRACKS } from "../lib/academy/tracks";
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
const ours = register.claims.filter((c) => /^CLM-\d{4}$/.test(c.id) && claimNumber(c.id) >= 1600 && claimNumber(c.id) < 1700);
const byId = new Map(register.claims.map((c) => [c.id, c]));
const PAGES = ["app/library/advanced/page.tsx", "app/library/advanced/[track]/page.tsx", "app/library/advanced/[track]/[session]/page.tsx"];
const CONTENT = readdirSync(join(ROOT, "content/academy-advanced")).map((f) => `content/academy-advanced/${f}`);

const allSessionText = () => ADVANCED_TRACKS.flatMap((t) => [t.name, t.who, t.how, ...t.sessions.flatMap((s) => [
  s.title, s.summary, ...s.scenario, s.choice.title, s.choice.lead, ...s.choice.options.flatMap((o) => [o.label, o.feedback]),
  s.action.title, ...s.action.steps, ...s.talk,
])]);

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

  it("gives every session the four parts: scenario, choice, feedback and family action", () => {
    for (const track of ADVANCED_TRACKS) for (const s of track.sessions) {
      const at = `${track.id}/${s.id}`;
      expect(s.scenario.length, at).toBeGreaterThan(0);
      expect(s.scenario.every((p) => p.trim().length > 20), at).toBe(true);
      expect(s.choice.lead.trim().length, at).toBeGreaterThan(10);
      expect(s.choice.options.length, at).toBeGreaterThanOrEqual(2);
      expect(s.choice.options.some((o) => o.outcome === "next"), at).toBe(true);
      expect(s.choice.options.some((o) => o.outcome !== "next"), at).toBe(true);
      for (const o of s.choice.options) expect(o.feedback.trim().length, `${at}: ${o.label}`).toBeGreaterThan(10);
      expect(s.action.title.trim().length, at).toBeGreaterThan(3);
      expect(s.action.steps.length, at).toBeGreaterThanOrEqual(2);
      const steps = sessionSteps(s);
      expect(steps.map((x) => x.kind)).toEqual(["read", "choice", "end"]);
      expect(sessionRoute(track, s).steps).toEqual(steps);
    }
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
      expect(claim!.status).toBe("pending-ben");
      expect(claim).not.toHaveProperty("approvedBy");
      expect(claim).not.toHaveProperty("approvedOn");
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
    const banned = /\b(safe|safer|safely|protect\w*|verified|certif\w*|guarantee\w*|reviewed|certificate|monitor\w*|spy\w*|secretly|track(?:ing)? (?:their|your child)|read (?:their|your child’s) messages|proven|effective\w*)\b/i;
    for (const line of text) expect(line, line).not.toMatch(banned);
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
