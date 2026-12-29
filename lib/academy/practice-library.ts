import type { LearningContent } from "../../contracts/learning-content";
import { parseMission, type Mission } from "../../contracts/mission";
import { parseSimulation, type Simulation } from "../../contracts/simulation";
import { currentAcademy } from "../../content/_schema/catalogue";
import { openCatalogue } from "../../content/_schema/read-catalogue";
import { servedPath } from "../release";
import { MISSION_FILES, SIMULATION_FILES, readDrafts } from "./practice-content";
import { DISPLAY, RELATED, TOPICS, type Display } from "./practice-display";
import { TRACK_IDS, findTrack, type TrackId } from "./tracks";

/** Parked until a named reviewer clears them, whatever their file says. A track number covers everything under it. */
export const PARKED = [
  "SIM-01-C", "SIM-05", "SIM-06-B", "SIM-07-B", "SIM-10", "SIM-14-A",
  "MIS-05", "MIS-07-A", "MIS-10",
  // These two send the reader to practice tools that no page has yet.
  "MIS-14-A", "MIS-15-B",
] as const;

export const isParked = (id: string) => PARKED.some((parked) => id === parked || id.startsWith(`${parked}-`));

/** Only an unheld draft or published record outside the safeguarding tier, off the parked list, is shown. Anything else is a 404. */
function admitted({ id, status, holds, riskTier, replacement }: LearningContent) {
  return (status === "draft" || status === "published") && holds.length === 0 && riskTier !== "safeguarding" && replacement === null && !isParked(id);
}

/** What an adult needs from the notes kept with the content. */
interface Notes { aim: string; ifStuck: string; talk: string[] }

export interface Item<Record> extends Display, Notes {
  id: string;
  slug: string;
  /** Who it is for, in words. */
  who: string;
  adultsOnly: boolean;
  /** The age tracks it is written for. An adult is always there, so "adults" is always one of them. */
  tracks: readonly TrackId[];
  /** The track its card on the shared list opens. */
  home: TrackId;
  record: Record;
}

/** Straight quotes in the content files become curly ones on the page. */
function curly<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/(^|[\s(])'/g, "$1‘").replace(/'/g, "’").replace(/(^|[\s(])"/g, "$1“").replace(/"/g, "”") as T;
  }
  if (Array.isArray(value)) return value.map(curly) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, curly(entry)])) as T;
  }
  return value;
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function notes({ applicability, behaviours }: LearningContent): Notes | null {
  const limits = applicability[0].limits ?? [];
  const after = (label: string) => {
    const found = limits.find((limit) => limit.startsWith(label));
    return found && sentence(found.slice(label.length).trim());
  };
  const ifStuck = after("Adult or facilitator note:");
  const talk = after("Talk questions:")?.split(/(?<=[.?])\s+/);
  // Missions carry no aim line; what they practise comes first in `behaviours`.
  return ifStuck && talk ? { aim: after("Aim:") ?? behaviours[0], ifStuck, talk } : null;
}

function audience({ ageBands, variant }: LearningContent) {
  if (!ageBands.length) return "For adults";
  // The academy starts at 8, and nothing here has been checked for anyone younger.
  const from = Math.max(8, Number(ageBands[0].split("-")[0]));
  const ages = `ages ${from} to ${ageBands[ageBands.length - 1].split("-")[1]}`;
  if (variant === "adult") return `An adult leads, for ${ages}`;
  return variant === "teen" ? `${sentence(ages)}, adult alongside` : `${sentence(ages)}, with an adult`;
}

function admit<Record extends { content: LearningContent }>(records: readonly unknown[], parse: (value: unknown) => Record | null) {
  return records.flatMap((value): Item<Record>[] => {
    const record = parse(curly(value));
    if (!record || !admitted(record.content)) return [];
    const { content } = record;
    const display = DISPLAY[content.id];
    const adult = notes(content);
    if (!display || !adult) return [];
    return [{ ...display, ...adult, id: content.id, slug: content.id.toLowerCase(), who: audience(content), adultsOnly: !content.ageBands.length, ...placement(content), record }];
  });
}

