import { isFreeSiteOnly, servedPath } from "../../lib/release";
import { heldClaims } from "../../lib/held-claims";
import { availability, showStatus, type Availability } from "./product";

export { servedPath };

export type DisplayStatus = {
  status?: "now" | "member" | "planned";
  when?: string;
};

export type DisplayItem<T> = DisplayStatus & { item: T; href?: string };

type MarketingItem = Availability & { name?: string; what?: string; title?: string; line?: string };

/** A route can rule a feature out, never promote an unfinished one. Preview omits all status cues. */
function displayItem<T extends MarketingItem>(item: T, currentOnly: boolean): DisplayItem<T> | undefined {
  const freeOnly = isFreeSiteOnly();
  const labels = showStatus();
  if (freeOnly && item.access === "member") return;
  if (labels && heldClaims("marketing", item.name, item.what, item.title, item.line, item.when).length) {
    // Keep only the existing R1 roadmap label. No description, endorsement or link.
    if (item.status !== "planned" || item.name !== "Course: AI, Fakes and What to Trust" ||
        item.when !== availability.course.when) return;
    item = { ...item, what: undefined };
  }
  if (item.status === "planned") {
    if (freeOnly || currentOnly) return;
    return { item, status: labels ? "planned" : undefined, when: item.when };
  }

  // Preview may include a mock-up without a page. Public lists require a served destination.
  const destination = servedPath(item.access === "member" ? item.href ?? item.memberPath : item.href);
  if (!destination && labels) return;
  const status = item.access === "member" ? "member" : "now";
  return { item, status: labels ? status : undefined, href: item.href && destination };
}

export function displayItems<T extends Availability>(items: T[], currentOnly = false): DisplayItem<T>[] {
  return items.map(item => displayItem(item, currentOnly)).filter(item => item !== undefined);
}

/** Both membership summaries promise the printable pack. */
export function showMembershipToday(): boolean {
  return !!displayItem(availability.pack, true);
}
