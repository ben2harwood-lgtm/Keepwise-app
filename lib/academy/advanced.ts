/**
 * KW-ADVLIB: the advanced library (pricing/family-plus-round3, 16 Dec). Three longer tracks for grown-ups and teens,
 * each with six short sessions in the existing course format: a scene and a choice first, then the rule, then further
 * choices (one changed case, one where the answer is yes), a teach-back, a recall question and a family action.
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
import { academyOpens } from "./open.mjs";
import { TEENS } from "../../content/academy-advanced/teens";
import { AI_AT_WORK } from "../../content/academy-advanced/ai-at-work";
import { GRANDPARENT } from "../../content/academy-advanced/grandparent";

export interface AdvancedChoice {
  title: string;
  /** The made-up scene and the question. */
  lead: string;
  options: Option[];
}

export interface AdvancedCase extends AdvancedChoice {
  /** "changed": the first answer isn't enough by itself. "genuine": the best answer says yes, after a fair check. */
  kind: "changed" | "genuine";
}

export interface AdvancedSession {
  id: string;
  title: string;
  /** The practice round only, read at an easy pace. The family action comes on top. */
  minutes: number;
  /** "After this, you can ...": shown before the practice. The last case tests it. */
  aim: string;
  /** The register entry for `summary`. */
  claim: string;
  /** The rule in a sentence or two. Shown after the first choice, never before it. */
  summary: string;
  /** Part 1: the scene, with a first choice before any rule. */
  scene: AdvancedChoice;
  /** Part 2: "What you just did", in one to three lines. `summary` closes the step. */
  rule: string[];
  /** Part 3: at least two more cases, with one of each kind. */
  cases: AdvancedCase[];
  /** Part 4: teach it back, and finish an if-then. */
  say: { prompt: string; example: string[] };
  /** Part 5: a question from memory, and a reason to come back. */
  recall: string;
  back: string;
  /** Part 6: something to do together for real. */
  action: { title: string; steps: string[] };
  talk: string[];
  /** For whoever runs it: words for a wrong turn, how to keep it light and when to stop. Shown before the practice. */
  facilitator: string;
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

/** Open when Ben has approved a session (lib/academy/open.ts), or as a draft on a development or test server. */
export const advancedLibraryEnabled = (env: Env = process.env) => academyOpens("/library/advanced") || draftsShown(env);

function draftsShown(env: Env): boolean {
  return env.ADVANCED_LIBRARY_PREVIEW === "1" &&
    (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW);
}

export const ADVANCED_TRACKS: readonly AdvancedTrack[] = [TEENS, AI_AT_WORK, GRANDPARENT];

/** The tracks a page may show: none unless the flag is on. */
export function advancedTracks(env: Env = process.env): readonly AdvancedTrack[] {
  if (draftsShown(env)) return ADVANCED_TRACKS;
  return ADVANCED_TRACKS.flatMap((track) => {
    const sessions = track.sessions.filter(({ id }) => academyOpens(`/library/advanced/${track.id}/${id}`));
    return sessions.length ? [{ ...track, sessions }] : [];
  });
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
  intro: "Three longer tracks for after the basics: a teenager with an adult they trust, grown-ups using AI at work, and grandparents helping with a first phone.",
  draft: "Draft for testing. The wording here may change.",
  answers: "Every case is made up. Your answers aren’t saved or sent.",
  end: "Your family action is below this practice round.",
  talk: "Anyone can skip a question. Nobody has to say who they would tell.",
} as const;

export const advancedCopyClaims: Record<keyof typeof advancedCopy, string> = {
  intro: "CLM-1600",
  draft: "CLM-1601",
  answers: "CLM-1602",
  end: "CLM-1603",
  talk: "CLM-1604",
};

/** The course player's steps for one session: choose, name the rule, choose again, say it, recall it. */
export function sessionSteps(s: AdvancedSession): Step[] {
  const choice = ({ title, lead, options }: AdvancedChoice): Step => ({ kind: "choice", title, lead, options });
  return [
    choice(s.scene),
    { kind: "read", title: "What you just did", body: [...s.rule, s.summary] },
    ...s.cases.map(choice),
    { kind: "say", title: "Say it in your own words", prompt: s.say.prompt, example: s.say.example },
    { kind: "end", title: s.action.title, body: [s.recall, s.back, advancedCopy.end], links: [{ label: s.action.title, href: "#action" }] },
  ];
}

export function sessionRoute(track: AdvancedTrack, s: AdvancedSession): Route {
  return { id: track.route, name: track.name, ages: track.who, how: track.how, steps: sessionSteps(s) };
}
