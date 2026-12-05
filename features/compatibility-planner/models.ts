export const models = {
  "cp514-1h": { label: "Acer Chromebook Spin 514 (CP514-1H)", updateMonth: "2031-06" },
  "cp514-3h": { label: "Acer Chromebook Spin 514 (CP514-3H)", updateMonth: "2032-06" },
  "cp311-1h": { label: "Acer Chromebook Spin 11 (CP311-1H)", updateMonth: "2027-06" },
  "d651n": { label: "Acer Chromebook Tab 10 (D651N)", updateMonth: "2023-08" },
  "other-chromebook": { label: "Another Chromebook or model code unknown", updateMonth: null },
  other: { label: "Another device type or type unknown", updateMonth: null },
} as const;

export type ModelId = keyof typeof models;

export const chromeVersions = {
  unknown: "ChromeOS version unknown",
  "71-or-later": "ChromeOS 71 or later",
  "before-71": "ChromeOS earlier than 71",
} as const;
export const profiles = {
  unknown: "Account set-up unknown",
  supervised: "Family Link supervised Google account in Chrome",
  personal: "Guest or another account",
  managed: "School or organisation managed",
} as const;
export const goals = {
  approved: "Choose which sites a specific account can visit",
  category: "Filter adult-content domains",
  both: "Both of these",
} as const;
export const networks = {
  unknown: "Network use unknown",
  home: "Home Wi-Fi only",
  mixed: "Home and away from home",
  away: "Away from home only",
} as const;
export const routerChoices = {
  unknown: "Router and DNS route unknown",
  available: "Router can use the filter and this device would use its DNS",
  unavailable: "Router cannot use the filter or this device uses other DNS",
} as const;
export const subscriptions = {
  none: "No subscription to compare",
  unknown: "Existing subscription, coverage unknown",
  approved: "Existing subscription with account site controls",
  category: "Existing subscription with adult-content domain filtering",
  both: "Existing subscription with both features",
} as const;
