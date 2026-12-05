import { sameVersion, selectContent, type ContentContext, type PublishedCatalogue } from "../../content/_schema/catalogue";
import type { Lesson } from "../../contracts/lesson";
import type { VersionRef } from "../../contracts/primitives";

function claimKeys(lesson: Lesson) {
  return lesson.content.claims.map(({ claimId, sources }) =>
    JSON.stringify([claimId, sources.map(({ id, version }) => `${id}@${version}`).sort()])).sort();
}

function equalKeys(left: string[], right: string[]) {
  return left.length === right.length && left.every((key, i) => key === right[i]);
}

/** Equivalent variants are independently published and paired to the exact source version. */
export function lessonFormats(catalogue: PublishedCatalogue, ref: VersionRef, context: ContentContext, day: string) {
  const selected = selectContent(catalogue, ref, context, day);
  if (!selected || !("transcript" in selected.record)) return undefined;
  const standard = selected.record;
  const alternative = selectContent(catalogue, ref, { ...context, variant: "easy-reading-adult" }, day)?.record;
  const easyRead = alternative && "transcript" in alternative && alternative !== standard &&
    sameVersion(standard.content, alternative.content) &&
    alternative.content.reviews.some(({ role, outcome }) => role === "accessibility" && outcome === "approved") &&
    equalKeys([...standard.content.objectiveIds].sort(), [...alternative.content.objectiveIds].sort()) &&
    equalKeys(claimKeys(standard), claimKeys(alternative)) &&
    alternative.actionId === standard.actionId && alternative.missionId === standard.missionId
    ? alternative : undefined;
  return { standard, easyRead, sources: selected.sources };
}
