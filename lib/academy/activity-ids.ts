/**
 * Which activities exist, by track. Saved progress is checked against this list on every page that reads the member
 * record, so it must not import the lesson text (about 190 KB). tests/academy/activity-ids.test.ts keeps it in step.
 */
export const ACTIVITY_IDS: Readonly<Record<string, readonly string[]>> = {
  "8-10": [
    "ask-before-you-tap",
    "what-a-picture-shows",
    "passwords-stay-private",
    "when-the-video-wont-stop",
  ],
  "11-12": [
    "first-group-chat",
    "free-skins",
    "who-sees-where",
    "streaks-and-pings",
  ],
  "13-14": [
    "ad-or-opinion",
    "lost-phone-plan",
    "screenshot-problem",
    "why-this-feed",
    "read-the-address",
    "what-your-photo-carries",
  ],
  "15-16": [
    "easy-money",
    "search-yourself",
    "two-step",
    "buying-and-selling",
    "scan-before-you-open",
    "put-a-sharing-mistake-right",
  ],
  "17-18": [
    "payment-apps",
    "tickets",
    "moving-out-accounts",
    "be-the-helper",
    "new-bank-details",
    "money-back-offer",
    "what-it-really-costs",
    "cancel-it-properly",
  ],
  "adults": [
    "talk-without-a-row",
    "settings-arent-everything",
    "posting-about-children",
    "help-without-taking-over",
    "changed-payment-details",
    "money-back-and-routes",
    "one-password-each",
    "updates-and-backup",
    "circular-recovery",
    "restore-test",
    "one-change-one-week",
    "what-an-ai-helper-may-do",
    "where-your-ai-chat-goes",
  ],
};
