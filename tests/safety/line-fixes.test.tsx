import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

/** These tests describe the page before the rebuilt help. tests/safety/help-pages.test.tsx checks the page that replaces it, so this one stays pinned until the old page is deleted. */
vi.mock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => true }));
/** The real switch. Once it is off, only the rebuilt pages show, and help-pages.test.tsx wants an approval for every line on them. */
const rebuilt = async () => !(await vi.importActual<typeof import("../../lib/safety/help-pages-held")>("../../lib/safety/help-pages-held")).helpPagesHeld();

type Fixes = typeof import("../../lib/safety/line-fixes");
const fixes = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/line-fixes", async (original) => {
    const { LINE_FIXES, QUICK_EXIT_LINE, urgentLine } = await original<Fixes>();
    return { urgentLine, QUICK_EXIT_LINE: { ...QUICK_EXIT_LINE, held }, LINE_FIXES: Object.fromEntries(Object.entries(LINE_FIXES).map(([id, line]) => [id, { ...line, held }])) };
  });
};
/** Every sentence of a correction, the panel's list of numbers included. */
const words = (line: object): string[] => Object.values(line).flat().filter((value) => typeof value === "string");
afterEach(() => { vi.doUnmock("../../lib/safety/line-fixes"); vi.resetModules(); });

describe("corrections to safety lines on the site", () => {
  it("shows a new line only once Ben has approved it", async () => {
    const { LINE_FIXES, QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    // The rebuilt help takes the place of the line about evidence.
    const shown = [...(await rebuilt() ? [] : Object.values(LINE_FIXES)), QUICK_EXIT_LINE];
    expect(unapproved(shown.filter((line) => !line.held).flatMap(words))).toEqual([]);
  });

  it("opens both pages with the 999 line Ben has signed", async () => {
    const { urgentLine } = await import("../../lib/safety/line-fixes");
    expect(unapproved([urgentLine()])).toEqual([]);
    const { default: Emergency } = await import("../../app/emergency/page");
    expect(parsePage(renderToStaticMarkup(<Emergency />)).text.replace(/\s+/g, " ")).toContain(urgentLine());
    const { default: FirstHour } = await import("../../app/first-hour/page");
    const page = parsePage(renderToStaticMarkup(<FirstHour />)).text.replace(/\s+/g, " ");
    expect(page.split(urgentLine())).toHaveLength(3);
    // Sending every crime happening now to 999 was never signed, and is wrong for a scam online.
    expect(page).not.toContain("a crime is happening right now");
  });

  it("keeps the words sent for the outside check", async () => {
    const { LINE_FIXES, QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    expect([...Object.values(LINE_FIXES), QUICK_EXIT_LINE].flatMap(words)).toMatchInlineSnapshot(`
      [
        "AI has added new forms of old harms, such as fake images of real people. If anyone is in immediate danger, someone is threatening violence or a crime is happening now, call 999 now. Otherwise, get help from a trusted adult and use the emergency signpost to find the right service. You don't need to collect evidence before you report it. Never open, screenshot, record, save or share a nude or sexual picture or video of anyone who may have been under 18 when it was made, even as evidence. That includes fakes.",
        "Use Quick exit to leave this page. It doesn’t erase your browser history or call log, and Back may still bring you here.",
        "Calls can show in your phone’s call log. If someone checks your phone, use one they can’t check, if you can.",
        "In danger now? Call 999. Listen to the operator. Speak, whisper, cough or tap only if nobody who might hurt you can hear. On a mobile, press 55 when you’re asked to. On a landline, stay on the line.",
        "Can't speak or hear? See other ways to reach 999.",
        "England, for women: 0808 2000 247",
        "England, for anyone, including men: Victim Support, 0808 168 9111",
        "Scotland, for anyone: 0800 027 1234",
        "Wales, for anyone: 0808 80 10 800",
        "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
        "Men’s Advice Line: 0808 801 0327, 10am to 5pm, Monday to Friday",
        "Under 19? Call Childline free on 0800 1111. You can ask for help even if there’s no adult you can tell.",
      ]
    `);
  });

  it.each([true, false])("never says to keep evidence without the warning, once the fix is on (held: %s)", async (held) => {
    await fixes(held);
    const { LINE_FIXES } = await import("../../lib/safety/line-fixes");
    const { AREAS } = await import("../../lib/topics/areas");
    const { aiAge } = AREAS.find((area) => area.slug === "online-harms")!;
    expect(aiAge === LINE_FIXES.ONLINE_HARMS.text).toBe(!held);
    // Until it's signed the page shows only the first sentence. The old second one could mean saving a picture (Astra A12 J02-1).
    if (held) expect(aiAge).toBe(LINE_FIXES.ONLINE_HARMS.text.split(". ")[0] + ".");
    expect(aiAge).not.toContain("keep the evidence");
  });

  it.each([
    { held: true, app: "1", to: "/" },
    { held: false, app: "1", to: "/" },
    { held: false, app: undefined, to: "https://www.bbc.co.uk/weather" },
  ])("leaves the sharing page the way its line says (held: $held, app: $app)", async ({ held, app, to }) => {
    await fixes(held);
    const { QUICK_EXIT_LINE } = await import("../../lib/safety/line-fixes");
    const { HelpIfWorried, QuickExit } = await import("../../components/sync/HelpIfWorried");
    const panel = parsePage(renderToStaticMarkup(<HelpIfWorried />)).text;
    for (const line of words(QUICK_EXIT_LINE)) expect(panel.includes(line)).toBe(!held);
    // While the words wait, nothing older stands in for them.
    if (held) expect(panel.trim()).toBe("");
    else expect(panel.trim().indexOf(QUICK_EXIT_LINE.DANGER)).toBe("Support and quick exit".length);

    const replace = vi.fn();
    const { LeavePage } = await import("../../components/free-tools/LeavePage");
    const exit = QuickExit() as React.ReactElement<{ to?: string }>;
    // The same link as on /emergency, which calls leaveNow.
    // tests/free-tools/leave-page.mjs tries it in a browser.
    expect(exit.type).toBe(LeavePage);
    expect(exit.props.to).toBeUndefined();
    const link = { focus: vi.fn(), addEventListener: vi.fn(), href: "" };
    const body = { childNodes: [{}, {}], firstChild: {}, replaceChildren: vi.fn() };
    const page = { documentElement: { dataset: { app } }, title: "Emergency help", body, createElement: () => link };
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", { location: { replace } });
    vi.stubGlobal("MutationObserver", class { observe() {} });
    const { leaveNow, STALLED_LINK } = await import("../../components/free-tools/leave");
    leaveNow(exit.props.to);
    // The words and the tab's title go at once, before the next page has loaded.
    expect(body.replaceChildren).toHaveBeenCalledWith(link);
    expect(page.title).toBe(STALLED_LINK);
    // In the apps the page stays open behind the browser, so the link left on it leads back into KeepWise.
    expect(link.href).toBe(app ? "/" : to);
    // A second handler hearing the same press does nothing.
    leaveNow(exit.props.to);
    vi.unstubAllGlobals();
    expect(replace.mock.calls).toEqual([[to]]);
  });
});
