/** Build a delivery-ready household plan from validated structured choices.
 * Caller supplies a verified adult/household context when saving in KW-008;
 * this pure build step neither grants access nor persists submitted information. */
import { createHash } from "node:crypto";
import { deliverPlanWithReceipt } from "../blocks/deliver";
import type { AssembledPlan } from "../blocks/assemble";
import type { Slot } from "../blocks/schema";
import type { PlanDocument } from "../blocks/render";
import type { AgeBandSlug, StructuredDiagnostic } from "./contracts";
import { parsePlanDiagnostic } from "./diagnostic";

export type PlanCoverageGap =
  | { code: "missing_section"; slot: Slot }
  | { code: "first_actions"; required: 3; available: number }
  | { code: "age_band"; band: AgeBandSlug }
  | { code: "missing_platform_guidance"; labels: string[]; applicability: { label: string; ageBands: string[] }[] }
  | { code: "platform_limit"; labels: string[]; applicability: { label: string; ageBands: string[] }[] };

export class InsufficientPlanCoverageError extends Error {
  constructor(public readonly gaps: PlanCoverageGap[]) {
    super("Your plan is not ready yet. We cannot cover all these choices with the available guidance.");
    this.name = "InsufficientPlanCoverageError";
  }
}

export interface HouseholdPlanBuild {
  diagnostic: StructuredDiagnostic;
  document: PlanDocument;
  assembly: AssembledPlan;
  /** Hash exactly the Markdown returned here; never accept a client hash. */
  contentHash: string;
}

const REQUIRED_SECTIONS: Slot[] = [
  "summary", "this-week-conversation", "family-agreement", "emergency", "dont-panic", "footer",
];

/** An eligible metadata flag is not a professional approval or launch clearance.
 * This gate detects incomplete output from that eligible pool; activation gates
 * remain owned by the review process. No draft content is promoted to fill gaps. */
function assertCoverage(assembly: AssembledPlan, diagnostic: StructuredDiagnostic): void {
  const gaps: PlanCoverageGap[] = [];
  const blocks = (slot: Slot) => assembly.slots.find((section) => section.slot === slot)?.blocks ?? [];
  for (const slot of REQUIRED_SECTIONS) {
    if (!blocks(slot).length) gaps.push({ code: "missing_section", slot });
  }
  const actionCount = new Set(blocks("top3").map((block) => block.id)).size;
  if (actionCount < 3) gaps.push({ code: "first_actions", required: 3, available: actionCount });
  for (const band of diagnostic.age_bands) {
    if (!blocks("family-agreement").some((block) => block.ageBands?.includes(band))) {
      gaps.push({ code: "age_band", band });
    }
  }
  if (assembly.coverage.missingPlatforms.length) {
    gaps.push({ code: "missing_platform_guidance", labels: assembly.coverage.missingPlatforms,
      applicability: assembly.coverage.missingPlatformAgeBands });
  }
  if (assembly.coverage.omittedPlatforms.length) {
    gaps.push({ code: "platform_limit", labels: assembly.coverage.omittedPlatforms,
      applicability: assembly.coverage.omittedPlatformAgeBands });
  }
  if (gaps.length) throw new InsufficientPlanCoverageError(gaps);
}

/** `asOf` is a server-controlled evaluation time for reproducible receipts/tests,
 * not a field accepted from a request body. Real routes use the current time.
 * No partial/bare document is returned when content coverage is insufficient. */
export function buildHouseholdPlan(
  input: unknown,
  options: { asOf?: Date } = {},
): HouseholdPlanBuild {
  const diagnostic = parsePlanDiagnostic(input);
  const { document, assembly } = deliverPlanWithReceipt(diagnostic.answers_jsonb, options);
  assertCoverage(assembly, diagnostic);
  return {
    diagnostic, document, assembly,
    contentHash: createHash("sha256").update(document.markdown, "utf8").digest("hex"),
  };
}
