import { AGE_BAND_LABELS, APPS, type AppKey, type DeviceId, type SharedId } from "../../lib/household/catalogue";
import { personLabel, type Person, type StoredMap } from "../../lib/household/state";
import { areaOrder, checks, findCheck, generalAppSteps, type Check, type CheckStep } from "./guidance";

/** A step's mark. Kept in page memory only: nothing about the checklist is stored or sent. */
export const stepMarks = [
  { id: "done", label: "Done" },
  { id: "later", label: "Not now" },
] as const;
export type StepMark = (typeof stepMarks)[number]["id"];
export type Marks = Readonly<Record<string, StepMark>>;

export type ChecklistItem = {
  /** "<owner>/<check>", where owner is a person id on the map, "family" without a map, or "home" for shared devices. */
  key: string;
  check: Pick<Check, "id" | "area" | "title" | "guide">;
  steps: readonly CheckStep[];
};
export type ChecklistSection = {
  id: string;
  kind: "child" | "adult" | "home";
  heading: string;
  items: ChecklistItem[];
};

const APP_CHECKS: Partial<Record<AppKey, readonly string[]>> = {
  tiktok: ["tiktok"], instagram: ["instagram"], snapchat: ["snapchat", "snap-map"], youtube: ["youtube"],
  discord: ["discord"], reddit: ["reddit"], twitch: ["twitch"], roblox: ["roblox"], minecraft: ["minecraft"],
  fortnite: ["fortnite"], steam: ["steam"], whatsapp: ["whatsapp"],
};
const DEVICE_CHECKS: Partial<Record<DeviceId, string>> = {
  iphone: "iphone-location", "android-phone": "android-location",
  playstation: "playstation", xbox: "xbox", switch: "switch", "pc-games": "launchers",
};
const SHARED_CHECKS: Record<SharedId, string> = {
  "smart-speaker": "smart-speaker", "smart-tv": "smart-tv", router: "router", "family-computer": "family-computer",
};

/** The short choice offered when no household map is saved in this browser. */
export const commonChoices = [
  { id: "tiktok", label: "TikTok" }, { id: "instagram", label: "Instagram" }, { id: "snapchat", label: "Snapchat" },
  { id: "youtube", label: "YouTube" }, { id: "roblox", label: "Roblox" }, { id: "minecraft", label: "Minecraft" },
  { id: "fortnite", label: "Fortnite" }, { id: "whatsapp", label: "WhatsApp" },
  { id: "iphone", label: "iPhone" }, { id: "android-phone", label: "Android phone" },
  { id: "smart-speaker", label: "Smart speaker" }, { id: "smart-tv", label: "Smart TV" },
] as const;
export type CommonChoice = (typeof commonChoices)[number]["id"];
const isCommon = (id: string): id is CommonChoice => commonChoices.some((choice) => choice.id === id);

const rank = (check: Pick<Check, "area" | "id">) =>
  areaOrder.indexOf(check.area) * 100 + checks.findIndex(({ id }) => id === check.id);

/** Most important first: social and gaming apps, then messaging, then location sharing, then devices. */
export function byImportance<T extends { check: Pick<Check, "area" | "id"> }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => rank(a.check) - rank(b.check));
}

function item(owner: string, id: string, child: boolean): ChecklistItem | null {
  const check = findCheck(id);
  if (!check) return null;
  const steps = check.steps.filter((step) => child || !step.childOnly);
  return { key: `${owner}/${check.id}`, check, steps };
}

/** One person's checks. An adult's apps get the general app check, since the app guides are written for a child's account. */
function personItems(person: Person, owner: string): ChecklistItem[] {
  const child = person.role === "child";
  const items: ChecklistItem[] = [];
  for (const app of person.apps) {
    if (app === "banking") continue;
    const ids = APP_CHECKS[app] ?? [];
    const specific = ids.map((id) => findCheck(id)!).filter((check) => child || !check.forChild);
    if (specific.length) specific.forEach((check) => items.push(item(owner, check.id, child)!));
    else items.push({
      key: `${owner}/app-${app}`,
      check: { id: `app-${app}`, area: app === "whatsapp" ? "messaging" : "social", title: APPS[app].label, guide: APPS[app].guide ? `/library/platforms/${APPS[app].guide}` : "/library/platforms" },
      steps: generalAppSteps,
    });
  }
  for (const device of person.devices) {
    const id = DEVICE_CHECKS[device];
    const check = id && findCheck(id);
    if (check && (child || !check.forChild)) items.push(item(owner, check.id, child)!);
  }
  if (person.role === "you") for (const id of ["own-page", "search-result"]) items.push(item(owner, id, false)!);
  return byImportance(items);
}

