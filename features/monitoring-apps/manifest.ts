import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW315",
  slug: "monitoring-apps",
  title: "An honest guide to monitoring apps",
  audience: ["adult"],
  jobToBeDone: "Find out what each app can show you, what it misses, and whether it works in the UK, before you pay for one.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Each company’s own product and help pages, read on the date shown. We didn’t test the apps.",
  limitations: [
    "We read what each company says. We haven’t tested the apps ourselves.",
    "“None found” means we didn’t find it on the pages we read. The app may still have it.",
    "We don’t earn anything from these companies, and the order isn’t a ranking.",
  ],
  sourceIds: [
    "mon-apple-screen-time", "mon-apple-communication", "mon-apple-location", "mon-google-supervision", "mon-google-faq",
    "mon-ms-activity", "mon-ms-time", "mon-ms-block-apps", "mon-ms-setup", "mon-qustodio-features", "mon-qustodio-android-messages",
    "mon-qustodio-ios-messages", "mon-qustodio-alerts", "mon-qustodio-child-view", "mon-qustodio-hide", "mon-norton-uk",
    "mon-norton-features", "mon-life360-uk", "mon-life360-control", "mon-life360-sharing", "mon-bark-countries",
    "mon-internet-matters", "mon-action-for-children", "mon-ico-standard-11",
  ],
  reviewStatus: "published", // PREVIEW ONLY: never merge
  release: "enabled", // PREVIEW ONLY: never merge
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["parental control app", "tracking", "spy app", "Family Link", "Screen Time", "Qustodio", "Norton Family", "Life360", "Bark", "location sharing", "monitoring", "read messages"],
} satisfies CapabilityManifest;
