import type { CheckDecision, Headline, SiteReason } from "../logic/classify";
import type { NetworkComparison, Pattern } from "../logic/compare";
import type { SavedRun } from "../logic/history";
import { ADULT_FILTER_TEST_ENABLED, EXPECTATIONS, NETWORKS, TEST_SITES, type Category, type Expectation, type NetworkLabel } from "../logic/sites";

export const CHECK_NAME = "the browser set-up check";

export const headlines: Record<Headline, string> = {
  "block-observed": "Possible block in this browser on this network",
  "expected-block-absent": "Expected block absent",
  "no-block-observed": ADULT_FILTER_TEST_ENABLED ? "No block observed for Cloudflare’s test sites" : "No block observed for Cloudflare’s test site",
  "could-not-verify": "Couldn’t verify",
};

/** Said wherever a run's result shows, when the adult chose an adult-content filter but that test is switched off (Astra roll-109 Q03 J01-5). */
export const ADULT_NOT_CHECKED = "Adult-content filtering was not checked.";
export function adultUnchecked(expectation: Expectation): boolean {
  const blocks: readonly Category[] | null = EXPECTATIONS[expectation].blocks;
  return !ADULT_FILTER_TEST_ENABLED && !!blocks?.includes("adult");
}

export const siteNames: Record<Category, string> = {
  malware: TEST_SITES.malware.label,
  adult: TEST_SITES.adult.label,
};

export const reasons: Record<Exclude<SiteReason, "reached" | "reached-once" | "fast-failure-with-reference" | "not-checked">, string> = {
  offline: "This browser said it was offline, so a failed load tells us nothing.",
  "control-failed": "A small image from KeepWise didn’t load either, so the connection may be the problem.",
  "other-site-control-failed": "A neutral image from Wikimedia Commons didn’t load either, so something in this browser or on this network (such as an extension, an ad-blocker or a work or school network) may be stopping images from other sites.",
  "slow-failure": "The load failed slowly, so this could be an ordinary network problem.",
  "timed-out": "The load didn’t finish in time, which could be an ordinary network problem.",
  "reference-down": "KeepWise’s server couldn’t reach the test site either, so it may be down for everyone.",
  "reference-unknown": "KeepWise’s server couldn’t confirm the test site was up, so an outage can’t be ruled out.",
  "not-run": "This part of the check didn’t run.",
};

