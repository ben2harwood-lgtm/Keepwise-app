import { approved } from "../../lib/household/copy";
import type { Notice } from "../../lib/sync/merge";

/** What a merge notice means, in plain words: shown after a sync, so an overlapping edit is never lost silently. */
export function noticeText(notice: Notice): string {
  if (notice === "mode-conflict") return approved("times")
    ? "Another adult changed which times apply. Check tonight’s time together."
    : "Check the plan";
  return notice === "person-kept-theirs"
    ? "This browser and another one changed the same person at the same time. The other version was kept. Check that person on the plan."
    : "Your changes and another browser’s couldn’t be combined, so the shared plan was kept and your recent changes on this browser were replaced. Check the plan and make them again.";
}
