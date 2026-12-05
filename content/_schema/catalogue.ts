import type { Applicability } from "../../contracts/capability";
import type { Lesson } from "../../contracts/lesson";
import type { Mission } from "../../contracts/mission";
import type { VersionRef } from "../../contracts/primitives";
import type { Simulation } from "../../contracts/simulation";
import type { SourceRecord } from "../../contracts/source";

export type AcademyRecord = Lesson | Simulation | Mission;

export interface PublishedCatalogue {
  academy: AcademyRecord[];
  sources: SourceRecord[];
}

type Variant = Pick<AcademyRecord["content"], "locale" | "variant">;

export interface ContentContext extends Variant {
  platform: string;
  version?: string;
  region?: string;
}

export function sameVersion(record: VersionRef, ref: VersionRef): boolean {
  return record.id === ref.id && record.version === ref.version;
}

export function sameVariant(record: Variant, target: Variant): boolean {
  return record.variant === target.variant && record.locale.toLowerCase() === target.locale.toLowerCase();
}

function applies(rules: Applicability[], target: ContentContext): boolean {
  return rules.some((rule) =>
    (rule.platform === "any" || rule.platform === target.platform) &&
    (rule.versions.length === 0 || (target.version !== undefined && rule.versions.includes(target.version))) &&
    (rule.region === undefined || rule.region === target.region) &&
    rule.locales.some((locale) => locale.toLowerCase() === target.locale.toLowerCase()),
  );
}

export function currentAcademy(record: AcademyRecord["content"], day: string): boolean {
  return record.status === "published" && record.replacement === null &&
    record.effectiveDate !== null && record.effectiveDate <= day &&
    record.reviewBy !== null && day <= record.reviewBy;
}

export function currentSource(source: SourceRecord, day: string): boolean {
  return source.status === "published" && source.replacement === null &&
    source.consulted <= day && !!source.review && source.review.date <= day && day <= source.reviewBy;
}

export function selectContent(
  catalogue: PublishedCatalogue, ref: VersionRef, context: ContentContext, day: string,
): { record: AcademyRecord; sources: SourceRecord[] } | undefined {
  function resolve(target: VersionRef, path: Set<AcademyRecord>): ReturnType<typeof selectContent> {
    const record = catalogue.academy.find(({ content }) => sameVersion(content, target) && sameVariant(content, context));
    if (!record || path.has(record) || !currentAcademy(record.content, day) ||
      !applies(record.content.applicability, context)) return undefined;
    const sources: SourceRecord[] = [];
    for (const claim of record.content.claims) {
      for (const sourceRef of claim.sources) {
        const source = catalogue.sources.find((entry) => sameVersion(entry, sourceRef));
        if (!source || !currentSource(source, day) || !applies(source.applicability, context)) return undefined;
        if (!sources.includes(source)) sources.push(source);
      }
    }
    path.add(record);
    const dependenciesAvailable = record.content.prerequisites.every((dependency) => resolve(dependency, path));
    path.delete(record);
    return dependenciesAvailable ? { record, sources } : undefined;
  }
  return resolve(ref, new Set());
}
