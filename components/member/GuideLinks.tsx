import React from "react";
import Link from "next/link";
import { MENU_SECTIONS, itemOpen } from "../../lib/member/menu";
import { approved } from "../../lib/household/copy";
import { servedPath } from "../../lib/release";
import { getCapability } from "../../features/_shell";

/** The two guides the menu lists under App, device and console guides (lib/member/menu.ts, items aiapps and monitor). */
export const GUIDE_LINK_IDS = ["aiapps", "monitor"] as const;

/**
 * AI apps compared and the honest guide to monitoring apps, as two links at the top of /library/platforms. Guarded as
 * the menu guards them: only with the menu group open (their words are the menu's), and each only while its page is
 * served and its capability is open. Nothing open: nothing shows, and the page is as before.
 */
export function GuideLinks() {
  if (!approved("menu")) return null;
  const on = { served: (href: string) => !!servedPath(href), approved, featureOpen: (slug: string) => !!getCapability(slug, false) };
  const items = MENU_SECTIONS.flatMap((section) => section.items)
    .filter((item) => (GUIDE_LINK_IDS as readonly string[]).includes(item.id) && itemOpen(item, on));
  if (!items.length) return null;
  return <ul data-guide-links style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem 1.5rem", listStyle: "none", padding: 0, margin: "0 0 1.5rem" }}>
    {items.map((item) => <li key={item.id}><Link prefetch={false} href={item.href}>{item.label}</Link></li>)}
  </ul>;
}
