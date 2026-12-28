/**
 * Suggested next lesson (wave 3, item 9): one ranked academy activity for the Today dashboard, with a one-line reason.
 *
 * Worked out each time from what is already stored, never stored itself: the household map's age bands, devices and
 * apps (fixed choices only), the plan actions still open and the programme each one links to, and which academy
 * activities this browser has marked done (lib/academy/progress.ts). Nothing about a person is read beyond those
 * fixed choices, and the reason never names anyone.
 */
import type { AppKey, DeviceId } from "../household/catalogue";
import { CONSOLES, PHONES } from "../household/catalogue";
import type { PlannedAction } from "../household/plan";
import type { HouseholdMap, Person } from "../household/state";
import type { ProgrammeId } from "../programmes/catalogue";
import type { AcademyProgress } from "./progress";
import type { TrackSummary } from "./tracks";

/** Why this one, as a fixed choice: the dashboard turns it into one approved sentence. */
export type LessonReason = "programme" | "device" | "started" | "band" | "adults";

export interface LessonPick {
  track: TrackSummary;
  activity: TrackSummary["activities"][number];
  href: string;
  reason: LessonReason;
}

const TABLETS: readonly DeviceId[] = ["ipad", "android-tablet"];
const GAMES: readonly AppKey[] = ["roblox", "minecraft", "fortnite", "steam"];
const SOCIAL: readonly AppKey[] = ["instagram", "tiktok", "snapchat"];

interface Signals {
  devices?: readonly DeviceId[];
  apps?: readonly AppKey[];
  programmes?: readonly ProgrammeId[];
  /** Adults' track: needs someone of this role on the map to be relevant at all. */
  needs?: Person["role"];
}

/** What on the map makes each activity timely. Activities not listed still fit their age band. */
const SIGNALS: Record<string, Signals> = {
  "ask-before-you-tap": { devices: [...TABLETS, ...CONSOLES], apps: GAMES, programmes: ["new-console"] },
  "what-a-picture-shows": { devices: [...PHONES, ...TABLETS], apps: SOCIAL },
  "passwords-stay-private": { devices: TABLETS, programmes: ["new-device"] },
  "when-the-video-wont-stop": { devices: TABLETS, apps: ["youtube", "tiktok"] },
  "first-group-chat": { devices: PHONES, apps: ["whatsapp", "snapchat"], programmes: ["secondary-school"] },
  "free-skins": { devices: CONSOLES, apps: GAMES, programmes: ["new-console"] },
  "who-sees-where": { devices: PHONES, programmes: ["new-device", "secondary-school"] },
  "streaks-and-pings": { apps: SOCIAL },
  "ad-or-opinion": { apps: ["youtube", "tiktok", "instagram", "twitch"] },
  "lost-phone-plan": { devices: PHONES, programmes: ["new-device"] },
  "screenshot-problem": { apps: ["snapchat", "whatsapp", "instagram"] },
  "why-this-feed": { apps: ["youtube", "tiktok", "instagram", "reddit"] },
  "easy-money": { apps: SOCIAL },
  "search-yourself": { apps: ["instagram", "tiktok", "facebook"] },
  "two-step": { devices: PHONES, programmes: ["new-device"] },
  "buying-and-selling": { apps: ["facebook", "instagram"] },
  "payment-apps": { apps: ["banking"] },
  "moving-out-accounts": { programmes: ["new-device"] },
  "talk-without-a-row": { needs: "child" },
  "settings-arent-everything": { needs: "child", programmes: ["new-device", "new-console"] },
  "posting-about-children": { needs: "child" },
  "help-without-taking-over": { needs: "older", programmes: ["relative-online"] },
};

const STILL_TO_DO = new Set<PlannedAction["status"]>(["open", "recheck", "updated"]);

/**
 * The one activity to suggest, or null when nothing fits or everything that fits is done.
 * `tracks` comes from the server (lib/academy/course-titles.ts), so the lessons themselves never sit in a client script.
 * `served` says whether an academy page is switched on in this release; the dashboard passes servedPath.
 */
export function nextLesson(map: HouseholdMap, actions: readonly PlannedAction[], progress: AcademyProgress,
  tracks: readonly TrackSummary[], served: (href: string) => boolean = () => true): LessonPick | null {
  const children = map.people.filter((p) => p.role === "child");
  const roles = new Set(map.people.map((p) => p.role));
  const open = actions.filter((a) => STILL_TO_DO.has(a.status) && a.programme);
  let best: (LessonPick & { score: number }) | null = null;

  for (const track of tracks) {
    // A child's track needs a child in that band; the adults' track is always there for whoever holds the map.
    const people = track.band ? children.filter((p) => p.ageBand === track.band) : map.people;
    if (track.band && people.length === 0) continue;
    const ids = new Set(people.map((p) => p.id));
    const programmes = new Set(open.filter((a) => a.people.some((id) => ids.has(id))).map((a) => a.programme!));
    const started = track.activities.some((a) => progress.done[`${track.id}/${a.id}`]);

    track.activities.forEach((activity, index) => {
      if (progress.done[`${track.id}/${activity.id}`]) return;
      const signals = SIGNALS[activity.id] ?? {};
      if (signals.needs && !roles.has(signals.needs)) return;
      const href = `/library/academy/${track.id}/${activity.id}`;
      if (!served(href)) return;
      const byProgramme = signals.programmes?.some((p) => programmes.has(p)) ?? false;
      const byDevice = people.some((p) => p.devices.some((d) => signals.devices?.includes(d)) || p.apps.some((a) => signals.apps?.includes(a)));
      const reason: LessonReason = byProgramme ? "programme" : byDevice ? "device" : started ? "started" : track.band ? "band" : "adults";
      const score = (track.band ? 40 : 20) + (byProgramme ? 30 : 0) + (byDevice ? 20 : 0) + (started ? 5 : 0) - index * 2;
      if (!best || score > best.score) best = { track, activity, href, reason, score };
    });
  }
  if (!best) return null;
  const { score: _score, ...pick } = best as LessonPick & { score: number };
  return pick;
}
