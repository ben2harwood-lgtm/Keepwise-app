import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import register from "../../content/claims/register.json";
import { CallResult, MessageResult } from "../../components/check-anything/CheckAnything";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkRelease } from "../../features/check-anything/release";
import { SAFETY_LINE, SAFETY_LINE_HREF } from "../../features/check-anything/ui/safety-line";
import { CHECKER_OPEN, CHECKER_PATH } from "../../lib/launch";

const message = (text: string) => {
  const outcome = checkText(text, checkRelease, { today: "2026-12-22", mode: checkMode });
  return { outcome, html: renderToStaticMarkup(<MessageResult outcome={outcome} text={text} headingRef={null} />) };
};
const count = (html: string) => html.split("data-safety-line").length - 1;
const LINK = `<a href="${SAFETY_LINE_HREF}">${SAFETY_LINE}</a>`;

// One message for each verdict, none of them a picture threat.
const BY_VERDICT = {
  "check-first": "Your parcel is waiting. Pay the £1.45 fee at royalmail-redelivery.top today.",
  "second-look": "Can you transfer £20 for the pizza?",
  "nothing-matched": "See you at 6 for tea x",
  "could-not-check": "Bonjour, pouvez-vous m'appeler demain matin s'il vous plaît ?",
};

describe("the safety line", () => {
  it.each(Object.entries(BY_VERDICT))("shows once on a %s message result, straight under the verdict", (verdict, text) => {
    const { outcome, html } = message(text);
    expect(outcome.verdict).toBe(verdict);
    expect(count(html)).toBe(1);
    expect(html).toContain(LINK);
    // Under the heading and above everything else, so a phone shows it without scrolling.
    expect(html.indexOf("data-safety-line")).toBeGreaterThan(html.indexOf("</h2>"));
    expect(html.indexOf("data-safety-line")).toBeLessThan(html.indexOf("What I looked at"));
  });

  it.each(["check-first", "second-look", "nothing-matched"] as const)("shows once on a %s call result, after the 999 line", (verdict) => {
    const html = renderToStaticMarkup(<CallResult verdict={verdict} />);
    expect(count(html)).toBe(1);
    expect(html).toContain(LINK);
    const steps = [...html.match(/<ol[^>]*data-call-steps[^>]*>([\s\S]*?)<\/ol>/)![1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
    expect(steps[0]).toContain("999");
    expect(steps[1]).toContain("data-safety-line");
  });

  it("is left out when the full sextortion routes block shows, and the 999 lines stay first", () => {
    const { html } = message("Send me £500 in bitcoin or I will share your nudes with your family.");
    expect(html).toContain("data-sextortion-routes");
    expect(count(html)).toBe(0);
    expect(html).not.toContain(SAFETY_LINE);
  });

  it("links to the blackmail help on /emergency", () => {
    expect(SAFETY_LINE_HREF).toBe("/emergency");
    expect(readFileSync("app/emergency/page.tsx", "utf8")).toContain("Sextortion or blackmail in progress");
  });

  it("prints, with where it goes", () => {
    const css = readFileSync("components/check-anything/check-anything.module.css", "utf8");
    expect(css).toMatch(/@media print\s*{\s*\.safetyLine a::after\s*{\s*content: " \(" attr\(href\) "\)";/);
    expect(css).not.toMatch(/\.safetyLine[^{]*{[^}]*display:\s*none/);
  });

  it("is registered pending Ben, so the checker can't open with it", () => {
    const claim = (register as { claims: { id: string; wording: string; status: string; approvedBy: unknown; surfaces: string[] }[] })
      .claims.find((c) => c.id === "CLM-99999-001")!;
    expect(claim.wording).toBe(SAFETY_LINE);
    expect(claim.status).toBe("pending-ben");
    expect(claim.approvedBy).toBeNull();
    expect(claim.surfaces).toContain(CHECKER_PATH);
    expect(CHECKER_OPEN).toBe(false);
  });
});
