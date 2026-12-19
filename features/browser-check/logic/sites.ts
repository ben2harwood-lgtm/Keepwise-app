/**
 * The published test sites the browser set-up check loads. Cloudflare lists both on its 1.1.1.1 set-up page:
 * with 1.1.1.1 for Families switched on, its resolver answers 0.0.0.0 for them, so a browser using that
 * resolver can't reach them. Without the filter they serve a small Cloudflare test page and its images.
 */
export const SOURCES_LAST_CHECKED = "2026-12-07";

export const SETUP_SOURCE = {
  url: "https://developers.cloudflare.com/1.1.1.1/setup/",
  claim: "Test addresses for 1.1.1.1 for Families, the filter addresses and the 0.0.0.0 block answer",
} as const;

export const CATEGORIES = ["malware", "adult"] as const;
export type Category = (typeof CATEGORIES)[number];

export const TEST_SITES = {
  malware: {
    url: "https://malware.testcategory.com/static/gateway-logo.svg",
    label: "Cloudflare's malware test site",
  },
  adult: {
    url: "https://nudity.testcategory.com/static/gateway-logo.svg",
    label: "Cloudflare's adult-content test site",
  },
} as const satisfies Record<Category, { readonly url: string; readonly label: string }>;

/**
 * A neutral image on another KeepWise domain (keepwise.online), which no family filter or ad-blocker is expected to
 * block. If a filter blocks every keepwise* domain, this fails and the check reads "Couldn't verify", never a block. If it doesn't load,
 * something in this browser or network blocks images from other sites, so a failed test image proves nothing.
 */
export const OTHER_SITE_CONTROL = {
  url: "https://check.keepwise.online/control.svg",
  label: "KeepWise's check address, keepwise.online",
} as const;

/** Which filter the adult says they set up, and what a working one blocks. */
export const EXPECTATIONS = {
  "cloudflare-family": {
    label: "Cloudflare 1.1.1.1 for Families: malware and adult content (1.1.1.3)",
    blocks: ["malware", "adult"],
  },
  "cloudflare-security": {
    label: "Cloudflare 1.1.1.1 for Families: malware only (1.1.1.2)",
    blocks: ["malware"],
  },
  other: {
    label: "Another filter, or I'm not sure",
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
