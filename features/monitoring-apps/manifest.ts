import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW315",
  slug: "monitoring-apps",
  title: "An honest guide to monitoring apps",
  audience: ["adult"],
  jobToBeDone: "See what six monitoring tools can show you, what they miss, and what we could confirm about using them in the UK, before you pay for one.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Each company’s own product and help pages, read on the date shown. We didn’t test the apps.",
  limitations: [
    "We read what each company says. We haven’t tested the apps ourselves.",
    "“None found” means we didn’t find it on the pages we read. The app may still have it.",
    "No app company pays us to appear here or to be recommended, and we don’t use affiliate links. The order isn’t a ranking.",
  ],
  sourceIds: [
    "mon-apple-screen-time", "mon-apple-communication", "mon-apple-ask-to-buy", "mon-apple-location", "mon-apple-location-guide", "mon-google-supervision", "mon-google-faq", "mon-google-chrome", "mon-google-location",
    "mon-ms-activity", "mon-ms-time", "mon-ms-block-apps", "mon-ms-web", "mon-ms-setup", "mon-ms-product", "mon-qustodio-features", "mon-qustodio-plans", "mon-qustodio-app-store", "mon-qustodio-android-messages",
    "mon-qustodio-ios-messages", "mon-qustodio-alerts", "mon-qustodio-ios-calls", "mon-qustodio-child-view", "mon-norton-uk",
    "mon-norton-features", "mon-life360-uk", "mon-life360-control", "mon-life360-sharing", "mon-bark-countries",
    "mon-internet-matters", "mon-action-for-children", "mon-ico-standard-11",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["parental control app", "tracking", "spy app", "Family Link", "Screen Time", "Qustodio", "Norton Family", "Life360", "Bark", "location sharing", "monitoring", "read messages"],
} satisfies CapabilityManifest;
