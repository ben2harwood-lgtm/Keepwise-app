import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Astra A10 J01-12 (26 Dec): GOV.UK's list still shows a wrong Wales number, so the recovery map's support panel puts
// Wales first with its own number and links each nation's service directly.
const ui = readFileSync("features/recovery-map/ui/editors.tsx", "utf8");
const panel = ui.slice(ui.indexOf("{support ? <div>"), ui.indexOf("Return to access map"));

describe("Recovery map support panel", () => {
  it("lists Wales first, with Live Fear Free's number", () => {
    const items = [...panel.matchAll(/<li><a href="([^"]+)"[^>]*>([^<]+)<\/a><\/li>/g)].map((m) => [m[1], m[2]]);
    expect(items[0]).toEqual(["https://www.gov.wales/live-fear-free/contact-live-fear-free", "Wales — Live Fear Free, 0808 80 10 800, free, 24 hours"]);
    expect(items.map((i) => i[1])).toEqual([
      "Wales — Live Fear Free, 0808 80 10 800, free, 24 hours",
      "England, for women: 0808 2000 247",
      "England, for anyone, including men: Victim Support, 0808 168 9111",
      "Scotland, for anyone: 0800 027 1234",
      "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
    ]);
  });
  it("no longer links GOV.UK's list with the wrong Wales number", () => {
    expect(panel).not.toContain("gov.uk/guidance/domestic-abuse-how-to-get-help");
    expect(panel).toContain('href="/emergency"');
  });
});
