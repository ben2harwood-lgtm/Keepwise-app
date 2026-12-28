import type { approved } from "../household/copy";

/**
 * The member side menu from the dashboard Ben approved on 20 December (placement plan, 22 Dec 2026).
 * Pure, so the rules that keep it quiet are tested without a browser:
 * - only what is open shows: an item needs its page served, its approval group open and, for a capability, the capability open;
 * - a section with nothing in it for this family is hidden, and nothing says "coming soon".
 * Every visible word here is in content/claims/register.json (owner KW-352/menu, CLM-3956 to CLM-3959,
 * CLM-3978, CLM-422-950 and CLM-422-951).
 */
export type ApprovalGroup = Parameters<typeof approved>[0];
/** What the household map must hold before an item shows: a child on the map, or any map at all. */
export type MenuNeeds = "child" | "map";
export type MenuItem = {
  id: string;
  label: string;
  href: string;
  /** Shown only while this approval group is open. */
  group?: ApprovalGroup;
  /** A capability slug (features/<slug>). Shown only while that capability is open to members. */
  feature?: string;
  needs?: MenuNeeds;
};
export type MenuSectionId = "family" | "learn" | "check" | "reviews";
export type MenuSection = { id: MenuSectionId; title: string; items: MenuItem[] };
export type Menu = { top: MenuItem[]; today: MenuItem | null; sections: MenuSection[] };

export const MENU_WORDS = {
  label: "Family dashboard",
  button: "Dashboard menu",
  close: "Close the menu",
} as const;

const HOUSEHOLD = "/library/household";
/** The capability page a member opens, as app/library/x/[feature] serves it. */
export const capabilityHref = (slug: string) => `/library/x/${slug}`;

/** Something's happened sits once, at the top beside Your account, only while it is open (not again under Check). */
export const HAPPENED: MenuItem = { id: "happened", label: "Something’s happened", href: capabilityHref("something-happened"), feature: "something-happened" };
export const ACCOUNT: MenuItem = { id: "account", label: "Your account", href: "/account" };
export const TODAY: MenuItem = { id: "today", label: "Today", href: "/library" };

export const MENU_SECTIONS: readonly MenuSection[] = [
  { id: "family", title: "My family", items: [
    { id: "times", label: "Phone times", href: HOUSEHOLD + "#routines", group: "times", needs: "child" },
    { id: "code", label: "Family code word", href: "/code-word" },
    // The carer brief only. It opens with w3-carer, without the two-homes page.
    { id: "rules", label: "Our rules on paper", href: HOUSEHOLD + "#carer-brief", group: "w3-carer", needs: "child" },
    { id: "copy", label: "Keep a copy of your plan", href: HOUSEHOLD + "#keep-a-copy" },
  ] },
  { id: "learn", title: "Learn", items: [
    { id: "courses", label: "Parent courses", href: "/library/courses" },
    // Each only while its page is served: the family course is off the launch list, the academy opens address by address.
    // The names are the two pages' own titles (lib/course/sessions.ts COURSE_TITLE, app/library/academy/page.tsx).
    { id: "familycourse", label: "AI, Fakes & What to Trust", href: "/course" },
    { id: "academy", label: "Academy", href: "/library/academy" },
    { id: "talk", label: "Practise a conversation", href: "/library/practice" },
    { id: "guides", label: "App, device and console guides", href: "/library/platforms" },
    // In Guides (placement plan), built by the AI, monitoring and clean-up guides thread (guides.bundle, KW309, KW315).
    // Each shows only while its capability is open in this build.
    { id: "aiapps", label: "AI apps compared", href: capabilityHref("ai-apps-compared"), feature: "ai-apps-compared" },
    { id: "monitor", label: "Honest guide to monitoring apps", href: capabilityHref("monitoring-apps"), feature: "monitoring-apps" },
  ] },
  { id: "check", title: "Check", items: [
    { id: "official", label: "Find official help", href: "/emergency" },
    // Opens the dashboard's Find a guide or tool row, already open (components/household/FindRow.tsx). Words: CLM-3976.
    { id: "find", label: "Find a guide or tool", href: "/library#find-a-guide", group: "search", needs: "map" },
    // Built by the AI, monitoring and clean-up guides thread (guides.bundle, KW312), as features/clean-up-whats-public.
    { id: "clean", label: "Clean up what’s public", href: capabilityHref("clean-up-whats-public"), feature: "clean-up-whats-public" },
  ] },
  { id: "reviews", title: "Reviews", items: [
    { id: "checkin", label: "Family check-in", href: HOUSEHOLD + "#check-in", needs: "map" },
    { id: "changed", label: "Family updates", href: "/library/whats-changing" },
  ] },
];

/**
 * Step-by-step programmes left the menu (placement plan: "One link under the courses, and search finds them"). With the
 * menu group open, /library/courses shows this one link under the course list.
 */
export const PROGRAMMES_LINK = { label: "Step-by-step programmes", href: "/library/programmes" } as const;

/** What the server knows: which pages are served, which approval groups and which capabilities are open. */
export type MenuSwitches = {
  served: (href: string) => boolean;
  approved: (group: ApprovalGroup) => boolean;
  featureOpen: (slug: string) => boolean;
};

export function itemOpen(item: MenuItem, on: MenuSwitches): boolean {
  if (!on.served(item.href)) return false;
  if (item.group && !on.approved(item.group)) return false;
  if (item.feature && !on.featureOpen(item.feature)) return false;
  return true;
}

/** Everything open to members, before the household is read. Empty sections are already gone. */
export function memberMenu(on: MenuSwitches): Menu {
  return {
    top: [HAPPENED, ACCOUNT].filter((item) => itemOpen(item, on)),
    today: itemOpen(TODAY, on) ? TODAY : null,
    sections: MENU_SECTIONS.map((section) => ({ ...section, items: section.items.filter((item) => itemOpen(item, on)) }))
      .filter((section) => section.items.length > 0),
  };
}

/** What this browser's household map says. Unknown until it has been read: then family-specific items wait. */
export type MenuHousehold = { known: boolean; map: boolean; child: boolean };

const fitsHome = (home: MenuHousehold) => (item: MenuItem) =>
  !item.needs || (home.known && (item.needs === "map" ? home.map : home.child));

export function forHousehold(menu: Menu, home: MenuHousehold): Menu {
  const fits = fitsHome(home);
  return {
    ...menu,
    sections: menu.sections.map((section) => ({ ...section, items: section.items.filter(fits) }))
      .filter((section) => section.items.length > 0),
  };
}

/**
 * Search results for this household, under the menu's own rule: a result that opens a menu item's place (Our rules on
 * paper, Phone times) is left out while the menu hides that item, because the place isn't on the page (no child on the
 * map: the household page would open at the top).
 */
export function searchForHousehold<T extends { href: string }>(entries: readonly T[], home: MenuHousehold): T[] {
  const fits = fitsHome(home);
  return entries.filter((entry) => ALL_MENU_ITEMS.every((item) => item.href !== entry.href || fits(item)));
}

/** The page an item opens, for aria-current. Items that open part of a page (a #fragment) are never "the current page". */
export function currentItem(href: string, pathname: string): boolean {
  if (href.includes("#")) return false;
  const path = href.split("?", 1)[0].replace(/\/+$/, "") || "/";
  return path === (pathname.replace(/\/+$/, "") || "/");
}

/** Every item the menu could ever show, for tests and the claims check. */
export const ALL_MENU_ITEMS: readonly MenuItem[] = [HAPPENED, ACCOUNT, TODAY, ...MENU_SECTIONS.flatMap((s) => s.items)];
