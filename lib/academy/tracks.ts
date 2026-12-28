/**
 * Academy age tracks (Team 11). One track per Children's Code age band, plus adults. Each track has short
 * activities: a practice round played in Team 8's course player, a mission to do for real at home, and questions
 * to talk about together. Every case is made up. Nothing a family chooses in a practice round is stored or sent;
 * the only thing kept is "activity finished on <day>" (lib/academy/progress.ts), and only when the family says so.
 *
 * Rules (Team 8 copy rules): calm and specific; no "safe", "protected" or "guarantee"; never claim to detect fakes;
 * no statistics without a claims register entry; no topics held for the safeguarding review (G2): no AI companions,
 * and of online harms only cyberbullying, online challenges, livestreaming and doxxing. No course scenarios.
 */
import { L3_13_14, L3_15_16, L3_17_18, L3_ADULTS } from "./tracks-privacy-ai";
import { L2_ADULTS } from "./tracks-accounts-backup";
import { L1_13_14, L1_15_16, L1_17_18, L1_ADULTS } from "./tracks-scams-money";
import { AGES_8_10 } from "./tracks-8-10";
import { AGES_11_12 } from "./tracks-11-12";
import { AGES_13_14, AGES_15_16 } from "./tracks-13-16";
import { ADULTS, AGES_17_18 } from "./tracks-17-adults";
import type { Route, Step } from "../../components/course/types";

export type Pillar = "spot" | "setup" | "grow";
export const PILLARS: Record<Pillar, string> = {
  spot: "Spot the fakes",
  setup: "Set up right",
  grow: "Grow up online-wise",
};

export interface Activity {
  id: string;
  title: string;
  pillar: Pillar;
  minutes: number;
  summary: string;
  practice: Step[];
  mission: { title: string; steps: string[]; link?: { href: string; label: string } };
  talk: string[];
}

/** What the adult reads before the practice starts: a wrong answer, taking the pressure off, and when to stop. */
export interface AdultNote { wrong: string; easy: string; stop: string }

export const TRACK_IDS = ["8-10", "11-12", "13-14", "15-16", "17-18", "adults"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export interface Track {
  id: TrackId;
  name: string;
  ages: string;
  /** The household map's age band this track fits. */
  band?: "5-10" | "11-12" | "13-14" | "15-16" | "17-18";
  how: string;
  /** The player's route id: decides nothing but the label shown. */
  route: Route["id"];
  /** Which route of the family course fits this age (agreed with Team 8). */
  course: string;
  adult: AdultNote;
  activities: Activity[];
}

export const TRACKS: readonly Track[] = [
  { id: "8-10", name: "Ages 8 to 10", ages: "Ages 8 to 10, with an adult", band: "5-10", route: "together", course: "Together",
    how: "Sit side by side. The adult reads aloud. About 10 minutes each.",
    adult: { wrong: "“Good thinking. What else could we look at?” Then let them try again.", easy: "Take turns. Your child can point, whisper or say “pass”. You can get one wrong on purpose.", stop: "Stop if they are tired, cross or worried. If they’re worried, listen now. The lesson can wait." },
    activities: AGES_8_10 },
  { id: "11-12", name: "Ages 11 to 12", ages: "Ages 11 to 12, with an adult", band: "11-12", route: "together", course: "Age 11: Together. Age 12: Alongside",
    how: "Side by side, or the child leads with an adult nearby. About 10 minutes each.",
    adult: { wrong: "“That one is tricky. What would you look at next?” Then let them try again.", easy: "Let them read or tap, and say your own answer after theirs. “Pass” is a fine answer.", stop: "Stop if it turns into a test or a telling-off. If they seem worried, stop and listen now. The lesson can wait." },
    activities: AGES_11_12 },
  { id: "13-14", name: "Ages 13 to 14", ages: "Ages 13 to 14, adult alongside", band: "13-14", route: "alongside", course: "Alongside",
    how: "The teen leads, the adult joins for the talk. About 10 minutes each.",
    adult: { wrong: "“That one is tempting. What would you check next?” Then move on.", easy: "They lead. Say what you would find hard too. They don’t have to tell you about real chats.", stop: "Stop if it turns into a lecture or a row. If something real comes up, stop and listen now. The lesson can wait." },
    activities: [...AGES_13_14, ...L1_13_14, ...L3_13_14] },
  { id: "15-16", name: "Ages 15 to 16", ages: "Ages 15 to 16, adult alongside", band: "15-16", route: "hard-cases", course: "Hard cases",
    how: "The teen leads. Talk it through together after. About 10 minutes each.",
    adult: { wrong: "“That one is tricky. What would you check next?” Then move on.", easy: "They lead, and they choose what to share. Ask one question, then listen.", stop: "Stop if it turns into a lecture or a row. If something real comes up, stop and listen now. The lesson can wait." },
    activities: [...AGES_15_16, ...L1_15_16, ...L3_15_16] },
  { id: "17-18", name: "Ages 17 to 18", ages: "Ages 17 to 18", band: "17-18", route: "hard-cases", course: "Hard cases",
    how: "Getting ready for independence. At 17, with an adult you trust nearby. At 18, on your own is fine too. About 10 minutes each.",
    adult: { wrong: "“What made that one look right?” Then talk about what is hard about it.", easy: "At 17, have an adult they trust nearby. At 18, practising alone is fine too. They don’t have to share their answers.", stop: "Stop if it gets tense. If something real comes up, stop and listen now. The lesson can wait." },
    activities: [...AGES_17_18, ...L1_17_18, ...L3_17_18] },
  { id: "adults", name: "For adults", ages: "Parents, carers and helpers", route: "alongside", course: "Ages 8 to 11: Together. Ages 12 to 14: Alongside. Ages 15 to 18: Hard cases",
    how: "On your own, or with another adult. 5 to 10 minutes each.",
    adult: { wrong: "“That one catches careful people. What would you check next?”", easy: "You can do all of this alone, aloud or in your head. You can skip any question.", stop: "Stop if it feels too close to something that happened to you. “Need help now?” on this page has places to start." },
    activities: [...ADULTS, ...L1_ADULTS, ...L2_ADULTS, ...L3_ADULTS] },
];

export const findTrack = (id: string) => TRACKS.find((t) => t.id === id) ?? null;
export const findActivity = (track: string, activity: string) => {
  const t = findTrack(track);
  const a = t?.activities.find((x) => x.id === activity);
  return t && a ? { track: t, activity: a } : null;
};

/** The single route the course player shows for an activity. */
export function activityRoute(track: Track, activity: Activity): Route {
  return { id: track.route, name: track.name, ages: track.ages, how: track.how, steps: activity.practice };
}

/** The names a browser component needs to show progress, without the lesson text. */
export interface TrackSummary { id: TrackId; name: string; band: Track["band"]; activities: { id: string; title: string; mission: string; minutes: number }[] }
export const trackSummary = (t: Track): TrackSummary => ({
  id: t.id, name: t.name, band: t.band, activities: t.activities.map((a) => ({ id: a.id, title: a.title, mission: a.mission.title, minutes: a.minutes })),
});
