import log from "../../content/corrections/log.json";

/**
 * KW166 public correction log (Team 10 Trust and sources). Read from content/corrections/log.json, newest first.
 * Only published advice is logged; pre-publication edits are drafts.
 */
export type CorrectionAction = "corrected" | "withdrawn";

export interface Correction {
  id: string;
  page: string;
  title: string;
  action: CorrectionAction;
  what: string;
  why: string;
  reportedOn: string;
  confirmedOn: string;
  fixedOn: string;
}

/** Promise shown on /trust: hours from confirming a wrong set-up step to fixing or withdrawing it. */
export const CORRECTION_PROMISE_HOURS = 48;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Problems with the log's shape; the tests fail on any. */
export function checkCorrections(entries: unknown[]): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const raw of entries) {
    const e = raw as Partial<Correction>;
    const at = e?.id ?? "(no id)";
    if (!/^COR-\d{3}$/.test(e?.id ?? "")) problems.push(`${at}: id must look like COR-001`);
    if (e.id && ids.has(e.id)) problems.push(`${at}: duplicate id`);
    if (e.id) ids.add(e.id);
    if (typeof e.page !== "string" || !e.page.startsWith("/")) problems.push(`${at}: page must be a path`);
    for (const f of ["title", "what", "why"] as const) {
      if (typeof e[f] !== "string" || e[f]!.trim().length < 3) problems.push(`${at}: ${f} is required`);
    }
    if (e.action !== "corrected" && e.action !== "withdrawn") problems.push(`${at}: action must be corrected or withdrawn`);
    for (const f of ["reportedOn", "confirmedOn", "fixedOn"] as const) {
      if (!DAY.test(e[f] ?? "")) problems.push(`${at}: ${f} must be YYYY-MM-DD`);
    }
    if (DAY.test(e.reportedOn ?? "") && DAY.test(e.confirmedOn ?? "") && e.confirmedOn! < e.reportedOn!) {
      problems.push(`${at}: confirmed before it was reported`);
    }
    if (DAY.test(e.confirmedOn ?? "") && DAY.test(e.fixedOn ?? "") && e.fixedOn! < e.confirmedOn!) {
      problems.push(`${at}: fixed before it was confirmed`);
    }
  }
  return problems;
}

export function getCorrections(): Correction[] {
  return [...(log.entries as Correction[])].sort((a, b) => b.fixedOn.localeCompare(a.fixedOn) || b.id.localeCompare(a.id));
}
