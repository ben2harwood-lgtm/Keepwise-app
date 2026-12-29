/**
 * The published test sites the browser set-up check loads. Cloudflare lists both on its 1.1.1.1 set-up page:
 * with 1.1.1.1 for Families switched on, its resolver answers 0.0.0.0 for them, so a browser using that
 * resolver can't reach them. Without the filter they serve a small Cloudflare test page and its images.
 */
export const SOURCES_LAST_CHECKED = "2026-12-28";

/** Each page the check's words rest on, with its record in content/sources/browser-check/. */
export const SOURCES = {
  setup: { id: "browser-check-cloudflare-families", url: "https://developers.cloudflare.com/1.1.1.1/setup/", label: "Cloudflare’s 1.1.1.1 for Families set-up page" },
  router: { id: "browser-check-cloudflare-router", url: "https://developers.cloudflare.com/1.1.1.1/setup/router/", label: "Cloudflare’s router set-up page" },
  android: { id: "browser-check-cloudflare-android", url: "https://developers.cloudflare.com/1.1.1.1/setup/android/", label: "Cloudflare’s Android set-up page" },
  ios: { id: "browser-check-cloudflare-ios", url: "https://developers.cloudflare.com/1.1.1.1/setup/ios/", label: "Cloudflare’s iPhone and iPad set-up page" },
} as const;

export const SETUP_SOURCE = SOURCES.setup;

export const CATEGORIES = ["malware", "adult"] as const;
export type Category = (typeof CATEGORIES)[number];

/**
 * BEN DECISION (21 Dec tools review): may a member page load Cloudflare's adult-content test site
 * (nudity.testcategory.com) to check a family filter? It serves a Cloudflare logo, not adult content, but the
 * address and the wording sit next to the pornography topic. Off until Ben decides. While false:
 * the browser never loads that site (the loader refuses it), KeepWise's server never fetches it, the page never
 * names it, and the check reads the malware test site only, which both Cloudflare family filters block.
 * Before switching it on: Ben's decision, its wording registered, and next.config.mjs's image list given the
 * adult test image again (tests/security-headers.test.ts holds the two together).
 */
export const ADULT_FILTER_TEST_ENABLED: boolean = false;

/** The test sites a run actually loads. */
export const ACTIVE_CATEGORIES: readonly Category[] = ADULT_FILTER_TEST_ENABLED ? CATEGORIES : ["malware"];

export const TEST_SITES = {
  malware: {
    url: "https://malware.testcategory.com/static/gateway-logo.svg",
    label: "Cloudflare’s malware test site",
  },
  adult: {
    url: "https://nudity.testcategory.com/static/gateway-logo.svg",
    label: "Cloudflare’s adult-content test site",
  },
} as const satisfies Record<Category, { readonly url: string; readonly label: string }>;

/**
 * A neutral image on another site, which no family filter or ad-blocker is expected to block. If it doesn't load,
 * something in this browser or network blocks images from other sites, so a failed test image proves nothing.
 */
export const OTHER_SITE_CONTROL = {
  url: "https://upload.wikimedia.org/wikipedia/commons/8/84/Example.svg",
  label: "Wikimedia Commons",
} as const;

/** Which filter the adult says they set up, and what a working one blocks (of the sites a run loads). */
export const EXPECTATIONS = {
  "cloudflare-family": {
    label: "Cloudflare 1.1.1.1 for Families: malware and adult content (1.1.1.3)",
    blocks: ["malware", "adult"],
  },
  "cloudflare-security": {
    label: "Cloudflare 1.1.1.1 for Families: malware and phishing (1.1.1.2)",
    blocks: ["malware"],
  },
  other: {
    label: "Another filter, or I’m not sure",
    blocks: null,
  },
} as const satisfies Record<string, { label: string; blocks: readonly Category[] | null }>;
export type Expectation = keyof typeof EXPECTATIONS;

export const NETWORKS = {
  "home-wifi": "Home Wi-Fi",
  "mobile-data": "Mobile data",
  "other-wifi": "Another Wi-Fi network",
  unsure: "Not sure",
} as const;
export type NetworkLabel = keyof typeof NETWORKS;

/** Timing budget for one image load. A filter's 0.0.0.0 answer fails at once; a slow failure says nothing. */
export const PROBE_BUDGET = {
  /** A failure later than this is not read as a filter block. Simulated blocks failed in 1 to 12 ms; real-device
   * runs must confirm this limit before release. */
  fastFailureMs: 1_000,
  /** Give up on one load after this long. */
  timeoutMs: 8_000,
  /** Each test site is tried this many times; every attempt must agree. */
  attempts: 2,
  /** Pause between tries, so one brief network hiccup can't fail both. */
  pauseMs: 500,
} as const;
