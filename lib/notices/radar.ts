/**
 * Where the weekly radar email gets its issue. Team 6 builds the public scam radar (weekly list from
 * official alerts); once it lands, its issues are listed here, newest first, by ISO week. Until then
 * the list is empty and no radar email is sent, even to members who asked for it.
 */
import type { RadarIssue } from "./templates";

export const RADAR_ISSUES: readonly RadarIssue[] = [];

const WEEK = /^\d{4}-W(0[1-9]|[1-4]\d|5[0-3])$/;
const HTTPS = /^https:\/\/[a-z0-9.-]+\.(gov\.uk|org\.uk|police\.uk|co\.uk|uk|org|com)(\/[^\s]*)?$/i;

/** True when an issue is complete enough to email: 1 to 8 items, each with a what-to-do and an official https source. */
export function validIssue(issue: RadarIssue): boolean {
  return WEEK.test(issue.week) && issue.title.trim().length > 0 && issue.title.length <= 90 &&
    issue.items.length >= 1 && issue.items.length <= 8 &&
    issue.items.every((i) => i.headline.trim() && i.whatToDo.trim() && HTTPS.test(i.source) &&
      i.headline.length <= 200 && i.whatToDo.length <= 400);
}

export function radarIssueFor(weekKey: string, issues: readonly RadarIssue[] = RADAR_ISSUES): RadarIssue | null {
  const issue = issues.find((i) => i.week === weekKey);
  return issue && validIssue(issue) ? issue : null;
}
