import { numbersAsWords } from "../helpers/phone-numbers";
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HELP_SECTIONS, HelpStrip } from "../../components/course/help";
import { FIRST_STEPS, FIRST_STEPS_YOUNG } from "../../components/course/recovery";
import { HelpVoice } from "../../components/course/HelpVoice";

// A phone number that dials is read as part of its sentence.
const text = (html: string) => numbersAsWords(html).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");

describe("Help now on screen and on paper (Astra round 7, finding 21)", () => {
  it("shows the first action per section on screen and keeps every line one tap away", () => {
    const html = renderToStaticMarkup(<HelpStrip brief />);
    expect(html.match(/<summary>More steps/g)?.length).toBe(HELP_SECTIONS.filter(s => s.lines.length > 1).length);
    for (const section of HELP_SECTIONS) {
      const at = html.indexOf(section.lines[0]);
      expect(at).toBeGreaterThan(-1);
      expect(html.indexOf(`>${section.heading}<`)).toBeGreaterThan(-1);
      // Match the heading element, not the same words inside an earlier line ("use ‘Report it’ now").
      expect(html.indexOf("<details>", html.indexOf(`>${section.heading}<`))).toBeGreaterThan(at - 1);
      for (const line of section.lines) expect(text(html)).toContain(line);
    }
  });

  it("prints every line open on paper", () => {
    expect(renderToStaticMarkup(<HelpStrip />)).not.toContain("<details>");
  });

  it("puts Pause and Stop beside the section being read", () => {
    const html = renderToStaticMarkup(<HelpStrip brief onHear={() => {}} activeSection={1} controls={<button type="button">Stop</button>} />);
    expect(html.match(/Hear this section/g)?.length).toBe(HELP_SECTIONS.length);
    const money = html.indexOf("Hear this section<span class=\"visually-hidden\">: Money");
    expect(html.indexOf(">Stop<")).toBeGreaterThan(money);
    expect(html.indexOf(">Stop<")).toBeLessThan(html.indexOf("<strong>My account"));
  });

  it("renders the in-lesson box without speech until a voice is found", () => {
    const html = renderToStaticMarkup(<HelpVoice id="help-now" />);
    expect(html).toContain("id=\"help-now\"");
    expect(html).not.toContain("Hear this section");
  });

  it("gives 999 first, then one first action per Help now heading at the end of a session, disconnect first", () => {
    for (const steps of [FIRST_STEPS, FIRST_STEPS_YOUNG]) {
      expect(steps).toHaveLength(HELP_SECTIONS.length + 2);
      expect(steps[0]).toBe("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
      expect(steps[1]).toMatch(/Help now has the rest/);
      expect(steps[2]).toMatch(/disconnect/);
      expect(steps[3]).toMatch(/bank/);
    }
  });
});
