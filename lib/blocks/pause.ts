/**
 * Emergency pause switch (Spec 1c / 100 §162 admin-security).
 *
 * A single kill switch for plan delivery. When paused, no customer plan is
 * assembled or delivered — the delivery path routes to a safe "temporarily
 * unavailable" state instead. Two ways to trip it, so it works both from the
 * local desk and from an ops env var on a running deployment:
 *   1. the presence of a flag file at the repo root, or
 *   2. `PLAN_GENERATION_PAUSED=1` in the environment.
 *
 * It intentionally fails SAFE: if the switch cannot be read for any reason we
 * do not silently assume "running".
 *
 * Not on the Worker: there `existsSync` sees no project files and returns false
 * without throwing, so the flag file can never trip the switch and the catch
 * below never runs. No served route reaches plan delivery today. If one ever
 * does, rely on the environment variable there, or treat a missing project
 * tree as paused.
 */

import fs from "node:fs";
import path from "node:path";

export const PAUSE_FLAG_PATH = path.join(process.cwd(), "PLAN_GENERATION_PAUSED");

export class PlanGenerationPausedError extends Error {
  constructor(public reason: string) {
    super(`Plan generation is paused: ${reason}`);
    this.name = "PlanGenerationPausedError";
  }
}

export function isPlanGenerationPaused(): boolean {
  if (process.env.PLAN_GENERATION_PAUSED === "1") return true;
  try {
    return fs.existsSync(PAUSE_FLAG_PATH);
  } catch {
    // If we cannot even check the switch, treat the service as paused.
    return true;
  }
}

/** The human-readable reason, if paused (empty string otherwise). */
export function pauseReason(): string {
  if (process.env.PLAN_GENERATION_PAUSED === "1") return "paused by environment (PLAN_GENERATION_PAUSED)";
  try {
    if (fs.existsSync(PAUSE_FLAG_PATH)) {
      return fs.readFileSync(PAUSE_FLAG_PATH, "utf8").trim() || "paused by local flag file";
    }
  } catch {
    return "pause switch unreadable — failing safe";
  }
  return "";
}

/** Trip the switch locally (writes the flag file). */
export function pausePlanGeneration(reason: string, who: string): void {
  const stamp = `${reason} — by ${who}\n`;
  fs.writeFileSync(PAUSE_FLAG_PATH, stamp, "utf8");
}

/** Clear the local flag file (does nothing to the env var). */
export function resumePlanGeneration(): void {
  if (fs.existsSync(PAUSE_FLAG_PATH)) fs.unlinkSync(PAUSE_FLAG_PATH);
}

/** Guard for the delivery path: throws if paused. No plan may be delivered past this. */
export function assertPlanGenerationAllowed(): void {
  if (isPlanGenerationPaused()) throw new PlanGenerationPausedError(pauseReason());
}
