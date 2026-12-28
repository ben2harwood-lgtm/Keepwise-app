/**
 * KW-RECHECK: the yearly email's wording. Each sentence is a claim in content/claims/register.json (CLM-1710 to CLM-1714;
 * CLM-1715 is the unsubscribe page line), all pending-ben. The email is dark (lib/recheck/flag.ts).
 * Never mention Family Plus, a price or a buy link here.
 */
export const RECHECK_EMAIL = {
  subject: "Time for your KeepWise yearly re-check",
  heading: "Time for your yearly re-check",
  body: "It has been a year, so it is a good time to go through the guided phone check again, look over your household plan's dates, see which guides changed, and read your family agreement together.",
  privacy: "Your household plan stays on your own device, so this email doesn't know what's in it. Open it on the device where you keep it.",
  reason: "You get this because you asked for a yearly re-check reminder.",
} as const;
