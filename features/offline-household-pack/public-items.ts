import { GROOMING_LEAD, TOOL_SAFETY_LINES } from "../../lib/safety/tool-lines";

/**
 * Public-only offline allowlist. Every item is a help card made only of the emergency thread's shared lines
 * (lib/safety/tool-lines.ts, word for word from shared-words.md), so nothing here is KeepWise's own emergency wording.
 * The member academy catalogue, household choices and filled-in agreements are never pack inputs.
 *
 * Dates: consultedOn is when the card's numbers were read on the source; reviewedOn is when KeepWise last checked the
 * card against it; reviewBy is when the card drops out of the pack until it is checked again. The tool stays draft and
 * dark until Astra is clean and Ben has signed these lines.
 */
const CHECKED = "2026-12-28";
const REVIEW_BY = "2027-03-28";
const CORRECTIONS = "https://keepwise.uk/emergency";

export const publicItems: readonly unknown[] = [
  {
    id: "help-card-emergency",
    title: "Help card: police, and a child in danger",
    kind: "help-card",
    status: "published",
    access: "public",
    version: 1,
    region: "GB",
    sourceUrl: "https://www.police.uk/pu/contact-us/",
    consultedOn: CHECKED,
    reviewedOn: CHECKED,
    reviewBy: REVIEW_BY,
    correctionUrl: CORRECTIONS,
    printText: [
      TOOL_SAFETY_LINES.POLICE,
      TOOL_SAFETY_LINES.NI_101_PAPER,
      `${GROOMING_LEAD} ${TOOL_SAFETY_LINES.GROOMING_NOW}`,
      TOOL_SAFETY_LINES.IMAGE_WARNING,
    ].join("\n\n"),
  },
  {
    id: "help-card-self-harm",
    title: "Help card: self-harm or suicide",
    kind: "help-card",
    status: "published",
    access: "public",
    version: 1,
    region: "GB",
    sourceUrl: "https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/",
    consultedOn: CHECKED,
    reviewedOn: CHECKED,
    reviewBy: REVIEW_BY,
    correctionUrl: CORRECTIONS,
    printText: TOOL_SAFETY_LINES.SELF_HARM,
  },
  {
    id: "help-card-abuse",
    title: "Help card: if someone who hurts or controls you may be watching",
    kind: "help-card",
    status: "published",
    access: "public",
    version: 1,
    region: "GB",
    sourceUrl: "https://www.nationaldahelpline.org.uk/",
    consultedOn: CHECKED,
    reviewedOn: CHECKED,
    reviewBy: REVIEW_BY,
    correctionUrl: CORRECTIONS,
    printText: [TOOL_SAFETY_LINES.WATCHED, TOOL_SAFETY_LINES.ABUSE_LINES].join("\n\n"),
  },
];

