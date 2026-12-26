import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Fixes = typeof import("../../lib/safety/line-fixes");
const fixes = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/line-fixes", async (original) => {
    const { LINE_FIXES, QUICK_EXIT_LINE, URGENT_LINE } = await original<Fixes>();
    return { URGENT_LINE, urgentLine: () => (held ? URGENT_LINE.signed : URGENT_LINE.text), QUICK_EXIT_LINE: { ...QUICK_EXIT_LINE, held }, LINE_FIXES: Object.fromEntries(Object.entries(LINE_FIXES).map(([id, line]) => [id, { ...line, held }])) };
  });
};
afterEach(() => { vi.doUnmock("../../lib/safety/line-fixes"); vi.resetModules(); });

describe("corrections to safety lines on the site", () => {
  it("shows a new line only once Ben has approved it", async () => {
    const { LINE_FIXES, QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    expect(unapproved([...Object.values(LINE_FIXES), QUICK_EXIT_LINE].filter((line) => !line.held).map((line) => line.text))).toEqual([]);
  });

  it("opens with a 999 line Ben has signed", async () => {
    const { URGENT_LINE, urgentLine } = await import("../../lib/safety/line-fixes");
    expect(unapproved([urgentLine(), URGENT_LINE.signed])).toEqual([]);
    const { default: Emergency } = await import("../../app/emergency/page");
    expect(parsePage(renderToStaticMarkup(<Emergency />)).text.replace(/\s+/g, " ")).toContain(URGENT_LINE.signed);
    const { default: FirstHour } = await import("../../app/first-hour/page");
    const page = parsePage(renderToStaticMarkup(<FirstHour />)).text.replace(/\s+/g, " ");
    expect(page.split(urgentLine())).toHaveLength(3);
    expect(page.includes(URGENT_LINE.text)).toBe(!URGENT_LINE.held);
  });

  it("keeps the words sent for the outside check", async () => {
    const { LINE_FIXES, QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    expect([...Object.values(LINE_FIXES), QUICK_EXIT_LINE].map((line) => line.text)).toMatchInlineSnapshot(`
      [
        "AI has added new forms of old harms, such as fake images of real people. The first steps stay the same: write down what happened, and get help from a trusted adult and the official services. Never screenshot, save or forward a nude or sexual image or video of anyone under 18, even as evidence.",
        "If it was stolen, or someone could get into it, call your bank on the number on your card or statement to freeze the cards and banking on the phone.",
        "The Quick exit button at the top of this page leaves this page at once, but it doesn’t clear your browser history or call log.",
      ]
    `);
  });

  it.each([true, false])("never says to keep evidence without the warning, once the fix is on (held: %s)", async (held) => {
    await fixes(held);
    const { LINE_FIXES } = await import("../../lib/safety/line-fixes");
    const { AREAS } = await import("../../lib/topics/areas");
    const { aiAge } = AREAS.find((area) => area.slug === "online-harms")!;
    expect(aiAge === LINE_FIXES.ONLINE_HARMS.text).toBe(!held);
    expect(aiAge.includes("keep the evidence")).toBe(held);
  });

  it.each([true, false])("puts the bank straight after locking a stolen phone (held: %s)", async (held) => {
    await fixes(held);
    const { LINE_FIXES } = await import("../../lib/safety/line-fixes");
    const { default: FirstHour } = await import("../../app/first-hour/page");
    const page = parsePage(renderToStaticMarkup(<FirstHour />)).text.replace(/\s+/g, " ");
    const bank = held ? "" : ` ${LINE_FIXES.STOLEN_PHONE_BANK.text}`;
    expect(page).toContain(`mark the phone as lost.${bank} Call your mobile network`);
    expect(page.includes(LINE_FIXES.STOLEN_PHONE_BANK.text)).toBe(!held);
  });

  it.each([
    { held: true, app: "1", to: "https://www.bbc.co.uk/weather", display: "" },
    { held: false, app: "1", to: "/", display: "none" },
    { held: false, app: undefined, to: "https://www.bbc.co.uk/weather", display: "none" },
  ])("leaves the sharing page the way its line says (held: $held, app: $app)", async ({ held, app, to, display }) => {
    await fixes(held);
    const { QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    const { HelpIfWorried, QuickExit } = await import("../../components/sync/HelpIfWorried");
    const words = parsePage(renderToStaticMarkup(<HelpIfWorried />)).text;
    expect(words.includes(QUICK_EXIT_LINE.text)).toBe(!held);
    expect(words.includes("opens a weather page at once")).toBe(held);

    const replace = vi.fn(), setTimeout = vi.fn();
    const documentElement = { dataset: { app }, style: { display: "" } };
    vi.stubGlobal("document", { documentElement });
    vi.stubGlobal("window", { location: { replace }, setTimeout });
    const { LeavePage } = await import("../../components/free-tools/LeavePage");
    const { leaveNow } = await import("../../components/free-tools/leave");
    const exit = QuickExit() as React.ReactElement<{ onClick(): void }>;
    // Once on, it is the same link as on /emergency, which calls leaveNow. tests/free-tools/leave-page.mjs tries it in a browser.
    expect(exit.type).toBe(held ? "button" : LeavePage);
    if (held) exit.props.onClick(); else leaveNow();
    vi.unstubAllGlobals();
    expect(replace.mock.calls).toEqual([[to]]);
    expect(documentElement.style.display).toBe(display);
  });
});
