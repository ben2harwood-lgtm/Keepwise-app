import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Glance } from "../../components/household/HouseholdGlance";
import { FIND_ID, FIND_WORDS } from "../../components/household/FindRow";
import { loadSearchIndex } from "../../features/library-search/index-source";
import { manifest } from "../../features/library-search/manifest";
import { startMap, updatePerson } from "../../lib/household/state";
import { ALL_MENU_ITEMS } from "../../lib/member/menu";
import { claims } from "../../content/claims/register.json";

const day = "2026-12-22";
const map = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("Find a guide or tool on the dashboard (group search)", () => {
  afterEach(() => vi.unstubAllEnvs());
  const render = (copy: string) => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", copy);
    return renderToStaticMarkup(<Glance map={map} viewer={null} today={day} search={loadSearchIndex([manifest])} />);
  };

  it("stays off while its group is closed, as in this build", () => {
    expect(render("dashboard,times,child")).not.toContain(FIND_WORDS.label);
  });

  it("is one row under the picture tiles once its group opens, a button that opens the search in place", () => {
    const html = render("dashboard,times,child,search");
    expect(text(html).match(/Find a guide or tool/g)).toHaveLength(1);
    expect(html).toContain(`id="${FIND_ID}"`);
    expect(html).toMatch(/role="search"/);
    expect(html).toMatch(/<button type="button"[^>]*aria-expanded="false"/);
    const words = text(html);
    expect(words.indexOf(FIND_WORDS.label)).toBeGreaterThan(words.indexOf("Guides"));
    expect(words.indexOf(FIND_WORDS.label)).toBeLessThan(words.indexOf("Your household"));
  });

  it("is opened by the menu item under Check, in the same group, and its words are one pending row", () => {
    const item = ALL_MENU_ITEMS.find((i) => i.id === "find")!;
    expect(item).toMatchObject({ label: FIND_WORDS.label, href: `/library#${FIND_ID}`, group: "search" });
    const row = claims.find((c) => c.id === "CLM-3976")!;
    expect(row).toMatchObject({ wording: FIND_WORDS.label, owner: "KW-352/search", status: "pending-ben" });
  });
});
