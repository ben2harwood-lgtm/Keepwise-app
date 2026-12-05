/**
 * Child-PII guard (spec §2 data guardrails, §9, §10.3 no-child-PII test).
 *
 * Hard constraint: the app must NEVER collect child-identifiable data — no child
 * full name, DOB, school, photos, screenshots, message uploads, or incident
 * detail. Child age is a BAND only. This module is the single enforcement point
 * used by every API route that accepts a payload, and is asserted by the
 * no-child-PII test.
 */

/** Field-name fragments that must never appear as keys in any inbound payload. */
export const FORBIDDEN_FIELD_PATTERNS: RegExp[] = [
  /child[_-]?name/i,
  /\bfull[_-]?name\b/i,
  /\bdob\b/i,
  /date[_-]?of[_-]?birth/i,
  /\bschool\b/i,
  /screenshot/i,
  /\bphoto(s)?\b/i,
  /\bimage[_-]?upload/i,
  /message[_-]?upload/i,
];

export interface PiiCheckResult {
  ok: boolean;
  offendingKeys: string[];
}

/** Recursively collect every object key in a payload. */
function collectKeys(value: unknown, acc: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const v of value) collectKeys(v, acc);
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      acc.push(k);
      collectKeys(v, acc);
    }
  }
  return acc;
}

/**
 * Returns ok:false (with the offending keys) if a payload contains any field
 * whose KEY matches a forbidden child-PII pattern. Routes reject on !ok.
 *
 * Note: this guards against forbidden *fields* by name. It deliberately does not
 * try to detect free-text content — the one optional free-text field carries a
 * visible "no names/school/incident detail" notice and is reviewed before storage
 * (spec §2), which is a human step, not an automated one.
 */
export function checkNoChildPii(payload: unknown): PiiCheckResult {
  const keys = collectKeys(payload);
  const offendingKeys = keys.filter((k) =>
    FORBIDDEN_FIELD_PATTERNS.some((re) => re.test(k)),
  );
  return { ok: offendingKeys.length === 0, offendingKeys };
}
