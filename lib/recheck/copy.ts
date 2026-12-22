/**
 * KW-RECHECK wording. Each sentence here is a claim in content/claims/register.json (CLM-1700 to CLM-1714; CLM-1715 is the unsubscribe page line), all
 * pending-ben. The feature is dark (lib/recheck/flag.ts), so these show only in a development or test process.
 * Never mention Family Plus, a price or a buy link here.
 */
export const RECHECK_COPY = {
  heading: "Your yearly re-check",
  intro: "Once a year, and when a child moves age band or gets a new phone or device, we put the four things worth looking at again in one place.",
  phoneCheck: "Go through the guided phone check again for each phone in your household.",
  plan: "Look over the dates in your household plan: the next family check-in and any age bands to confirm.",
  changed: "These guides have a source that changed since you made your plan. We are rechecking them.",
  noneChanged: "No guide your plan could use has a source change since you made it.",
  agreement: "Read your family agreement together and change anything that no longer fits.",
  privacy: "This re-check is worked out on this device from dates your household plan already keeps. Nothing about your household is sent to KeepWise.",
  email: "Also email me once a year when it is due. The email says nothing about your household, and each one has a link to stop it.",
  stopped: "Yearly re-check reminders are off on this device.",
} as const;

export const RECHECK_EMAIL = {
  subject: "Time for your KeepWise yearly re-check",
  heading: "Time for your yearly re-check",
  body: "It has been a year, so it is a good time to go through the guided phone check again, look over your household plan's dates, see which guides changed, and read your family agreement together.",
  privacy: "Your household plan stays on your own device, so this email doesn't know what's in it. Open it on the device where you keep it.",
  reason: "You get this because you asked for a yearly re-check reminder.",
} as const;
