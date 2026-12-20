/**
 * KW-ADVLIB: the advanced library (pricing/family-plus-round3, 16 Dec). Three longer tracks for grown-ups and teens,
 * each with six short sessions in the existing course format: a scenario, a choice with feedback, and a family action.
 * Separate from the academy age tracks in ./tracks.ts, which this file never changes or extends.
 *
 * Dark: default OFF. ADVANCED_LIBRARY_PREVIEW=1 opens /library/advanced on a local development or test server only.
 * A production build, the R0 free site and the preview site never open it, whatever the setting. The route is not on
 * the launch list, sitemap, robots or member nav, so middleware also returns 404 for it in production.
 *
 * All wording is draft and registered as pending-ben claims (CLM-1600 and up). Every case is made up. Nothing a
 * family chooses is stored or sent: the player keeps answers in memory only and no progress is saved.
 */
import type { Option, Route, Step } from "../../components/course/types";
import { isPreviewSite } from "../preview";
import { isFreeSiteOnly } from "../release";
import { TEENS } from "../../content/academy-advanced/teens";
import { AI_AT_WORK } from "../../content/academy-advanced/ai-at-work";
import { GRANDPARENT } from "../../content/academy-advanced/grandparent";

export interface AdvancedSession {
  id: string;
  title: string;
  minutes: number;
  /** The register entry for `summary`. */
  claim: string;
  summary: string;
  /** Part 1: the made-up scenario, read aloud. */
  scenario: string[];
  /** Parts 2 and 3: the choice, and feedback on every option. */
  choice: { title: string; lead: string; options: Option[] };
  /** Part 4: something to do together for real. */
  action: { title: string; steps: string[] };
  talk: string[];
}

export interface AdvancedTrack {
  id: "teens" | "ai-at-work" | "grandparent";
  name: string;
  who: string;
  how: string;
  /** The register entry for `how`. */
  claim: string;
  /** The player's route id: decides nothing but the label shown. */
  route: Route["id"];
  sessions: AdvancedSession[];
}

type Env = Record<string, string | undefined>;

export function advancedLibraryEnabled(env: Env = process.env): boolean {
  return env.ADVANCED_LIBRARY_PREVIEW === "1" &&
    (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW);
}

export const ADVANCED_TRACKS: readonly AdvancedTrack[] = [TEENS, AI_AT_WORK, GRANDPARENT];

/** The tracks a page may show: none unless the flag is on. */
export function advancedTracks(env: Env = process.env): readonly AdvancedTrack[] {
  return advancedLibraryEnabled(env) ? ADVANCED_TRACKS : [];
}

export const findAdvancedTrack = (id: string, env: Env = process.env) => advancedTracks(env).find((t) => t.id === id) ?? null;

export function findAdvancedSession(track: string, session: string, env: Env = process.env) {
  const t = findAdvancedTrack(track, env);
  const s = t?.sessions.find((x) => x.id === session);
  return t && s ? { track: t, session: s } : null;
}

/** Links on the dark pages stand alone (not inside a sentence), so each gets a 44px tap target (browser walk, 18 Dec). */
export const tapTarget = { display: "inline-flex", alignItems: "center", minHeight: 44 } as const;

export const advancedCopy = {
  intro: "Three longer tracks for after the basics: a parent and a teenager together, grown-ups using AI at work, and grandparents helping with a first phone.",
  draft: "Draft for testing. The wording here may change.",
  answers: "Every case is made up. Your answers aren’t saved or sent.",
  end: "Your family action is below this practice round.",
  talk: "Anyone can skip a question.",
} as const;

export const advancedCopyClaims: Record<keyof typeof advancedCopy, string> = {
  intro: "CLM-1600",
  draft: "CLM-1601",
  answers: "CLM-1602",
  end: "CLM-1603",
  talk: "CLM-1604",
};

/** The course player's steps for one session: scenario, choice (with feedback), then the family action. */
export function sessionSteps(s: AdvancedSession): Step[] {
  return [
    { kind: "read", title: s.title, body: s.scenario },
    { kind: "choice", title: s.choice.title, lead: s.choice.lead, options: s.choice.options },
    { kind: "end", title: s.action.title, body: [advancedCopy.end], links: [{ label: s.action.title, href: "#action" }] },
  ];
}

export function sessionRoute(track: AdvancedTrack, s: AdvancedSession): Route {
  return { id: track.route, name: track.name, ages: track.who, how: track.how, steps: sessionSteps(s) };
}