export function siteObservation(category: Category, decision: CheckDecision): string | null {
  const site = decision.sites[category];
  if (site.reason === "reached-once") {
    return `${siteNames[category]}: loaded on one try and failed on the other, so the results don’t agree. One possible cause is a second DNS address that doesn’t filter, so check every DNS address that is set.`;
  }
  if (site.outcome === "reached") return `${siteNames[category]}: loaded. Nothing blocked it in this browser on this network.`;
  if (site.outcome === "blocked") {
    return `${siteNames[category]}: possible block. The image failed at once in this browser, while KeepWise’s image and an image from another site loaded, and KeepWise’s server could reach the test site.`;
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

const listed = (names: string[]) => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** What to do next. Every statement names the sites it is about, so one site's block never stands for another's. */
export function nextSteps(decision: CheckDecision): string[] {
  const categories = Object.keys(decision.sites) as Category[];
  const named = (outcome: string) => categories.filter((category) => decision.sites[category].outcome === outcome).map((category) => siteNames[category]);
  const blocked = named("blocked");
  const reached = named("reached");
  const unread = unreadSites(decision);
  switch (decision.headline) {
    case "block-observed":
      return [
        `Possible block in this browser on this network: ${listed(blocked)}.`,
        ...reached.map((name) => `${name} loaded at least once here${decision.expectation === "cloudflare-security" && name === siteNames.adult ? " (a malware and phishing filter isn’t meant to block it)" : ""}.`),
        ...unread,
        "For clues about where the filter sits, run the check again on the other network (home network check, below).",
      ];
    case "expected-block-absent": {
      const addresses = decision.expectation === "other" ? null : filterAddresses[decision.expectation];
      return [
        ...(blocked.length ? [`Possible block here: ${listed(blocked)}. Loaded at least once: ${listed(reached)}.`] : []),
        "If you set the filter up in the last few minutes, wait a few minutes and run the check again.",
        ...(addresses ? [`If you typed in IPv4 DNS addresses, check they are ${addresses}.`] : []),
        "A browser’s own secure DNS setting, a VPN, or iCloud Private Relay in Safari can each go around a network filter. Check whether this browser uses one.",
      ];
    }
    case "no-block-observed":
      return [
        ADULT_FILTER_TEST_ENABLED
          ? "That doesn’t show your filter is off: it may use its own list, which might not include these test sites."
          : "That doesn’t show your filter is off: it may use its own list, which might not include this test site.",
        "Check the filter in its own app or account page.",
      ];
    case "could-not-verify":
      return [
        ...(blocked.length ? [`Possible block here: ${listed(blocked)}.`] : []),
        ...(reached.length ? [`Loaded at least once here: ${listed(reached)}.`] : []),
        ...unread,
        "Run the check again. If it keeps happening, try another network.",
      ];
  }
}

export const filterAddresses: Record<Exclude<Expectation, "other">, string> = {
  "cloudflare-family": "1.1.1.3 and 1.0.0.3",
  "cloudflare-security": "1.1.1.2 and 1.0.0.2",
};

/** How a network label reads mid-sentence ("checked by Safari on home Wi-Fi"). */
export const networkPhrase: Record<NetworkLabel, string> = {
  "home-wifi": "home Wi-Fi",
  "mobile-data": "mobile data",
  "other-wifi": "another Wi-Fi network",
  unsure: "a network you weren’t sure of",
};

export const unknownText = ADULT_FILTER_TEST_ENABLED
  ? "Other browsers and apps on this device, other devices and other networks weren’t checked. A filter that uses its own block list, as many broadband and mobile network filters do, may not block Cloudflare’s test sites even when it’s on. Blocking these test sites doesn’t mean every harmful or scam site is blocked. A browser extension, an ad-blocker, or a work or school network can also cause a block here."
  : "Other browsers and apps on this device, other devices and other networks weren’t checked. A filter that uses its own block list, as many broadband and mobile network filters do, may not block Cloudflare’s test site even when it’s on. Blocking this test site doesn’t mean every harmful or scam site is blocked. A browser extension, an ad-blocker, or a work or school network can also cause a block here.";

/** What the result card says was examined. */
export function examinedText(browser: string, network: NetworkLabel, at: string, filter: string): string {
  return ADULT_FILTER_TEST_ENABLED
    ? `Cloudflare’s malware and adult-content test sites, checked by ${browser} on ${networkPhrase[network]}, ${dated(at)}. Filter you said you set up: ${filter}.`
    : `Cloudflare’s malware test site, checked by ${browser} on ${networkPhrase[network]}, ${dated(at)}. Filter you said you set up: ${filter}.`;
}

/** A source check date, such as 28 December 2026. */
export function day(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function dated(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(iso));
}

export function runSummary(run: SavedRun): string {
  return `${NETWORKS[run.network]}, ${run.browser}, ${dated(run.at)}: ${headlines[run.headline]}${adultUnchecked(run.expectation) ? `. ${ADULT_NOT_CHECKED}` : ""}`;
}

const patternText: Record<Pattern, { title: string; body: string }> = {
  "both-filtered": {
    title: "possible block on home Wi-Fi and on mobile data",
    body: "If filtering caused these failures, it may be set on this device or in this browser, or both networks may filter. Other browsers and apps on this device weren’t checked.",
  },
  "home-only": {
    title: "possible block on home Wi-Fi only",
    body: "If filtering caused this failure, your router or broadband, or a setting on this device for your home Wi-Fi, may be doing it. On mobile data, this browser loaded it at least once. To filter on mobile data as well, set up a filter on this device (see “Set the filter up”).",
  },
  "mobile-only": {
    title: "possible block on mobile data only",
    body: "If filtering caused this failure, your mobile network, or a setting that only applies to mobile data, may be doing it. On home Wi-Fi, this browser loaded it at least once.",
  },
  neither: {
    title: "loaded at least once on both networks",
    body: "If you use a different filter, check it in its own app or account page.",
  },
};

const shortPattern: Record<Pattern, string> = {
  "both-filtered": "possible block on both networks",
  "home-only": "possible block on home Wi-Fi only",
  "mobile-only": "possible block on mobile data only",
  neither: "loaded at least once on both networks",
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
        title: "One run couldn’t be read clearly",
        body: "Run the check again on the network whose result reads “Couldn’t verify”.",
      };
    default: {
      const text = patternText[comparison.kind];
      const other = comparison.otherCategory
        ? ` ${siteNames[comparison.otherCategory.category]} gave a different result: ${shortPattern[comparison.otherCategory.kind]}.`
        : "";
      const when = ` Compared: home Wi-Fi run ${dated(comparison.home.at)} and mobile data run ${dated(comparison.mobile.at)}.`;
      return { title: `${siteNames[comparison.category]}: ${text.title}`, body: `${text.body}${other}${when}` };
    }
  }
}
