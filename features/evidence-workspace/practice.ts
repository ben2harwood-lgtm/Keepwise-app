/** Bare preview references, kept in sync with draft authoring records by the tests. */
export const c2pa = {
  id: "t7-c2pa-explainer", consulted: "2026-11-27",
  url: "https://spec.c2pa.org/specifications/specifications/2.2/explainer/Explainer.html",
};
export const imageSearch = {
  id: "t7-google-image-search", consulted: "2026-11-27",
  url: "https://support.google.com/websearch/answer/1325808?hl=en-GB",
};

export const sources = [
  {
    id: "repost", label: "Neighbourhood bulletin repost", date: "2026-11-04", kind: "repost",
    text: "A cropped poster is shared with the caption ‘Lantern fair has moved indoors this year.’ The post names no venue notice or organiser.",
    positions: { venue: "none", oldPoster: "none" },
  },
  {
    id: "organiser-archive", label: "Fair organiser’s archive", date: "2025-10-18", kind: "primary",
    text: "The archive has the full poster for the indoor 2025 fair, including the year. It is the earliest matching appearance in this exercise.",
    positions: { venue: "none", oldPoster: "supports" },
  },
  {
    id: "hall-archive", label: "Hall booking archive", date: "2025-10-19", kind: "primary",
    text: "The hall’s own booking entry describes the 2025 booking and the poster independently, identifying its lantern illustration and layout.",
    positions: { venue: "none", oldPoster: "supports" },
  },
  {
    id: "organiser-notice", label: "Fair organiser’s event notice", date: "2026-11-03", kind: "primary",
    text: "The notice names the hall as the indoor venue for this year’s fair.",
    positions: { venue: "supports", oldPoster: "none" },
  },
  {
    id: "hall-notice", label: "Hall’s current bookings notice", date: "2026-11-04", kind: "primary",
    text: "The hall’s notice says it has no booking for this year’s fair and says the last confirmed venue was outdoors.",
    positions: { venue: "disputes", oldPoster: "none" },
  },
] as const;

export const claims = {
  venue: "This year’s lantern fair has moved indoors to the hall.",
  oldPoster: "The cropped picture appears on a poster for the 2025 fair.",
} as const;

export type ClaimId = keyof typeof claims;

export function summariseEvidence(claim: ClaimId, inspected: readonly string[]) {
  const selected = sources.filter((source) => inspected.includes(source.id) && source.kind === "primary");
  const supports = selected.filter((source) => source.positions[claim] === "supports");
  const disputes = selected.filter((source) => source.positions[claim] === "disputes");
  const outcome: "disagreement" | "supported-in-example" | "disputed" | "unknown" = supports.length > 0 && disputes.length > 0 ? "disagreement"
    : supports.length > 1 ? "supported-in-example"
    : disputes.length > 0 ? "disputed"
    : "unknown";
  return { outcome, supports, disputes };
}

export const provenance = {
  valid: {
    title: "Original poster artwork",
    status: "Simulated validation passed",
    record: "Origin recorded as the fair organiser’s design desk. The record lists a colour edit and names the fictional Lantern Fair Office as signer.",
    limit: "The record leaves the actual venue and date of this year’s fair unknown.",
  },
  invalid: {
    title: "Poster with a changed caption",
    status: "Simulated validation failed",
    record: "The record no longer matches this fictional copy. Any origin, edit or signer listed remains unconfirmed.",
    limit: "The reason for the mismatch and the accuracy of the new caption remain unknown.",
  },
  missing: {
    title: "Cropped bulletin copy",
    status: "No credentials found in the exercise",
    record: "The copy has no credential record available.",
    limit: "Whether a record was ever attached, who edited the copy and whether the caption is accurate remain unknown.",
  },
  unsupported: {
    title: "Poster in an unsupported format",
    status: "Format unsupported in the exercise",
    record: "The practice reader cannot process this format.",
    limit: "Whether it contains credentials and what they say remain unknown.",
  },
  error: {
    title: "Interrupted poster read",
    status: "Simulated processing error",
    record: "The practice reader stops before producing a result.",
    limit: "The presence and validity of credentials remain unknown.",
  },
} as const;

export const aiPractice = [
  {
    id: "citation",
    answer: "The fictional Brookmere hall has step-free access to every room, according to its venue hire page.",
    options: [
      { action: "Open the cited section and compare its scope with ‘every room’.", feedback: "The hire page describes the front entrance only. Access to individual rooms remains unknown." },
      { action: "Use the answer because it names the hall’s own page.", feedback: "The page title alone leaves the scope of the claim unknown. Try the check that compares the wording." },
    ],
  },
  {
    id: "calculation",
    answer: "The fictional club has three rooms with 18 seats each, so that is 64 seats in total.",
    options: [
      { action: "Ask for the total again in a shorter answer.", feedback: "A second answer could repeat the same number. Recalculate from the original figures." },
      { action: "Recalculate from the stated number of rooms and seats.", feedback: "Three times 18 is 54. Actual usable capacity would need a separate source." },
    ],
  },
  {
    id: "date",
    answer: "The fictional Fernbank ferry still runs on Sundays, according to the operator’s July timetable.",
    options: [
      { action: "Use July’s timetable because the operator wrote it.", feedback: "An original source can describe a previous season. The timetable for the intended date is still needed." },
      { action: "Compare the travel date with the operator’s current timetable.", feedback: "The July copy ended in August. The current schedule is needed before deciding about Sunday travel." },
    ],
  },
  {
    id: "unsupported",
    answer: "The fictional museum normally waives late booking fees, so yours will be waived too.",
    options: [
      { action: "Find the museum’s policy for this booking type and leave the claim open until then.", feedback: "The answer supplies no policy. The booking policy or a confirmation from the museum is needed." },
      { action: "Treat ‘normally’ as enough evidence and assume a fee waiver.", feedback: "The answer leaves the applicable policy and this booking’s outcome unknown." },
    ],
  },
] as const;
