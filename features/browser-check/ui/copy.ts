import type { CheckDecision, Headline, SiteReason } from "../logic/classify";
import type { NetworkComparison, Pattern } from "../logic/compare";
import type { SavedRun } from "../logic/history";
import { NETWORKS, TEST_SITES, type Category, type Expectation, type NetworkLabel } from "../logic/sites";

export const CHECK_NAME = "the browser set-up check";

export const headlines: Record<Headline, string> = {
  "block-observed": "Block observed in this browser on this network",
  "expected-block-absent": "Expected block absent",
  "no-block-observed": "No block observed for Cloudflare's test sites",
  "could-not-verify": "Couldn't verify",
};

export const siteNames: Record<Category, string> = {
  malware: TEST_SITES.malware.label,
  adult: TEST_SITES.adult.label,
};

export const reasons: Record<Exclude<SiteReason, "reached" | "fast-failure-with-reference">, string> = {
  offline: "This browser said it was offline, so a failed load tells us nothing.",
  "control-failed": "A small image from KeepWise didn't load either, so the connection may be the problem.",
  "slow-failure": "The load failed slowly. A filter's block usually fails at once, so this could be an ordinary network problem.",
  "timed-out": "The load didn't finish in time, which could be an ordinary network problem.",
  inconsistent: "The tries disagreed: it loaded once and failed once.",
  "reference-down": "KeepWise's server couldn't reach the test site either, so it may be down for everyone.",
  "reference-unknown": "KeepWise's server couldn't confirm the test site was up, so an outage can't be ruled out.",
  "not-run": "This part of the check didn't run.",
};

export function siteObservation(category: Category, decision: CheckDecision): string | null {
  const site = decision.sites[category];
  if (site.outcome === "reached") return `${siteNames[category]}: loaded. Nothing blocked it in this browser on this network.`;
  if (site.outcome === "blocked") {
    return `${siteNames[category]}: blocked. This browser couldn't reach it, while KeepWise's own image loaded and KeepWise's server could reach the test site.`;
  }
  return null;
}

export function unreadSites(decision: CheckDecision): string[] {
  return (Object.keys(decision.sites) as Category[]).flatMap((category) => {
    const site = decision.sites[category];
    return site.outcome === "could-not-verify" && site.reason in reasons
      ? [`${siteNames[category]}: ${reasons[site.reason as keyof typeof reasons]}`]
      : [];
  });
}

export const filterAddresses: Record<Exclude<Expectation, "other">, string> = {
  "cloudflare-family": "1.1.1.3 and 1.0.0.3",
  "cloudflare-security": "1.1.1.2 and 1.0.0.2",
};

/** How a network label reads mid-sentence ("loaded by Safari on home Wi-Fi"). */
export const networkPhrase: Record<NetworkLabel, string> = {
  "home-wifi": "home Wi-Fi",
  "mobile-data": "mobile data",
  "other-wifi": "another Wi-Fi network",
  unsure: "a network you weren't sure of",
};

export const unknownText =
  "Other browsers and apps on this device, other devices and other networks weren't checked. A filter that uses its own block list, as many broadband and mobile network filters do, may not block Cloudflare's test sites even when it's on.";

export function dated(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(iso));
}

export function runSummary(run: SavedRun): string {
  return `${NETWORKS[run.network]}, ${run.browser}, ${dated(run.at)}: ${headlines[run.headline]}`;
}

const patternText: Record<Pattern, { title: string; body: string }> = {
  "both-filtered": {
    title: "blocked on home Wi-Fi and on mobile data",
    body: "The filter is probably set on this phone itself, so it goes with the phone. It's also possible that both networks filter.",
  },
  "home-only": {
    title: "blocked on home Wi-Fi only",
    body: "Your router or broadband is probably doing the filtering. On mobile data, this phone reached it. To cover mobile data too, set the filter on the phone (see \"Set the filter up\").",
  },
  "mobile-only": {
    title: "blocked on mobile data only",
    body: "Your mobile network, or a phone setting that only applies to mobile data, is probably doing it. On home Wi-Fi, this phone reached it.",
  },
  neither: {
    title: "not blocked on either network",
    body: "If you use a different filter, check it in its own app or account page.",
  },
};

const shortPattern: Record<Pattern, string> = {
  "both-filtered": "blocked on both networks",
  "home-only": "blocked on home Wi-Fi only",
  "mobile-only": "blocked on mobile data only",
  neither: "not blocked on either network",
};

/** Every claim names the test site it compares, so one site's result is never stated as the whole filter's. */
export function comparisonText(comparison: NetworkComparison): { title: string; body: string } {
  switch (comparison.kind) {
    case "needs-run":
      return {
        title: "Run it on both networks to compare",
        body: `Still to do in this browser: ${comparison.missing.map((network) => networkPhrase[network]).join(" and ")}.`,
      };
    case "needs-clear-result":
      return {
        title: "One run couldn't be read clearly",
        body: "Run the check again on the network whose result reads \"Couldn't verify\".",
      };
    default: {
      const text = patternText[comparison.kind];
      const other = comparison.otherCategory
        ? ` ${siteNames[comparison.otherCategory.category]} gave a different result: ${shortPattern[comparison.otherCategory.kind]}.`
        : "";
      return { title: `${siteNames[comparison.category]}: ${text.title}`, body: `${text.body}${other}` };
    }
  }
}
