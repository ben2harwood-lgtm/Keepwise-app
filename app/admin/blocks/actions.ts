"use server";

/**
 * Publish-desk server actions (Spec 1c). LOCAL ONLY: every action refuses
 * unless `ADMIN_LOCAL=1`, because publishing writes to the git working tree —
 * impossible (and undesirable) on a deployed read-only filesystem. The
 * editorial publish act happens on the editor's own machine, then lands in git.
 *
 * Results are surfaced by redirecting back with a `?flash=` banner, so no
 * client-state library is needed.
 */

import { redirect } from "next/navigation";
import { allBlocks, _resetBlockCache } from "@/lib/blocks/registry";
import { enactPublish, enactWithdraw } from "@/lib/blocks/enact";
import { isHighRisk } from "@/lib/blocks/publish";
import { assertLocalAdmin } from "@/lib/blocks/admin-gate";
import { lintText } from "@/lib/content-lint.mjs";
import { pausePlanGeneration, resumePlanGeneration } from "@/lib/blocks/pause";
import fs from "node:fs";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function back(flash: string): never {
  redirect(`/admin/blocks?flash=${encodeURIComponent(flash)}`);
}

function lintAllow(): { file: string; phrase: string }[] {
  try {
    return JSON.parse(fs.readFileSync("content-lint.allow.json", "utf8")).allow;
  } catch {
    return [];
  }
}

export async function publishAction(formData: FormData): Promise<void> {
  assertLocalAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const author = String(formData.get("author") ?? "").trim();
  const checker = String(formData.get("checker") ?? "").trim();
  const confirmHighRisk = formData.get("confirmHighRisk") === "on";

  const decision = enactPublish(id, {
    author,
    checker,
    publishedAt: today(),
    confirmHighRisk,
    at: new Date().toISOString(),
  });
  _resetBlockCache();
  back(decision.ok ? `Published ${id}.` : `Could not publish ${id}: ${decision.errors.join("; ")}`);
}

export async function withdrawAction(formData: FormData): Promise<void> {
  assertLocalAdmin();
  const id = String(formData.get("id") ?? "").trim();
  const author = String(formData.get("author") ?? "").trim();
  const decision = enactWithdraw(id, { author, at: new Date().toISOString() });
  _resetBlockCache();
  back(decision.ok ? `Withdrew ${id}.` : `Could not withdraw ${id}: ${decision.errors.join("; ")}`);
}

/** Publish every publish-ready, NON-high-risk draft in one pass (wave publish).
 *  High-risk blocks are deliberately skipped — they need a named second
 *  reviewer and an explicit per-block confirmation. */
export async function publishBatchSafeAction(formData: FormData): Promise<void> {
  assertLocalAdmin();
  const author = String(formData.get("author") ?? "").trim();
  const checker = String(formData.get("checker") ?? "").trim();
  const allow = lintAllow();
  const at = new Date().toISOString();
  const day = today();

  let published = 0;
  const skipped: string[] = [];
  for (const b of allBlocks()) {
    if (b.status !== "draft") continue;
    if (isHighRisk(b, b.body)) { skipped.push(`${b.id} (high-risk)`); continue; }
    if (lintText(b.body, { filePath: `blocks/${b.id}.mdx`, allow }).length > 0) { skipped.push(`${b.id} (lint)`); continue; }
    const decision = enactPublish(b.id, { author, checker, publishedAt: day, at });
    if (decision.ok) published += 1;
    else skipped.push(`${b.id} (${decision.errors[0] ?? "error"})`);
  }
  _resetBlockCache();
  back(`Published ${published} draft(s). Skipped ${skipped.length}: ${skipped.join(", ") || "none"}.`);
}

export async function pauseAction(formData: FormData): Promise<void> {
  assertLocalAdmin();
  const reason = String(formData.get("reason") ?? "manual pause").trim() || "manual pause";
  const who = String(formData.get("author") ?? "admin").trim() || "admin";
  pausePlanGeneration(reason, who);
  back(`Plan generation PAUSED (${reason}).`);
}

export async function resumeAction(): Promise<void> {
  assertLocalAdmin();
  resumePlanGeneration();
  back("Plan generation resumed.");
}
