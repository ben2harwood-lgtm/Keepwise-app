import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

type Help = typeof import("../../lib/safety/home-abuse-help");
type Link = { text: string; getAttribute(name: string): string };
const load = async (held: boolean) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/home-abuse-help", async (original) => ({ ...(await original<Help>()), homeAbuseHelpHeld: () => held }));
  const { default: EmergencyPage } = await import("../../app/emergency/page");
  return parsePage(renderToStaticMarkup(<EmergencyPage />));
};
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
afterEach(() => { vi.doUnmock("../../lib/safety/home-abuse-help"); vi.resetModules(); });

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
        "If you're in danger, call 999 now. Speak if you can, even in a whisper.",
        "If you can't speak, cough or tap the phone. On a mobile, press 55 if you're asked to, or the call may be ended. On a landline, stay on the line. 55 only works on a mobile.",
        "Pressing 55 doesn't tell the police where you are, so give your address if you can.",
        "Deaf, or have a speech impairment? For sign language, use the 999 BSL app or 999bsl.co.uk, with no need to register. You can also call 18000 in the Relay UK app. You can text 999 only if your phone is already registered, and don't assume help is coming until you get a reply. To register for next time, text REGISTER to 999 when nobody can see your phone, read the reply, then text YES. These messages can stay on your phone.",
        "This page stays in your browser history, and calls, texts and chats can show on your phone. If someone checks your phone, use one they can't see, if you can.",
        "For free help at any time of day:",
        "England, for women: 0808 2000 247",
        "England, for anyone, including men: Victim Support, 0808 168 9111",
        "Scotland, for anyone: 0800 027 1234",
        "Wales, for anyone: 0808 80 10 800",
        "Northern Ireland, for anyone aged 18 or over: 0808 802 1414",
        "Men can also call the Men's Advice Line on 0808 801 0327, 10am to 5pm, Monday to Friday. It may close on bank holidays.",
        "Can't call a helpline? In Wales, text 07860 077333. In Scotland, text 07401 288595. In Northern Ireland, chat at dsahelpline.org. In England, chat at victimsupport.org.uk. All four are open at any time.",
        "If you're under 18, call Childline free, any time, on 0800 1111.",
      ]
    `);
  });

  it("shows nothing while it is held", async () => {
    const { HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const held = await load(true);
    expect(held.querySelector("#more-help")).toBeFalsy();
    for (const line of HOME_ABUSE_HELP_LINES) expect(text(held)).not.toContain(line);
  });

  it("puts the way out and 999 first, and dials each helpline's own number", async () => {
    const page = await load(false);
    const { HOME_ABUSE_HELP: H, HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const card = page.querySelector("#more-help");
    const words = text(card);
    expect(card.getAttribute("class").split(" ")).toContain("no-print");
    const order = HOME_ABUSE_HELP_LINES.map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(text(page.querySelector('nav a[href="#more-help"]'))).toBe(H.TITLE);

    const links: Link[] = card.querySelectorAll("a");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://www.bbc.co.uk/weather", "tel:999", "https://999bsl.co.uk/", "tel:08082000247", "tel:08081689111", "tel:08000271234", "tel:08088010800", "tel:08088021414", "tel:08088010327",
      "sms:07860077333", "sms:07401288595", "https://dsahelpline.org/", "https://www.victimsupport.org.uk/help-and-support/get-help/support-near-you/live-chat/", "tel:08001111",
    ]);
    for (const link of links.filter((a) => /^(tel|sms):/.test(a.getAttribute("href")))) expect(link.getAttribute("href").slice(4)).toBe(link.text.replace(/ /g, ""));
    // GOV.UK's page gave this other number for Wales on 22 December 2026. The helpline's own page doesn't.
    expect(words).not.toContain("0808 80 10 100");
  });

  it("covers a quick tap on a slow connection, before its first link", async () => {
    // The skip link in app/layout.tsx is the first link on every page, so the script goes in the head, above it.
    const layout = readFileSync("app/layout.tsx", "utf8");
    const script = layout.indexOf('{!homeAbuseHelpHeld() && <EarlyLeave path="/emergency" />}');
    expect(script).toBeGreaterThan(layout.indexOf("<head>"));
    expect(script).toBeLessThan(layout.indexOf("</head>"));
    expect(layout.indexOf("<SkipLink />")).toBeGreaterThan(layout.indexOf("</head>"));
  });

  it("keeps the way out in view while the card is on screen", () => {
    const leave = readFileSync("app/emergency/print.module.css", "utf8").match(/\n\.leave \{([^}]*)\}/)![1];
    expect(leave).toMatch(/position: sticky;\s+top: calc\(80px/);
  });

  it("never names the subject in an address", async () => {
    const page = await load(false);
    const ids = page.querySelectorAll("[id]").map((node: Link) => node.getAttribute("id"));
    expect(ids).toContain("more-help");
    expect(ids.filter((id: string) => /abuse|violence|afraid/i.test(id))).toEqual([]);
  });
});
