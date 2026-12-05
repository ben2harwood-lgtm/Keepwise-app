import { currentSource, sameVariant, sameVersion, selectContent,
  type ContentContext, type PublishedCatalogue } from "../../content/_schema/catalogue";
import { httpsUrl, validDay, type VersionRef } from "../../contracts/primitives";
import type { FirstPhoneChoices } from "../../lib/first-phone/choices";
import { matchConsultations, type Consultation } from "../../lib/member/matching";

export interface ChangeNotice {
  id: string;
  kind: "update" | "correction" | "withdrawal";
  date: string;
  source: VersionRef;
  affected: VersionRef;
  context: ContentContext;
  consultationIds: readonly string[];
  consequence: string;
  replacement?: VersionRef;
}

export interface DatedNotice extends ChangeNotice {
  sourceUrl: string;
  consultedOn: string;
  reviewBy: string;
}

/** Editorial notice metadata binds to an exact, current publication record. */
export function currentNotices(
  catalogue: PublishedCatalogue, notices: readonly ChangeNotice[], day: string,
): DatedNotice[] {
  if (!validDay(day)) return [];
  return notices.flatMap((notice) => {
    const source = catalogue.sources.find((record) => sameVersion(record, notice.source));
    if (!source || !httpsUrl(source.url) || !currentSource(source, day) || source.review?.outcome !== "approved" ||
      !validDay(notice.date) || notice.date > day || notice.date > source.consulted ||
      !source.claims.includes(notice.id) || !notice.consultationIds.length ||
      (notice.kind === "update" && !selectContent(catalogue, notice.affected, notice.context, day))) return [];
    if (!source.applicability.some((rule) =>
      (rule.platform === "any" || rule.platform === notice.context.platform) &&
      (!rule.region || rule.region === notice.context.region) &&
      (!rule.versions.length || (notice.context.version && rule.versions.includes(notice.context.version))) &&
      rule.locales.some((locale) => locale.toLowerCase() === notice.context.locale.toLowerCase()))) return [];
    return [{ ...notice, sourceUrl: source.url, consultedOn: source.consulted, reviewBy: source.reviewBy }];
  });
}

export function householdBriefing<T extends DatedNotice>(
  notices: readonly T[], consultations: Consultation[], choices: FirstPhoneChoices | null, optedIn: boolean,
): T[] {
  if (!optedIn || !choices) return [];
  const matched = new Set(matchConsultations(consultations, choices).map(({ id }) => id));
  const seenIds = new Set<string>();
  const seenChanges = new Set<string>();
  return [...notices].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)).filter((notice) => {
    // First-phone answers do not identify software versions or non-UK setups.
    if (notice.context.version || (notice.context.region && notice.context.region !== "GB") ||
      notice.context.locale.toLowerCase() !== "en-gb" || notice.context.variant !== "adult") return false;
    const change = JSON.stringify([notice.kind, notice.affected.id, notice.affected.version, notice.date]);
    if (seenIds.has(notice.id) || seenChanges.has(change) || !notice.consultationIds.some((id) => matched.has(id))) return false;
    seenIds.add(notice.id);
    seenChanges.add(change);
    return true;
  });
}

export function actionCoverage(
  catalogue: PublishedCatalogue, ref: VersionRef, context: ContentContext, day: string,
  notices: readonly ChangeNotice[],
) {
  const findCurrent = (target: VersionRef) => selectContent(catalogue, target, context, day)?.record;
  const matches = notices.filter((notice) => notice.kind !== "update" && sameVersion(notice.affected, ref) &&
    sameVariant(notice.context, context) && notice.context.platform === context.platform &&
    notice.context.version === context.version && notice.context.region === context.region);
  if (!validDay(day)) return { state: "unknown" } as const;
  const applicable = matches.filter((notice) => !validDay(notice.date) || notice.date <= day);
  if (applicable.length) {
    const [notice] = currentNotices(catalogue, applicable, day).sort((a, b) => b.date.localeCompare(a.date));
    const state = applicable.some(({ kind }) => kind === "withdrawal") ? "withdrawn" : "correction";
    const next = notice?.replacement;
    // Conflicting, chained or unsubstantiated replacements leave the old version closed.
    const replacement = applicable.length === 1 && next && next.version > ref.version && next.id === ref.id &&
      !notices.some((entry) => entry.kind !== "update" && sameVersion(entry.affected, next) &&
        (!validDay(entry.date) || entry.date <= day)) ? findCurrent(next) : undefined;
    return { state, notice, replacement } as const;
  }

  const exact = catalogue.academy.find(({ content }) => sameVersion(content, ref) && sameVariant(content, context));
  if (exact?.content.status === "withdrawn") return { state: "withdrawn" } as const;
  const record = findCurrent(ref);
  if (record) return { state: "current", record } as const;
  const expiredRecord = exact?.content.reviewBy && exact.content.reviewBy < day;
  const expiredSource = exact?.content.claims.some((claim) => claim.sources.some((sourceRef) =>
    catalogue.sources.some((source) => sameVersion(source, sourceRef) && source.reviewBy < day)));
  if (exact?.content.status === "published" && (expiredRecord || expiredSource)) {
    return { state: "stale", reviewBy: exact.content.reviewBy } as const;
  }
  return { state: "unknown" } as const;
}
