/**
 * Plan reminders' words (group "plan-reminders", CLM-422-980 onwards, pending Ben). Shown only while reminders can be
 * offered (lib/household/reminders-open.ts). Astra's own words for A08 J06-7, J06-9, J06-11, J06-12 and J06-13.
 */
export const REMINDER_WORDS = {
  // The choice on the household page (components/household/PlanReminders.tsx). What, where, how long, and how to stop.
  title: "Plan reminders",
  stateOff: "Plan reminders are off. Nothing for them is stored until you turn them on.",
  stateOn: "Plan reminders are on in this browser.",
  what: "Plan reminders can tell you when saved household choices for your account are missing from this browser, and when a backup was last prepared here.",
  browser: "If you turn them on, this browser can keep up to three records for your account: that reminders are on, a marker beside your saved choices, and the date a backup was last prepared here. Anyone using this browser could see them.",
  cookie: "Once you have saved choices, our server also sets a cookie called kw_plan_kept. It tells us that this browser previously held saved choices for your account. It contains none of those choices, and your browser sends it to us when you open KeepWise pages.",
  howLong: "Reminders turn off by themselves a year after you turn them on. The cookie expires by then, and their records in this browser are removed the next time you open your library here.",
  stop: "Turn off plan reminders",
  start: "Turn on plan reminders",
  offWays: "You can turn reminders off at any time. Turning them off, signing out here or clearing everything tries to remove these records and the cookie. If the cookie can’t be removed, it and the marker stay until the cookie is removed or expires.",
  offDone: "Plan reminders are off. Their records and cookie were removed from this browser.",
  // The marker stays until the cookie is known to be gone, so this never says every record went (Astra roll-96 Q06 J01-6).
  cookieLeft: "Plan reminders are off. We couldn’t remove the cookie, so it and a marker beside your saved choices may still be in this browser. Try again when you’re online, or remove the cookie in your browser’s site-data settings.",
  failed: "We couldn’t change plan reminders. Check that you’re signed in and that browser storage is available, then try again.",
  // Clear everything (components/MemberHousehold.tsx).
  clearItem: "Plan reminders, their records in this browser and their cookie",
  clearCookieLeft: "We couldn’t remove the plan reminders cookie. Try again when you’re online, or remove it in your browser’s site-data settings.",
  // The notes (components/household/StorageNotice.tsx).
  missing: "We can’t find saved household choices for this account in this browser. If you cleared them yourself, you can ignore this message.",
  ifSafari: "If you use Safari, saved choices can be removed under its seven-day storage rule.",
  restore: "If you downloaded a compatible backup for this account, you can restore it under Download and restore.",
  removedToo: "Plan reminders are off here. You can turn them on again under Download and restore.",
  goToRestore: "Go to Download and restore",
  sevenDays: "Safari can remove saved choices after seven days of using Safari without clicking, tapping or typing on KeepWise. Simply opening the page or scrolling does not count.",
  lastBackup: "A backup was last prepared here on",
  checkFile: "Check that you still have the file.",
  noBackup: "We have no recorded backup date for this account in this browser.",
  homeScreen: "On iPhone or iPad, add KeepWise to your Home Screen and choose Open as Web App where offered. The web app stores its plan separately and is exempt from Safari’s seven-day rule. Your saved choices don’t transfer automatically. Restore a backup there and choose to keep your first-phone answers.",
  mac: "On a Mac running macOS Sonoma 14 or later, choose File > Add to Dock in Safari to create a separate web app.",
} as const;
