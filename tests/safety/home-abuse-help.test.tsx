import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

// The older page with its corrections off, whatever the real switch says. The rebuilt page doesn't read this one.
vi.mock("../../lib/safety/help-page-lines", async (original) => ({ ...(await original<object>()), helpPageLinesHeld: () => true }));

type Help = typeof import("../../lib/safety/home-abuse-help");
type Link = { text: string; getAttribute(name: string): string };
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/home-abuse-help", async (original) => ({ ...(await original<Help>()), homeAbuseHelpHeld: () => held }));
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<EmergencyPage />));
};
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
afterEach(() => { vi.doUnmock("../../lib/safety/help-pages-held"); vi.doUnmock("../../lib/safety/home-abuse-help"); vi.resetModules(); });

describe("help for abuse at home", () => {
  it("comes off hold only once Ben has approved every line", async () => {
    const { homeAbuseHelpHeld, HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    if (homeAbuseHelpHeld()) return;
    expect(unapproved(HOME_ABUSE_HELP_LINES)).toEqual([]);
  });

  it("keeps the words sent for the outside check", async () => {
    const { HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    expect(HOME_ABUSE_HELP_LINES).toMatchInlineSnapshot(`
      [
        "Afraid of someone at home?",
        "Leave this page now",
        "If you're in danger, call 999 now. Listen to the operator. Speak, whisper, cough or tap only if nobody who might hurt you can hear.",
        "On a mobile, press 55 when you're asked to, or the call may be ended. On a landline, stay on the line. 55 only works on a mobile.",
        "Pressing 55 doesn't tell the police where you are. Say where you need help only if nobody who might hurt you can hear.",
        "Leaving this page doesn't erase your browser history, and Back may still bring you here. Calls, texts and chats can leave traces too. If you can, use a device the other person can't use or check.",
        "Deaf, hard of hearing or have a speech impairment? If you're Deaf and use British Sign Language, make a video call with the 999 BSL app or at 999bsl.co.uk. You don't need to register. If the app doesn't work, try 999bsl.co.uk. If neither works, use the next steps straight away.",
        "If you've set up Relay UK, tap 999 in the app and confirm, or dial 18000 on your phone. Tap Join when you're asked.",
        "Using a textphone? Dial 18000.",
        "Only text 999 if you have no other option and your mobile number is already registered for emergencySMS. Say which service you need, what's happening and exactly where help is needed. A delivery report isn't a reply, so don't assume help is coming until they confirm it. Can't get the 999 BSL app or website to work? Or no reply to your emergency text to 999 after a couple of minutes? If you've set up Relay UK or have a textphone, dial 18000. Otherwise, ask someone you trust to call 999 if you can.",
        "For free help at any time of day:",
        "England, for women: 0808 2000 247",
        "England, for anyone, including men: Victim Support, 0808 168 9111",
        "Scotland, for anyone: 0800 027 1234",
        "Wales, for anyone: 0808 80 10 800",
        "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
        "Men can also call the Men's Advice Line on 0808 801 0327, 10am to 5pm, Monday to Friday. It may close on bank holidays.",
        "Can't call a helpline? Use a phone the other person can't check, because a reply may come later. In Wales, text 07860 077333. Standard text charges apply, and a reply can take up to four hours. In Scotland, text 07401 288595. They aim to reply within two hours. Both send an automatic reply. In England, chat at victimsupport.org.uk. In Northern Ireland, if you're 18 or over, chat at dsahelpline.org.",
        "If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.",
        "You need a Childline account to chat online. You can phone without one.",
        "Registering to text 999 in future. Only register when it's safe. Someone monitoring your phone may see these messages. Text REGISTER to 999, read the whole reply, then text YES. Wait for the message that says you're registered. These messages can stay on your phone.",
      ]
    `);
  });

  it.each([true, false])("shows nothing while it is held (rebuilt page: %s)", async (rebuilt) => {
    vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => !rebuilt }));
    const { HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const held = await load(true);
    expect(held.querySelector("#more-help")).toBeFalsy();
    expect(held.querySelector('a[href="#more-help"]')).toBeFalsy();
    // The rebuilt page gives the same helplines on a card of its own.
    const shared = rebuilt ? text(held.querySelector("#support-options")) : "";
    for (const line of HOME_ABUSE_HELP_LINES) if (!shared.includes(line)) expect(text(held)).not.toContain(line);
  });

  it.each([true, false])("puts the way out and 999 first, and dials each helpline's own number (rebuilt page: %s)", async (rebuilt) => {
    vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => !rebuilt }));
    const page = await load(false);
    const { HOME_ABUSE_HELP: H, HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const card = page.querySelector("#more-help");
    const words = text(card);
    expect(card.getAttribute("class").split(" ")).toContain("no-print");
    // The rebuilt page has one way out for every card, above them all, so its card doesn't repeat it.
    const order = HOME_ABUSE_HELP_LINES.filter((line) => !rebuilt || line !== H.LEAVE).map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(text(page.querySelector('nav a[href="#more-help"]'))).toBe(H.TITLE);

    const links: Link[] = card.querySelectorAll("a");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      ...(rebuilt ? [] : ["https://www.bbc.co.uk/weather"]), "tel:999", "https://999bsl.co.uk/", "tel:08082000247", "tel:08081689111", "tel:08000271234", "tel:08088010800", "tel:08088021414", "tel:08088010327",
      "sms:07860077333", "sms:07401288595", "https://www.victimsupport.org.uk/help-and-support/get-help/support-near-you/live-chat/", "https://dsahelpline.org/", "tel:08001111", "https://www.childline.org.uk/get-support/1-2-1-counsellor-chat/",
    ]);
    for (const link of links.filter((a) => /^(tel|sms):/.test(a.getAttribute("href")))) expect(link.getAttribute("href").slice(4)).toBe(link.text.replace(/ /g, ""));
    // GOV.UK's page gave this other number for Wales on 22 December 2026. The helpline's own page doesn't.
    expect(words).not.toContain("0808 80 10 100");
  });

  it("covers a quick tap on a slow connection, before its first link", async () => {
    // The skip link in app/layout.tsx is the first link on every page, so the script goes in the head, above it.
    const layout = readFileSync("app/layout.tsx", "utf8");
    const script = layout.indexOf('{!homeAbuseHelpHeld() && <><EarlyLeave path="/emergency" /><EarlyLeave path="/first-hour" /></>}');
    expect(script).toBeGreaterThan(layout.indexOf("<head>"));
    expect(script).toBeLessThan(layout.indexOf("</head>"));
    expect(layout.indexOf("<SkipLink />")).toBeGreaterThan(layout.indexOf("</head>"));
  });

  it("keeps the way out in view while the card is on screen", () => {
    const leave = readFileSync("app/emergency/print.module.css", "utf8").match(/\n\.leave \{([^}]*)\}/)![1];
    expect(leave).toMatch(/position: sticky;\s+top: calc\(80px/);
  });

  it("has one way out for the whole rebuilt page, on /emergency and /first-hour, straight after the 999 line (Astra H11 J01-3)", async () => {
    vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => false }));
    for (const held of [false, true]) {
      const emergency = await load(held);
      const { default: FirstHourPage } = await import("../../app/first-hour/page");
      const firstHour = parsePage(renderToStaticMarkup(<FirstHourPage />));
      for (const [page, top] of [[emergency, ".emergency-band"], [firstHour, "aside"]] as const) {
        const exits = page.querySelectorAll("a[data-leave]");
        expect(exits.length).toBe(held ? 0 : 1);
        if (held) continue;
        expect(text(exits[0])).toBe("Leave this page now");
        // Beside the main content, not inside one card, so it stays in view for the whole page.
        const bar = exits[0].parentNode;
        expect(bar.getAttribute("class").split(" ")).toContain("no-print");
        expect(bar.parentNode).toBe(page.querySelector("main").parentNode);
        const beside = bar.parentNode.childNodes;
        expect(beside.indexOf(page.querySelector(top))).toBeLessThan(beside.indexOf(bar));
        expect(beside.indexOf(bar)).toBeLessThan(beside.indexOf(page.querySelector("main")));
      }
    }
    expect(readFileSync("components/free-tools/PageExit.module.css", "utf8")).toMatch(/\.exit \{\s+position: sticky;/);
  });

  it("hands its words to the Android app's own button, and only once they are signed (Astra H11 J01-1)", () => {
    const build = readFileSync("scripts/build-offline-emergency.mjs", "utf8");
    expect(build).toContain('export const leave = homeAbuseHelpHeld() ? "" : HOME_ABUSE_HELP.LEAVE;');
    // Hidden: this page has no scripts, so words that look like a button would do nothing.
    expect(build).toContain("<p data-kw-leave hidden>${leave}</p>");
  });

  it("never names the subject in an address", async () => {
    const page = await load(false);
    const ids = page.querySelectorAll("[id]").map((node: Link) => node.getAttribute("id"));
    expect(ids).toContain("more-help");
    expect(ids.filter((id: string) => /abuse|violence|afraid/i.test(id))).toEqual([]);
  });
});
