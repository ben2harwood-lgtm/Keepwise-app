import { httpsUrl, validDay } from "../../contracts/primitives";
import { ACCOUNTS, AGE_BANDS, AI_TOOLS, APPS, DEVICES, SHARED } from "../household/catalogue";
import { addDays } from "../household/state";
import type { ChangeEntry } from "./types";

const USES: Record<string, object> = { app: APPS, ai: AI_TOOLS, device: DEVICES, shared: SHARED, account: ACCOUNTS };
const has = (record: object, key: string) => Object.prototype.hasOwnProperty.call(record, key);

/** Longest an entry may show after its sources were last checked. A planned change can move at any time. */
export const REVIEW_DAYS = { planned: 45, announced: 90, changed: 90 } as const;

/** Problems with one entry. Any problem keeps it off every page (lib/changes/published.ts) and fails the tests. */
export function entryProblems(raw: unknown): string[] {
  const e = (raw ?? {}) as Partial<ChangeEntry>;
  const problems: string[] = [];
  if (!/^CHG-\d{3}$/.test(e.id ?? "")) problems.push("id must look like CHG-001");
  if (!["law", "app", "device", "ai"].includes(e.kind ?? "")) problems.push("kind must be law, app, device or ai");
  if (!["planned", "announced", "changed"].includes(e.state ?? "")) problems.push("state must be planned, announced or changed");
  for (const field of ["title", "changed", "means", "todo", "checkedBy"] as const) {
    if (typeof e[field] !== "string" || e[field]!.trim().length < 3) problems.push(`${field} is required`);
  }
  if (typeof e.reviewedBy !== "string") problems.push("reviewedBy is required, blank until a second reader has checked the sources");
  for (const field of ["date", "publishedOn", "reviewBy"] as const) if (!validDay(e[field])) problems.push(`${field} must be a real YYYY-MM-DD day`);
  if (e.withdrawnOn !== undefined && !validDay(e.withdrawnOn)) problems.push("withdrawnOn must be a real YYYY-MM-DD day");
  if ("hold" in e && !(typeof e.hold === "string" && e.hold.trim())) problems.push("hold needs its reason, or take it out");
  const sources = Array.isArray(e.sources) ? e.sources : [];
  if (!sources.length) problems.push("at least one official source is required");
  if (sources.some((s) => !s?.title?.trim() || !httpsUrl(s.url) || !validDay(s.checkedOn))) problems.push("each source needs a title, an https address and the day it was checked");

  // An outside link has to be one of the official pages that were read.
  if (e.link && (!e.link.label?.trim() || !(/^(\/[a-z0-9-]+)+(#[a-z0-9-]+)?$/.test(e.link.href ?? "") || sources.some((s) => s?.url === e.link!.href)))) {
    problems.push("link needs a label, and a KeepWise path or one of its own sources");
  }

  const { who, ages, uses } = e.affects ?? {};
  if (who !== "anyone" && who !== "children") problems.push("affects.who must be anyone or children");
  if (ages && (who !== "children" || !ages.length || ages.some((a) => !AGE_BANDS.includes(a)))) problems.push("affects.ages must be age bands, with who: children");
  if (uses && (!uses.length || uses.some((use) => {
    const [kind, id, ...rest] = String(use).split(":");
    return rest.length > 0 || !has(USES, kind) || !has(USES[kind], id);
  }))) problems.push("affects.uses must name things on the household map, such as app:roblox");
  if (problems.length) return problems;

  const entry = e as ChangeEntry;
  const checked = entry.sources.map((s) => s.checkedOn).sort();
  if (entry.reviewBy < checked[checked.length - 1]) problems.push("reviewBy is before the last source check");
  if (entry.reviewBy > addDays(checked[0], REVIEW_DAYS[entry.state])) problems.push(`reviewBy must be within ${REVIEW_DAYS[entry.state]} days of the oldest source check`);
  // A plan stops being a plan on its day. Someone has to say what happened.
  if (entry.state === "planned" && entry.reviewBy >= entry.date) problems.push("a planned change must be reviewed before its date");
  if (entry.state !== "planned" && entry.date > entry.publishedOn) problems.push("a change that hasn’t happened yet is planned");
  return problems;
}
