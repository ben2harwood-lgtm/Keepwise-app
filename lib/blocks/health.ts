import type { Block } from "./schema";
import { isSelectable, reviewersOk } from "./schema";
import { contentHash } from "./publish";
import type { PublishLogRow } from "./publish-log";

/** Reject Date's normalization of impossible days, including non-leap Feb 29. */
function isIsoCalendarDate(value: string | null): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Pure projection of current editorial evidence. Whole-file verification is
 * supplied by the existing filesystem verifier; this function never reads or writes. */
export function blockHealth(
  block: Block,
  latest: PublishLogRow | undefined,
  asOf: Date,
  integrityProblems: readonly string[] = [],
): { selectable: boolean; issues: string[] } {
  const issues: string[] = [];
  const publicationDateValid = isIsoCalendarDate(block.publishedAt);
  const reviewDateValid = isIsoCalendarDate(block.reviewBy);
  if (!block.sourceFile && !block.sources.length) issues.push("Source evidence missing");
  if (!block.publishedBy?.trim()) issues.push("Publisher missing");
  if (!block.checkedBy?.trim()) issues.push("Reviewer missing");
  else if (!reviewersOk(block, block.body)) issues.push("Reviewer requirements not met");
  if (!block.publishedAt) issues.push("Publication date missing");
  else if (!publicationDateValid) issues.push("Publication date invalid");
  if (!block.reviewBy) issues.push("Review deadline missing");
  else if (!reviewDateValid) issues.push("Review deadline invalid");
  else {
    const deadline = new Date(`${block.reviewBy}T23:59:59Z`).getTime();
    if (deadline < asOf.getTime()) issues.push("Review overdue");
  }
  let logMatches = false;
  if (block.status === "published") {
    logMatches = !!latest && latest.blockId === block.id && latest.event === "publish" &&
      latest.version === block.version && latest.contentHash === contentHash(block.body) &&
      latest.author === block.publishedBy && latest.checker === block.checkedBy &&
      latest.reviewBy === block.reviewBy && JSON.stringify(latest.sources) === JSON.stringify(block.sources);
    if (!latest) issues.push("Publish log missing");
    else if (!logMatches) issues.push("Publish log mismatch");
    issues.push(...integrityProblems);
  }
  return {
    selectable: publicationDateValid && reviewDateValid && isSelectable(block, asOf) &&
      logMatches && integrityProblems.length === 0,
    issues,
  };
}
