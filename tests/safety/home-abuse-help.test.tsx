import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { LeavePage } from "../../components/free-tools/LeavePage";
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
afterEach(() => { vi.doUnmock("../../lib/safety/home-abuse-help"); vi.resetModules(); vi.unstubAllGlobals(); });

describe("help for abuse at home", () => {
  it("comes off hold only once Ben has approved every line", async () => {
    const { homeAbuseHelpHeld, HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    if (homeAbuseHelpHeld()) return;
    const approved = claims.filter((c) => c.status === "approved" && c.approvedBy === "Ben").map((c) => c.wording);
    expect(HOME_ABUSE_HELP_LINES.filter((line) => !approved.includes(line))).toEqual([]);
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
        "For free help at any time of day:",
        "England, for women: 0808 2000 247",
        "Scotland: 0800 027 1234",
        "Wales: 0808 80 10 800",
        "Northern Ireland: 0808 802 1414",
        "Men can call the Men's Advice Line on 0808 801 0327, 10am to 5pm, Monday to Friday.",
        "If you're under 18, call Childline free, any time, on 0800 1111.",
        "This page stays in your browser history, and calls can show in your phone's call log. If someone checks your phone, use one they can't see, if you can.",
      ]
    `);
  });

  it("shows nothing while it is held", async () => {
    const { HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const held = await load(true);
    expect(held.querySelector("#home-abuse")).toBeFalsy();
    for (const line of HOME_ABUSE_HELP_LINES) expect(text(held)).not.toContain(line);
  });

  it("puts the way out and 999 first, and dials each helpline's own number", async () => {
    const page = await load(false);
    const { HOME_ABUSE_HELP: H, HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    const card = page.querySelector("#home-abuse");
    const words = text(card);
    expect(card.getAttribute("class").split(" ")).toContain("no-print");
    const order = HOME_ABUSE_HELP_LINES.map((line) => words.indexOf(line));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(text(page.querySelector('nav a[href="#home-abuse"]'))).toBe(H.TITLE);

    const links: Link[] = card.querySelectorAll("a");
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://www.bbc.co.uk/weather", "tel:999", "tel:08082000247", "tel:08000271234", "tel:08088010800", "tel:08088021414", "tel:08088010327", "tel:08001111",
    ]);
    for (const link of links.slice(1)) expect(link.getAttribute("href")).toBe(`tel:${link.text.replace(/ /g, "")}`);
    // GOV.UK's page gave this other number for Wales on 22 December 2026. The helpline's own page doesn't.
    expect(words).not.toContain("0808 80 10 100");
  });

  it("leaves by replacing the page, so Back doesn't return to it", () => {
    const replace = vi.fn();
    vi.stubGlobal("window", { location: { replace } });
    const preventDefault = vi.fn();
    const link = LeavePage({ children: "Leave" });
    link.props.onClick({ preventDefault });
    expect(preventDefault).toHaveBeenCalled();
    expect(replace).toHaveBeenCalledWith(link.props.href);
  });
});