/** Each story is shown only under the ages it was written and checked for: /library/academy/<track>/practice/<story>. */
function placement({ ageBands, variant }: LearningContent) {
  const tracks = TRACK_IDS.filter((id) => id === "adults" || ageBands.includes(findTrack(id)!.band!));
  return { tracks, home: variant === "adult" ? "adults" as const : tracks[0] };
}

export const itemPath = (kind: "practice" | "missions", track: TrackId, slug: string) => `/library/academy/${track}/${kind}/${slug}`;

export const admitSimulations = (records: readonly unknown[]) => admit<Simulation>(records, parseSimulation);
export const admitMissions = (records: readonly unknown[]) => admit<Mission>(records, parseMission);

/** Every item on the list that is still a draft on disk. Empty in a hosted build. */
export const SIMULATIONS = admitSimulations(readDrafts("sims", SIMULATION_FILES));
export const MISSIONS = admitMissions(readDrafts("missions", MISSION_FILES));

export interface PracticeLibrary { simulations: readonly Item<Simulation>[]; missions: readonly Item<Mission>[] }

/** What a member can open now: published records, and drafts where the server has them. A closed address is left out. */
export async function openPractice(day = new Date().toISOString().slice(0, 10)): Promise<PracticeLibrary> {
  const published = (await openCatalogue()).academy.filter(({ content }) => currentAcademy(content, day));
  const together = <T extends Item<unknown>>(kind: "practice" | "missions", ready: T[], drafts: readonly T[]) =>
    [...ready, ...drafts.filter(({ id }) => !ready.some((item) => item.id === id))]
      .flatMap((item) => {
        const tracks = item.tracks.filter((track) => servedPath(itemPath(kind, track, item.slug)));
        return tracks.length ? [{ ...item, tracks, home: tracks.includes(item.home) ? item.home : tracks[0] }] : [];
      })
      .sort((a, b) => a.id.localeCompare(b.id));
  return {
    simulations: together("practice", admitSimulations(published.filter(({ content }) => content.id.startsWith("SIM-"))), SIMULATIONS),
    missions: together("missions", admitMissions(published.filter(({ content }) => content.id.startsWith("MIS-"))), MISSIONS),
  };
}

/** Undefined unless the item is written for the track in the address. */
export const findItem = <T extends Item<unknown>>(items: readonly T[], track: string, slug: string) =>
  items.find((item) => item.slug === slug && (item.tracks as readonly string[]).includes(track));

/** The index: topics in order, leaving out the empty ones. */
export function byTopic<T extends Display>(items: readonly T[]) {
  return TOPICS.map((topic) => ({ ...topic, items: items.filter((item) => item.topic === topic.id) }))
    .filter(({ items: found }) => found.length > 0);
}

/**
 * The browser gets the opened story and nothing about who wrote it or how it is being reviewed. A copy without its
 * reviews can't call itself published, so it's always marked as a draft: the player refuses anything else.
 */
export function forBrowser({ content, ...story }: Simulation): Simulation {
  return { ...story, content: {
    ...content, status: "draft", author: "KeepWise", claims: [], assessments: [], reviews: [], requiredReviewRoles: [], helpRoutes: [],
    reviewBy: null, reviewTrigger: "Not shown", applicability: content.applicability.slice(0, 1).map((entry) => ({ ...entry, limits: [] })),
  } };
}

export interface RelatedLink { href: string; title: string; kind: "Practice" | "Mission" }

/** Practice and missions that follow on from an activity, where the ages fit too. */
export function relatedTo({ simulations, missions }: PracticeLibrary, trackId: TrackId, activityId: string): RelatedLink[] {
  return (RELATED[`${trackId}/${activityId}`] ?? []).flatMap((id): RelatedLink[] => {
    const slug = id.toLowerCase();
    const sim = findItem(simulations, trackId, slug);
    if (sim) return [{ href: itemPath("practice", trackId, slug), title: sim.title, kind: "Practice" }];
    const mission = findItem(missions, trackId, slug);
    return mission ? [{ href: itemPath("missions", trackId, slug), title: mission.title, kind: "Mission" }] : [];
  });
}
