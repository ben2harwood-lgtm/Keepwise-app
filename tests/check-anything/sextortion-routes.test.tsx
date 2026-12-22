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
  it("shows the /emergency sextortion routes, 999 first, word for word", async () => {
    const { claims } = (await import("../../content/claims/register.json")).default as { claims: { id: string; wording: string; status: string }[] };
    const approved = (id: string) => claims.find((c) => c.id === id && c.status === "approved")!.wording;
    // The picture lines use the approved "image or video" wording that /emergency is moving to (CLM-8505, CLM-8511).
    const pictureLines = [approved("CLM-8505"), approved("CLM-8511")];
    expect(lines).toHaveLength(12);
    expect(lines[0]).toBe("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
    for (const line of lines.slice(0, 7)) {
      for (const sentence of line.split(/(?<=[.!?])\s+/)) {
        expect(emergency.includes(sentence) || pictureLines.includes(sentence), sentence).toBe(true);
      }
    }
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

describe("the sextortion result splits by the age of the person pictured", () => {
  const plain = words(routes);
  it("puts 999 and 101 first for everyone, then don't pay, then the under-18 steps, then the adult route", () => {
    const under = plain.indexOf("If the person pictured is under 18");
    const adult = plain.indexOf("If you're 18 or over");
    expect(lines.slice(0, 3)).toEqual([
      "If anyone is in immediate danger or someone is threatening violence, call 999 now.",
      "If there is no immediate danger, report the blackmail to police on 101 now. You can report the threat even if you have never seen the image or video.",
      "Stop all contact. Don't pay. Paying tends to invite more demands.",
    ]);
    expect(plain.indexOf("call 999 now")).toBeLessThan(plain.indexOf("police on 101"));
    expect(plain.indexOf("police on 101")).toBeLessThan(plain.indexOf("Don't pay."));
    expect(plain.indexOf("Paying tends to invite more demands.")).toBeLessThan(under);
    expect(plain.split("Paying tends to invite more demands.")).toHaveLength(2);
    expect(under).toBeLessThan(plain.indexOf("Tell a trusted adult"));
    expect(lines[4]).toBe("For suspected online child sexual abuse or grooming, you can also report to CEOP. It is not the child's fault.");
    expect(plain.indexOf("Take It Down can help")).toBeLessThan(adult);
    expect(adult).toBeLessThan(plain.indexOf("StopNCII"));
  });
  it("uses the adult route lines exactly as registered", async () => {
    const { claims } = (await import("../../content/claims/register.json")).default as { claims: { id: string; wording: string }[] };
    const adultLines = lines.slice(7);
    const registered = ["004", "005", "006", "007", "008"].map((n) => claims.find((c) => c.id === `CLM-390-${n}`)!.wording);
    expect(adultLines).toEqual(registered);
  });
});

describe("moving the sextortion lines does not change how the checker decides", () => {
  // Recorded from the code before the lines moved (PR 390 at c729636e). Display only: verdicts, signals, actions and
  // which route blocks show must stay exactly as they were.
  const before = [
    { text: "I have your pics. Pay £200 or I'll post them to all your followers.", verdict: "check-first",
      signals: ["image-threat", "asks-for-money"], actions: 1, routes: true, trustedAdult: false },
    { text: "Send me £500 in bitcoin or I will share your nudes with your family.", verdict: "check-first",
      signals: ["asks-for-money", "gift-card-or-crypto", "pressure"], actions: 1, routes: false, trustedAdult: false },
    { text: "I've got your photos. If you don't send more I'll post them everywhere.", verdict: "check-first",
      signals: ["image-threat"], actions: 0, routes: true, trustedAdult: false },
    { text: "pay me or i send ur video to everyone at your school", verdict: "check-first",
      signals: ["image-threat"], actions: 0, routes: true, trustedAdult: false },
    { text: "Hey, you seem mature for your age. Don't tell your parents. Send me a pic?", verdict: "check-first",
      signals: ["adult-approach", "secrecy"], actions: 0, routes: false, trustedAdult: true },
    { text: "Your parcel is waiting. Pay the £1.45 fee at royalmail-redelivery.top today.", verdict: "check-first",
      signals: ["parcel-fee", "asks-for-money"], actions: 1, routes: false, trustedAdult: false },
  ];
  it.each(before)("gives the same verdict and routes for: $text", ({ text, verdict, signals, actions, routes: shown, trustedAdult }) => {
    const { outcome, html } = result(text);
    expect(outcome.verdict).toBe(verdict);
    expect(outcome.signals.map((s) => s.id)).toEqual(signals);
    expect(outcome.actions).toHaveLength(actions);
    expect(html.includes("data-sextortion-routes")).toBe(shown);
    expect(html.includes("If this is about you, or a young person you know")).toBe(trustedAdult);
  });
});
