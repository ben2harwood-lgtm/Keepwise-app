/**
 * Where an adult's own records are kept, on their device only (features/something-happened/browser.ts), one for each
 * kind of problem. The "member:" start matters: lib/household/browser-privacy.ts clears every such key at sign-out and
 * when another adult signs in. Backups and household sharing read named keys only, and these are not among them.
 */
export const PROBLEMS = ["money", "phone", "account", "bullying", "picture", "spending"] as const;
export type Problem = (typeof PROBLEMS)[number];
export const incidentKey = (problem: Problem) => `member:incident:${problem}:v1`;
export const INCIDENT_KEYS: readonly string[] = PROBLEMS.map(incidentKey);
