/**
 * Astra final-29-dec, the older-pack lines (dashboard-fixes-part-extra.md) and shared words A and B (SETTLED 29 Dec).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANDLINE } from "../../lib/free-tools/code-word-fixes";

const read = (path: string) => readFileSync(path, "utf8");

describe("shared words A: the landline line covers every call except 999", () => {
  it("names relatives and any non-emergency number, and never delays 999", () => {
    expect(LANDLINE).toContain("If you call your bank, a relative or any non-emergency number on the landline they rang");
    expect(LANDLINE).toContain("not the person the caller said they were");
    expect(LANDLINE.endsWith("Never wait to call 999.")).toBe(true);
  });
  it("comes before the call back in the relative's view (roll-90 Q01 J01-1)", () => {
    const view = read("components/household/RelativeView.tsx");
    expect(view.indexOf("Check the line first.")).toBeLessThan(view.indexOf("Call back on a number you already know."));
  });
  it("puts the corrected code word page's 101 after the call back (roll-53 Q02 J01-2)", () => {
    const page = read("app/code-word/page.tsx");
    expect(page.indexOf("{FIX.ON_A_CALL.callBack}")).toBeLessThan(page.indexOf("{FIX.STILL_101}"));
  });
});

describe("shared words B: the Northern Ireland number after each practice card's 101", () => {
  it("follows the 101 in CLM-499-500, 499-538 and 499-541", () => {
    const cards = read("lib/member/data/conversations.json");
    const claims = (JSON.parse(read("content/claims/register.json")) as { claims: { id: string; wording: string }[] }).claims;
    for (const id of ["CLM-499-500", "CLM-499-538", "CLM-499-541"]) {
      const wording = claims.find((c) => c.id === id)!.wording;
      expect(wording.endsWith("In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 instead of 101."), id).toBe(true);
      expect(cards, id).toContain(wording);
    }
  });
});

describe("older-pack code fixes", () => {
  it("clears network and DNS answers when a planner model changes (roll-78 Q02 J01-2)", () => {
    expect(read("features/compatibility-planner/ui/planner.tsx"))
      .toContain('change({ model, version: "unknown", profile: "unknown", network: "unknown", router: "unknown" })');
  });
  it("gives the recovery map's editors a new key once the map is removed (roll-84 Q03 J01-1)", () => {
    const screen = read("features/recovery-map/ui/screen.tsx");
    expect(screen).toContain("if (ok) setCleared((n) => n + 1)");
    expect(screen).toContain("`own-${cleared}`");
  });
  it("puts self-harm help before the 101 line in the AI companion tool (roll-84 Q01 J01-1)", () => {
    const ui = read("features/ai-companion-boundaries/ui/index.tsx");
    expect(ui.indexOf("TOOL_SAFETY_LINES.SELF_HARM")).toBeLessThan(ui.indexOf("TOOL_SAFETY_LINES.POLICE"));
  });
});

describe("trip location steps use shared item 1 (SETTLED C) word for word, with the abuse numbers", () => {
  it("asks the watched question, gives the numbers, then starts the change with Otherwise, if safe", () => {
    const src = read("lib/programmes/catalogue.ts");
    const C = "Could a call or change alert someone you fear? Stop here. Get help privately before non-emergency calls, blocking or changes.";
    const numbers = "England, for women: 0808 2000 247. England, for anyone, including men: Victim Support, 0808 168 9111. Scotland, for anyone: 0800 027 1234. Wales, for anyone: 0808 80 10 800. Northern Ireland, for anyone aged 18 or over: 0808 802 1414. If you’re under 19: Childline, 0800 1111.";
    expect(src).not.toContain("If changing it could put someone at risk");
    expect(src.split(C)).toHaveLength(3);
    expect(src.split(numbers)).toHaveLength(3);
    const after = src.indexOf("Otherwise, if safe, on the day you get home, turn off any trip-only location sharing. Don’t wait for this date.");
    expect(after).toBeGreaterThan(src.lastIndexOf(numbers));
  });
});

describe("the code word page follows the SETTLED order: D, C, A, then the bank", () => {
  it("puts the watching question before the landline line", () => {
    const page = read("app/code-word/page.tsx");
    const at = (s: string) => page.indexOf(s);
    expect(at("{FIX.EMERGENCY.now}")).toBeLessThan(at("<p>{FIX.WATCHING}</p>"));
    expect(at("<p>{FIX.WATCHING}</p>")).toBeLessThan(at("{FIX.ON_A_CALL.now} {LANDLINE}"));
    expect(at("{FIX.ON_A_CALL.now} {LANDLINE}")).toBeLessThan(at("{FIX.OTHERWISE} {BANK}"));
  });
});
