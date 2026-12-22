import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW134",
  slug: "calendar-reminders",
  title: "Calendar reminders",
  audience: ["adult"],
  jobToBeDone: "Download a calendar file for a household review or recheck.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The downloaded file uses the adult's selected date.",
  limitations: ["Open the file in your own calendar app to add the event and choose any alert."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by CalendarReminderButton (ui/button.tsx) inside household-home, household-coordination and the household check-in.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW001"],
  supportOwner: "Household programme",
  searchTerms: ["calendar", "reminder", "review date", "recheck", "icalendar"],
} satisfies CapabilityManifest;
