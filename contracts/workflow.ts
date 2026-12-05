import { capabilityId, CONTENT_STATUSES, parseApplicability, type Applicability, type ContentStatus } from "./capability";
import {
  id, list, locale, nullable, oneOf, positiveVersion, readRecord, slug, text, validDay,
  versionRefs, versionTag, type VersionRef,
} from "./primitives";
import { parseReviewRecord, parseSourceRecord, type ReviewRecord, type SourceRecord } from "./source";

interface WorkflowChoice {
  id: string;
  label: string;
  nextStepId: string;
}

interface WorkflowStep {
  id: string;
  prompt: string;
  choices: WorkflowChoice[];
  guidance: string | null;
  completion: "continue-independently" | "pause" | "needs-confirmation" | null;
  actionId: string | null;
}

export interface Workflow {
  id: string;
  capabilityId: string;
  version: number;
  title: string;
  status: ContentStatus;
  sources: VersionRef[];
  firstStepId: string;
  scope: string;
  steps: WorkflowStep[];
  /** Optional for legacy drafts/held records; required evidence for published records. */
  review?: ReviewRecord | null;
  effectiveDate?: string | null;
  reviewBy?: string | null;
  applicability?: Applicability[];
}

function parseWorkflowStep(value: unknown): WorkflowStep | null {
  const step = readRecord<WorkflowStep>(value, {
    id,
    prompt: text(1200),
    choices: list((entry) => readRecord<WorkflowChoice>(entry, {
      id, label: text(300), nextStepId: id,
    }) !== null, 12),
    guidance: nullable(text(1000)),
    completion: nullable(oneOf(["continue-independently", "pause", "needs-confirmation"])),
    actionId: nullable(id),
  });
  if (!step || new Set(step.choices.map((choice) => choice.id)).size !== step.choices.length) return null;
  return step.completion === null
    ? (step.choices.length ? step : null)
    : (!step.choices.length && step.guidance !== null ? step : null);
}

/** Authored guidance and structured choices only. No text entry or executable operations. */
export function parseWorkflow(value: unknown): Workflow | null {
  const workflow = readRecord<Workflow>(value, {
    id,
    capabilityId,
    version: positiveVersion,
    title: text(120),
    status: oneOf(CONTENT_STATUSES),
    sources: versionRefs(30),
    firstStepId: id,
    scope: text(600),
    steps: list((entry) => parseWorkflowStep(entry) !== null, 60, 1),
    review: nullable((entry) => parseReviewRecord(entry) !== null),
    effectiveDate: nullable(validDay),
    reviewBy: nullable(validDay),
    applicability: list((entry) => parseApplicability(entry) !== null, 20, 1),
  }, ["review", "effectiveDate", "reviewBy", "applicability"]);
  if (!workflow) return null;
  if (workflow.effectiveDate && workflow.reviewBy && workflow.reviewBy < workflow.effectiveDate) return null;
  if (workflow.review && ((workflow.effectiveDate && workflow.review.date > workflow.effectiveDate)
    || (workflow.reviewBy && workflow.review.date > workflow.reviewBy))) return null;
  if (workflow.status === "published" && (!workflow.sources.length || !workflow.applicability?.length
    || !workflow.effectiveDate || !workflow.reviewBy || workflow.review?.outcome !== "approved")) return null;
  const steps = new Map(workflow.steps.map((step) => [step.id, step]));
  if (steps.size !== workflow.steps.length || !steps.has(workflow.firstStepId)) return null;
  // Every authored branch must lead through a finite set of referenced steps.
  const visiting = new Set<string>();
  const complete = new Set<string>();
  function finish(stepId: string): boolean {
    if (complete.has(stepId)) return true;
    const step = steps.get(stepId);
    if (!step || visiting.has(stepId)) return false;
    visiting.add(stepId);
    if (!step.choices.every((choice) => finish(choice.nextStepId))) return false;
    visiting.delete(stepId);
    complete.add(stepId);
    return true;
  }
  return finish(workflow.firstStepId) && complete.size === steps.size ? workflow : null;
}

export interface WorkflowContext {
  platform: string;
  version?: string;
  locale: string;
  region?: string;
}

function applies(rules: Applicability[], context: WorkflowContext): boolean {
  return rules.some((rule) =>
    (rule.platform === "any" || rule.platform === context.platform)
    && (!rule.versions.length || (context.version !== undefined && rule.versions.includes(context.version)))
    && (rule.region === undefined || rule.region === context.region)
    && rule.locales.some((value) => value.toLowerCase() === context.locale.toLowerCase()));
}

/** Evidence eligibility only. Does not authenticate reviewers or permit publication/release.
 * FIN-CONTENT still owns the compiler's separate fail-closed publication boundary.
 */
export function readEligibleWorkflow(
  value: unknown, sources: readonly SourceRecord[], context: WorkflowContext, day: string,
): Workflow | null {
  const target = readRecord<WorkflowContext>(context, {
    platform: slug, version: versionTag, locale,
    region: (entry) => typeof entry === "string" && /^[A-Z]{2}$/.test(entry),
  }, ["version", "region"]);
  const workflow = parseWorkflow(value);
  if (!target || !validDay(day) || !workflow || workflow.status !== "published"
    || !workflow.effectiveDate || workflow.effectiveDate > day
    || !workflow.reviewBy || day > workflow.reviewBy
    || !workflow.applicability || !applies(workflow.applicability, target)) return null;
  // Recheck source shapes; neither typed caller data nor a source ID alone is evidence.
  const records = sources.map(parseSourceRecord);
  // Invalid withdrawals must not disappear before checking for conflicting copies.
  if (records.some((source) => source === null)) return null;
  for (const ref of workflow.sources) {
    const matches = records.filter((source) => source?.id === ref.id && source.version === ref.version);
    if (matches.length !== 1) return null;
    const source = matches[0];
    if (!source || source.status !== "published" || source.replacement !== null
      || source.consulted > day || !source.review || source.review.date > day
      || day > source.reviewBy || !applies(source.applicability, target)) return null;
  }
  return workflow;
}
