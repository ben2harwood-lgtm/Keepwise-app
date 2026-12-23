import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { HelpIfWorried } from "../../components/sync/HelpIfWorried";

// Each shown number must match its tel: link, and each must be the service's own published number.
// Sources (checked 22 Dec 2026): nationaldahelpline.org.uk, mensadviceline.org.uk, sdafmh.org.uk,
// gov.wales/live-fear-free/contact-live-fear-free, nidirect.gov.uk.
const EXPECTED: Record<string, string> = {
  "0808 2000 247": "08082000247",
  "0808 801 0327": "08088010327",
  "0800 027 1234": "08000271234",
  "0808 80 10 800": "08088010800",
  "0808 802 1414": "08088021414",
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
});
