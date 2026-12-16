import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import styles from "../../components/free-tools/FreeTools.module.css";
import { getGuide } from "../../lib/guides";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";

const web = parsePage(renderToStaticMarkup(EmergencyPage()));
const firstHour = parsePage(renderToStaticMarkup(FirstHourPage()));
const offline = parsePage(readFileSync("mobile/www/emergency.html", "utf8"));
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
const guide = (slug: string) => getGuide(slug)!.body.replace(/\*\*/g, "");
const urgent = /\b(?:999|101|NSPCC)\b/;

// Compare complete instructions within the same incident, including the order of actions.
function instructions(page: typeof web, heading: string): string[] {
  const card = page.querySelectorAll("article, section.card").find(
    (node: typeof web) => text(node.querySelector("h2, h3")) === heading,
  );
  const paragraphs = card.querySelectorAll("p").map(text) as string[];
  return paragraphs.filter(p => urgent.test(p));
}

const blackmail = "Sextortion or blackmail in progress";
const concern = "Worried about a child in general";
const scam = "A scam, fraud, or money lost";
const distress = "Your child is distressed, or at risk of self-harm";
const danger = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
const scotland = "In Scotland, report to Police Scotland on 101.";
const phone = "0808 800 5000 (phone Mon–Fri 10am–4pm)";

describe("emergency signpost and offline help", () => {
  it("leads with the same immediate action", () => {
    const banner = text(web.querySelector(".emergency-band"));
    expect(banner).toBe("If a child is in immediate danger, call 999 now.");
    expect(text(offline.querySelector(".band"))).toBe(banner);
  });

  it.each([blackmail, "Suspected grooming", scam, distress, "A concern connected to school", concern])(
    "keeps the web instructions for %s", heading => {
      const expected = instructions(web, heading);
      expect(expected.length).toBeGreaterThan(0);
      // The mobile card gives each 999 condition its own tap-to-call sentence.
      const mobile = instructions(offline, heading).map(p => p.replace(
        "If anyone is in immediate danger, call 999 now. If someone is threatening violence, call 999 now.",
        danger,
      ));
      expect(mobile).toEqual(expected);
    },
  );

  it("keeps the same urgent instructions in the printable markup of both pages", () => {
    // The browser check in print.mjs also applies the print stylesheet and checks visibility.
    for (const page of [web, firstHour]) {
      const copy = parsePage(page.toString());
      const instructions = () => copy.querySelectorAll(".emergency-band, aside, p, li").map(text)
        .filter((line: string) => urgent.test(line));
      const screen = instructions();
      expect(screen.length).toBeGreaterThan(0);
      for (const node of copy.querySelectorAll(`.no-print, .${styles.screenOnly}, [hidden]`)) node.remove();
      expect(instructions()).toEqual(screen);
      expect(copy.querySelector(`.${styles.printOnly}`)).toBeNull();
    }
  });

  it("puts police before other blackmail actions and dials the displayed numbers", () => {
    for (const page of [web, offline]) {
      const card = page.querySelector("main article, main section.card");
      expect(text(card)).toContain("Stop all contact.");
      expect(text(card).indexOf("999")).toBeLessThan(text(card).indexOf("Stop all contact."));
      expect(text(card)).toContain("If there is no immediate danger, report the blackmail to police on 101 now.");
    }
    for (const link of offline.querySelectorAll('a[href^="tel:"]')) {
      expect(link.getAttribute("href")).toBe("tel:" + text(link).replace(/ /g, ""));
    }
    expect(offline.querySelectorAll('a[href^="tel:"]').map(text).filter((n: string) => /^(999|101|0808)/.test(n)))
      .toEqual(["999", "999", "101", "999", "101", "101", "999", "999", "999", "101", "0808 800 5000"]);
  });
});

describe("shared instructions in first-hour help and free guides", () => {
  it("keeps the urgent first-hour banner and Scottish reporting route", () => {
    expect(text(firstHour.querySelector('[aria-label="Urgent help"]')))
      .toBe("If someone is in danger, or a crime is happening right now, call 999.");
    expect(instructions(web, scam).join(" ")).toContain(scotland);
    expect(text(firstHour.querySelector("#report"))).toContain(scotland);
    for (const slug of ["hi-mum-texts", "parcel-texts"]) expect(guide(slug), slug).toContain(scotland);
  });

  it("gives the same NSPCC phone hours wherever guides give the number", () => {
    const [call, email] = instructions(web, concern);
    expect(call).toBe(`NSPCC Helpline: ${phone}.`);
    expect(email).toContain("help@nspcc.org.uk from 11am to 4pm every day. Email sent outside those hours will not be received.");
    for (const slug of ["cyberbullying", "deepfake-of-your-child"]) expect(guide(slug), slug).toContain(phone);
  });

  it("keeps both 999 conditions ahead of non-emergency police advice", () => {
    expect(instructions(web, blackmail)[0].startsWith(danger)).toBe(true);
    for (const slug of ["cyberbullying", "nudify-apps", "ai-companions", "deepfake-of-your-child"]) {
      const body = guide(slug);
      expect(body, slug).toContain(danger);
      if (slug !== "cyberbullying") {
        expect(body, slug).toContain("101");
        expect(body.indexOf(danger), slug).toBeLessThan(body.indexOf("101"));
      }
    }
    expect(guide("nudify-apps")).toContain("If someone is blackmailing, sexually pressuring or threatening a child and there is no immediate danger, contact the police on 101 now.");
    expect(guide("ai-companions")).toContain("If someone may be sexually pressuring, threatening or grooming your child, contact the police on 101 if there is no immediate danger.");
    expect(guide("deepfake-of-your-child")).toContain("If there is no immediate danger, contact the police on 101 now.");
    expect(guide("hacked-account-or-lost-phone")).toContain("If anyone is in immediate danger, call 999.");
    expect(text(firstHour.querySelector('[aria-labelledby="other"]'))).toContain("If it was stolen, report it to the police on 101.");
    expect(guide("deepfake-of-your-child")).toContain("Call 999 now if someone is in immediate danger or your child needs an emergency ambulance.");
    expect(guide("ai-companions")).toContain("If they may have taken an overdose, have seriously hurt themselves, or you cannot keep them from harm, call 999 and ask for an ambulance now.");
    expect(guide("ai-companions")).toContain("call 999 if their life may be at risk.");
    const followUp = "If you become unsure you can keep them from harm, call 999.";
    expect(instructions(web, distress).join(" ")).toContain(followUp);
    expect(guide("ai-companions")).toContain(followUp);
  });
});