/**
 * The checklist for a saved household map: each child first, then the adults, then the home's connected devices.
 * Reads people, apps, devices and shared devices only; never changes the map.
 */
export function checklistFromMap(map: StoredMap): ChecklistSection[] {
  const withMarks = { ...map, marks: {} };
  const children = map.people.filter((p) => p.role === "child");
  const adults = map.people.filter((p) => p.role !== "child").sort((a, b) => (a.role === "you" ? -1 : b.role === "you" ? 1 : 0));
  const section = (person: Person): ChecklistSection => {
    const label = personLabel(withMarks, person);
    return {
      id: person.id,
      kind: person.role === "child" ? "child" : "adult",
      heading: person.role === "child" && person.ageBand ? `${label}, ${AGE_BAND_LABELS[person.ageBand]}` : label,
      items: personItems(person, person.id),
    };
  };
  const home = byImportance([
    ...map.shared.map((id) => item("home", SHARED_CHECKS[id], true)!),
    item("home", "other-device", true)!,
  ]);
  return [...children.map(section), ...adults.map(section), { id: "home", kind: "home", heading: "Connected devices at home", items: home }];
}

/** Without a map: the chosen common apps and devices, in the same order of importance. */
export function checklistFromChoices(chosen: readonly string[]): ChecklistSection[] {
  const picked = commonChoices.filter(({ id }) => chosen.includes(id)).map(({ id }) => id);
  const family: ChecklistItem[] = [];
  const home: ChecklistItem[] = [];
  for (const id of picked) {
    if (id === "smart-speaker" || id === "smart-tv") home.push(item("home", id, true)!);
    else if (id === "iphone" || id === "android-phone") family.push(item("family", DEVICE_CHECKS[id]!, true)!);
    else for (const check of APP_CHECKS[id] ?? []) family.push(item("family", check, true)!);
  }
  if (!picked.length) return [];
  return [
    ...(family.length ? [{ id: "family", kind: "child" as const, heading: "Your family’s apps and phones", items: byImportance(family) }] : []),
    { id: "home", kind: "home", heading: "Connected devices at home", items: byImportance([...home, item("home", "other-device", true)!]) },
  ];
}

export function toggleChoice(chosen: readonly string[], id: string): string[] {
  if (!isCommon(id)) return [...chosen];
  return chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
}

/** Every step in checklist order, keyed "<owner>/<check>/<step>". */
export function allSteps(sections: readonly ChecklistSection[]) {
  return sections.flatMap((section) => section.items.flatMap((entry) => entry.steps.map((step) => ({
    key: `${entry.key}/${step.id}`, step, check: entry.check, section,
  }))));
}

/** Accepts only a step on this checklist and a declared mark. Choosing the same mark again clears it. */
export function markStep(marks: Marks, sections: readonly ChecklistSection[], key: string, mark: string): Marks {
  const status = stepMarks.find(({ id }) => id === mark);
  if (!status || !allSteps(sections).some((entry) => entry.key === key)) return marks;
  if (marks[key] === status.id) {
    const { [key]: _cleared, ...rest } = marks;
    return rest;
  }
  return { ...marks, [key]: status.id };
}

/** What to do next: the first unmarked step, then the steps set aside with "Not now". */
export function nextStep(marks: Marks, sections: readonly ChecklistSection[]) {
  const steps = allSteps(sections);
  return {
    next: steps.find(({ key }) => !marks[key]) ?? null,
    later: steps.filter(({ key }) => marks[key] === "later"),
    done: steps.filter(({ key }) => marks[key] === "done"),
    total: steps.length,
  };
}
