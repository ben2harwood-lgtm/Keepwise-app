/** Delivery adapter for the existing structured diagnostic. No answers are
 * inferred from the short marketing intake or the separate eight-question quiz.
 * Draft parsing remains in contracts.ts; this module checks final completeness. */
import { questionnaireQuestions } from "../questionnaire-data";
import {
  InvalidDiagnosticError,
  parseStructuredDiagnostic,
  type StructuredDiagnostic,
} from "./contracts";

export const REQUIRED_DIAGNOSTIC_KEYS = questionnaireQuestions
  .filter((question) => question.type !== "text" && !question.pii && !question.optional)
  .map((question) => question.key);

export class IncompleteDiagnosticError extends Error {
  constructor(public readonly missingKeys: string[]) {
    super("Complete the remaining structured questions before building your plan.");
    this.name = "IncompleteDiagnosticError";
  }
}

/** Final delivery must not turn missing answers into low-exposure/high-confidence
 * scores. Explicit empty multi-choice lists are valid: no selected devices/apps.
 * Error details contain schema keys only, never submitted free text or identities. */
export function parsePlanDiagnostic(input: unknown): StructuredDiagnostic {
  const diagnostic = parseStructuredDiagnostic(input);
  const answers = diagnostic.answers_jsonb;
  const missing = REQUIRED_DIAGNOSTIC_KEYS.filter((key) =>
    !Object.prototype.hasOwnProperty.call(answers, key));
  if (missing.length) throw new IncompleteDiagnosticError(missing);

  for (const question of questionnaireQuestions.filter((item) => item.type === "multi")) {
    const value = answers[question.key];
    if (!Array.isArray(value)) continue; // Shape is already checked by the shared parser.
    const exclusive = value.filter((choice) => /^none\b/i.test(choice) || choice === "Don't know");
    if (exclusive.length && value.length > 1) throw new InvalidDiagnosticError();
  }

  // Several distinct bands cannot describe fewer children. This is a coarse
  // household consistency check, not a stored profile or allocation per child.
  const count = answers.household_children;
  if ((count === "1" && diagnostic.age_bands.length > 1) ||
      (count === "2" && diagnostic.age_bands.length > 2)) {
    throw new InvalidDiagnosticError();
  }
  return diagnostic;
}
