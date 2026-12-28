import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { EMERGENCY_LINES } from "../../lib/safety/help-page-lines";
import { NO_VOICE_HELP, HELP } from "../../lib/safety/help-pages";
import { QUICK_EXIT_LINE } from "../../lib/safety/line-fixes";
import { HelpIfWorried } from "../../components/sync/HelpIfWorried";

vi.mock("../../lib/safety/line-fixes", async (original) => {
  const real = await original<typeof import("../../lib/safety/line-fixes")>();
  return { ...real, QUICK_EXIT_LINE: { ...real.QUICK_EXIT_LINE, held: false } };
});

// Each shown number must match its tel: link, and each must be the service's own published number.
// Sources (checked 22 Dec 2026): nationaldahelpline.org.uk, mensadviceline.org.uk, sdafmh.org.uk,
// gov.wales/live-fear-free/contact-live-fear-free, nidirect.gov.uk.
const EXPECTED: Record<string, string> = {
  "0808 2000 247": "08082000247",
  "0808 168 9111": "08081689111",
  "0800 027 1234": "08000271234",
  "0808 80 10 800": "08088010800",
  "0808 802 1414": "08088021414",
  "0808 801 0327": "08088010327",
  "0800 1111": "08001111",
};

describe("support numbers on the sharing page", () => {
  const html = renderToStaticMarkup(<HelpIfWorried />);
  const links = [...html.matchAll(/<a href="tel:(\d+)">([^<]+)<\/a>/g)].map((m) => [m[2], m[1]]);
  it("shows exactly the published numbers, each dialling what it shows", () => {
    expect(Object.fromEntries(links)).toEqual(EXPECTED);
    for (const [shown, dialled] of links) expect(shown.replace(/\s/g, "")).toBe(dialled);
  });
  it("never shows the wrong Wales number", () => {
    expect(html).not.toMatch(/10 100|8010100/);
  });
  it("gives the same domestic abuse services, in the same words, as the emergency page", () => {
    for (const line of QUICK_EXIT_LINE.NUMBERS.slice(0, 5)) expect(EMERGENCY_LINES.ABUSE_LINES).toContain(`${line}.`);
  });
  it("leads someone who can't speak or hear to the card for them", () => {
    expect(QUICK_EXIT_LINE.NO_VOICE.startsWith(HELP.NO_VOICE)).toBe(true);
    expect(html).toContain('href="/emergency#no-voice"');
    expect(NO_VOICE_HELP.BSL.rest).toContain("999bsl.co.uk");
  });
});
