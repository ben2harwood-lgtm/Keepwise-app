import type { CapabilityManifest } from "../../contracts/capability";
import { ADULT_FILTER_TEST_ENABLED } from "./logic/sites";

/** KW162 browser set-up check and KW163 home network check (rev 4), delivered under KW029 filtering-provider connection. */
export const manifest = {
  id: "KW029",
  slug: "browser-check",
  title: "Browser set-up check",
  audience: ["adult"],
  jobToBeDone: ADULT_FILTER_TEST_ENABLED
    ? "See whether a family filter blocks Cloudflare’s published test sites in this browser, on this network, and compare home Wi-Fi with mobile data."
    : "See whether a family filter blocks Cloudflare’s published malware test site in this browser, on this network, and compare home Wi-Fi with mobile data.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Loads Cloudflare's malware test image (and its adult-content test image only if ADULT_FILTER_TEST_ENABLED) in this browser, with a KeepWise control image, a neutral Wikimedia Commons image and a server-side reachability reference, and reads only whether each loaded.",
  limitations: [
    "It reads this browser on this network only. Other browsers, apps, devices and networks are not checked.",
    ADULT_FILTER_TEST_ENABLED
      ? "Filters that use their own block lists, as many broadband and mobile network filters do, may not block Cloudflare’s test sites even when they’re on."
      : "Filters that use their own block lists, as many broadband and mobile network filters do, may not block Cloudflare’s test site even when they’re on.",
    "A browser’s own secure DNS, a VPN or iCloud Private Relay can change what this browser sees compared with other apps.",
    "The home network check is an inference from two runs. It doesn’t read router or phone settings.",
    "Real-device evidence (filter on, filter off, broken connection) is pending, so this stays a preview.",
  ],
  sourceIds: ["browser-check-cloudflare-families", "browser-check-cloudflare-router", "browser-check-cloudflare-android", "browser-check-cloudflare-ios"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  searchTerms: ["filter", "family filter", "DNS", "router", "1.1.1.1 for Families", "blocked", "Wi-Fi", "mobile data"],
} satisfies CapabilityManifest;
