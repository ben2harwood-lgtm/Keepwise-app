/**
 * Plan renderer (Spec 1f, customer render; build plan 100 §3.1 + 02's report
 * format). Turns an AssembledPlan into the document a parent reads: plain
 * section titles, the exposure map as a table, a derived settings checklist,
 * and the locked signpost — ALWAYS rendered, first when the interrupt fires.
 *
 * Language discipline (01 §2.3): "exposure", "confidence", "priority" — never
 * risk/danger/safety scores. Output must pass the content lint (tested).
 */

import type { AssembledPlan, PlanSlot, RenderedBlock } from "./assemble";
import type { Slot } from "./schema";
import type { DomainScore } from "./scoring";
import type { ExposureDomain } from "../questionnaire-data";

export interface PlanSection {
  slot: Slot;
  title: string;
  markdown: string;
}

export interface PlanDocument {
  title: string;
  /** ISO datetime the plan was assembled. */
  assembledAt: string;
  sections: PlanSection[];
  /** The full document as one markdown string (for MDX render / PDF later). */
  markdown: string;
}

const SECTION_TITLES: Record<Slot, string> = {
  summary: "Your summary",
  top3: "Your top three actions",
  "exposure-map": "Your household exposure map",
  "platform-notes": "The apps your child actually uses",
  "this-week-conversation": "The conversation to have this week",
  "settings-checklist": "Settings to check",
  "family-agreement": "Family agreement starting points",
  emergency: "If something is happening right now",
  "dont-panic": "What not to panic about",
  "next-month": "What to revisit next month",
  footer: "How this plan was made",
};

const DOMAIN_LABELS: Record<ExposureDomain, string> = {
  "device-settings": "Device & settings",
  "contact-platform": "Contact & platform",
  "image-location": "Image & location",
  "threat-awareness": "Threat awareness",
  "ai-exposure": "AI exposure",
  "family-readiness": "Family readiness",
};

function joinBlocks(blocks: RenderedBlock[]): string {
  return blocks.map((b) => b.body.trim()).join("\n\n");
}

/** The six-domain table + any fired map notes (01 §2.3 vocabulary only). */
function exposureMapMarkdown(domains: DomainScore[], mapBlocks: RenderedBlock[]): string {
  const rows = domains.map(
    (d) => `| ${DOMAIN_LABELS[d.domain]} | ${d.band} exposure | ${d.confidence} |`,
  );
  const lowConfidence = domains.filter((d) => d.confidence === "Low");
  const parts = [
    "| Area | Exposure | Confidence |",
    "|---|---|---|",
    ...rows,
  ];
  let md = parts.join("\n");
  if (lowConfidence.length) {
    md +=
      `\n\nWhere confidence is **Low**, it is because you answered "don't know" — ` +
      `that is not higher exposure, it is something to find out. The matching ` +
      `"find this out" tasks are in your revisit list below.`;
  }
  if (mapBlocks.length) md += "\n\n" + joinBlocks(mapBlocks);
  return md;
}

/**
 * Derive the settings checklist from the specific platform blocks rendered into
 * this plan: one tick-line per platform guide (its opening bold phrase). The
 * generic fallback block carries no specific settings, so it derives nothing.
 */
export function deriveChecklist(platformBlocks: RenderedBlock[]): string[] {
  const lines: string[] = [];
  for (const b of platformBlocks) {
    if (b.id === "platform.fallback-generic.all") continue;
    const m = b.body.match(/\*\*(.+?)\*\*/);
    if (m) lines.push(`- [ ] ${m[1].trim().replace(/[.:]$/, "")}`);
  }
  return lines;
}

function slotBlocks(plan: AssembledPlan, slot: Slot): RenderedBlock[] {
  return plan.slots.find((s: PlanSlot) => s.slot === slot)?.blocks ?? [];
}

/** Receipt text is data, never executable MDX or a lookup of today's metadata. */
function receiptText(value: string): string {
  return value.replace(/[&<>\{\}\\`*_\[\]\r\n]/g, (char) => `&#${char.charCodeAt(0)};`);
}

function contentReceipt(plan: AssembledPlan): string {
  const entries = plan.log.blocks.map((block) =>
    `- ${receiptText(block.id)} · version ${block.version} · source file: ${receiptText(block.sourceFile ?? "unknown")} · ` +
    `body SHA-256: ${receiptText(block.contentHash)} · review deadline recorded at assembly: ${receiptText(block.reviewBy ?? "unknown")}`);
  return [
    "### Content receipt",
    `Assembled ${receiptText(plan.log.assembledAt)} · engine ${receiptText(plan.log.engineVersion)}.`,
    "These are the source references captured when this plan was assembled. A source file reference is not a frozen copy of that source; the hash identifies the guidance block body before household substitutions. A review deadline is not a review date or confirmation of a completed review.",
    "Reviewer identity, review date and reviewer competence are unknown from this receipt. It does not establish external professional review or endorsement. Not monitoring, not a guarantee.",
    entries.length ? entries.join("\n") : "No guidance block references were captured in this receipt.",
  ].join("\n\n");
}

export function renderPlan(plan: AssembledPlan): PlanDocument {
  const sections: PlanSection[] = [];

  const push = (slot: Slot, markdown: string, titleOverride?: string) => {
    const md = markdown.trim();
    if (!md) return;
    sections.push({ slot, title: titleOverride ?? SECTION_TITLES[slot], markdown: md });
  };

  const emergencyMd = joinBlocks(slotBlocks(plan, "emergency"));

  // Interrupt: the signpost renders FIRST, with a stronger title (100 §3.4.3).
  if (plan.interrupt) {
    push("emergency", emergencyMd, "First — if something is happening right now");
  }

  push("summary", joinBlocks(slotBlocks(plan, "summary")));
  push("top3", joinBlocks(slotBlocks(plan, "top3")));
  push("exposure-map", exposureMapMarkdown(plan.domains, slotBlocks(plan, "exposure-map")));
  push("platform-notes", joinBlocks(slotBlocks(plan, "platform-notes")));
  push("this-week-conversation", joinBlocks(slotBlocks(plan, "this-week-conversation")));
  push("settings-checklist", deriveChecklist(slotBlocks(plan, "platform-notes")).join("\n"));
  push("family-agreement", joinBlocks(slotBlocks(plan, "family-agreement")));
  if (!plan.interrupt) push("emergency", emergencyMd); // ALWAYS present, once
  push("dont-panic", joinBlocks(slotBlocks(plan, "dont-panic")));
  push("next-month", joinBlocks(slotBlocks(plan, "next-month")));
  // Explain the evidence actually captured, rather than repeating the legacy
  // footer block's blanket review claim (the receipt stores no reviewer/date).
  push("footer", contentReceipt(plan));

  const title = "Your Household Plan";
  const dateLine = `Assembled ${plan.log.assembledAt.slice(0, 10)} · not monitoring, not a guarantee`;
  const markdown = [
    `# ${title}`,
    dateLine,
    ...sections.map((s) => `## ${s.title}\n\n${s.markdown}`),
  ].join("\n\n");

  return { title, assembledAt: plan.log.assembledAt, sections, markdown };
}
