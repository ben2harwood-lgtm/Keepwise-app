import type { SiteOutcome } from "./classify";
import { ACTIVE_CATEGORIES, type Category } from "./sites";
import type { SavedRun } from "./history";

export type Pattern = "both-filtered" | "home-only" | "mobile-only" | "neither";

export type NetworkComparison =
  | { readonly kind: "needs-run"; readonly missing: readonly ("home-wifi" | "mobile-data")[] }
  | { readonly kind: "needs-clear-result"; readonly category: Category }
  | {
      readonly kind: Pattern;
      readonly category: Category;
      /** The other test site's pattern, when it was read clearly on both networks and differs. */
      readonly otherCategory: { readonly category: Category; readonly kind: Pattern } | null;
      readonly home: SavedRun;
      readonly mobile: SavedRun;
    };

/** The latest saved run for a network, from this browser only. */
function latest(runs: readonly SavedRun[], network: SavedRun["network"]): SavedRun | undefined {
  return runs
    .filter((run) => run.network === network)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
}

/** Read clearly: blocked or reached. A site that couldn't be read, or wasn't loaded at all, never counts. */
const clear = (outcome: SiteOutcome): outcome is "blocked" | "reached" => outcome === "blocked" || outcome === "reached";

/**
 * Compare the latest home Wi-Fi run with the latest mobile data run in this browser. Malware is compared first,
 * because both Cloudflare filters block it; the adult-content site (only when that test is switched on) is used when
 * malware couldn't be read on both.
 * The result is an inference about where filtering happens, never an observation of the router or phone settings.
 */
export function compareNetworks(runs: readonly SavedRun[], active: readonly Category[] = ACTIVE_CATEGORIES): NetworkComparison {
  const home = latest(runs, "home-wifi");
  const mobile = latest(runs, "mobile-data");
  if (!home || !mobile) {
    return { kind: "needs-run", missing: [!home && "home-wifi", !mobile && "mobile-data"].filter(Boolean) as ("home-wifi" | "mobile-data")[] };
  }
  const category = active.find((name) => clear(home.sites[name]) && clear(mobile.sites[name]));
  if (!category) return { kind: "needs-clear-result", category: "malware" };
  const pattern = (name: Category): Pattern => {
    const atHome = home.sites[name] === "blocked";
    const onMobile = mobile.sites[name] === "blocked";
    return atHome && onMobile ? "both-filtered" : atHome ? "home-only" : onMobile ? "mobile-only" : "neither";
  };
  const kind = pattern(category);
  // The other site is compared only while it is switched on.
  const other = active.find((name) => name !== category);
  const otherKind = other && clear(home.sites[other]) && clear(mobile.sites[other]) ? pattern(other) : null;
  return { kind, category, home, mobile, otherCategory: other && otherKind && otherKind !== kind ? { category: other, kind: otherKind } : null };
}
