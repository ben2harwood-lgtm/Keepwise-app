import { describe, expect, it } from "vitest";
import { DESIGN_CHANGES, EVENING_FOOT_LINKS_NOT_IN_MENU } from "../../lib/household/design-changes";
import { ALL_MENU_ITEMS } from "../../lib/member/menu";

/**
 * eveningBesideTimes drops the foot list of links on Today because the menu holds them (After Astra). Four of them
 * (your plan, set-up steps, printable pack, household tools) have no place in the menu yet, so the switch must stay off
 * until each has one.
 */
describe("eveningBesideTimes and the foot links", () => {
  const inMenu = new Set(ALL_MENU_ITEMS.map(({ href }) => href.split("#", 1)[0]));
  const missing = EVENING_FOOT_LINKS_NOT_IN_MENU.filter((href) => !inMenu.has(href));

  it("names the four foot links the menu must hold first", () => {
    expect([...EVENING_FOOT_LINKS_NOT_IN_MENU]).toEqual(["/plan", "/library/first-phone", "/library/first-phone/pack", "/library/tools"]);
  });

  it("stays off while any of them is missing from the menu", () => {
    if (DESIGN_CHANGES.eveningBesideTimes) expect(missing, "give these a place in the menu before eveningBesideTimes opens").toEqual([]);
    else expect(DESIGN_CHANGES.eveningBesideTimes).toBe(false);
  });
});
