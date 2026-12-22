import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import { MessageResult, SextortionRoutes } from "../../components/check-anything/CheckAnything";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkRelease } from "../../features/check-anything/release";

const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;|&#39;/g, "'").replace(/&amp;/g, "&")
  .replace(/\s+/g, " ").replace(/\s+([.,;:!?])/g, "$1").trim();
const emergency = words(renderToStaticMarkup(EmergencyPage()));
const routes = renderToStaticMarkup(<SextortionRoutes />);
const lines = [...routes.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => words(m[1]));

function result(text: string) {
  const outcome = checkText(text, checkRelease, { today: "2026-12-08", mode: checkMode });
  return { outcome, html: renderToStaticMarkup(<MessageResult outcome={outcome} text={text} headingRef={null} />) };
}

describe("a message that threatens to share someone's pictures", () => {
  it("shows the /emergency sextortion routes, 999 first, word for word", () => {
    expect(lines).toHaveLength(6);
    expect(lines[0]).toBe("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
    for (const line of lines) expect(emergency, line).toContain(line);
    expect(words(routes)).toContain("Sextortion or blackmail in progress");
    expect(emergency).toContain("Sextortion or blackmail in progress");
    for (const href of ["tel:999", "tel:101", "https://www.ceop.police.uk/ceop-reporting/", "https://takeitdown.ncmec.org/",
      "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/"]) {
      expect(routes).toContain(`href="${href}"`);
    }
  });

  it("puts those routes in the result, ahead of the other steps", () => {
    const { outcome, html } = result("I have your pics. Pay £200 or I'll post them to all your followers.");
    expect(outcome.signals.map((s) => s.id)).toContain("image-threat");
    expect(html).toContain("data-sextortion-routes");
    expect(html.indexOf("data-sextortion-routes")).toBeLessThan(html.indexOf("What to do now"));
    expect(html).toContain(routes);
  });

  it("leaves other results as they were", () => {
    const { outcome, html } = result("Your parcel is waiting. Pay the £1.45 fee at royalmail-redelivery.top today.");
    expect(outcome.signals.map((s) => s.id)).not.toContain("image-threat");
    expect(html).not.toContain("data-sextortion-routes");
  });
});
