import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EmergencyPage from "../../app/emergency/page";
import FirstHourPage from "../../app/first-hour/page";
import styles from "../../components/free-tools/FreeTools.module.css";
import { claims } from "../../content/claims/register.json";
import { urgentLine } from "../../lib/safety/line-fixes";
import { pictureHelpHeld } from "../../lib/safety/picture-help";
import { EMERGENCY_CARDS, EMERGENCY_PAGE, FIRST_HOUR_PAGE, HELP, helpPagesHeld, plain, REPORT, FIRST_HOUR_REUSED } from "../../lib/safety/help-pages";
import { getGuide } from "../../lib/guides";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";

const web = parsePage(renderToStaticMarkup(EmergencyPage()));
const firstHour = parsePage(renderToStaticMarkup(FirstHourPage()));
const offline = parsePage(readFileSync("mobile/www/emergency.html", "utf8"));
const text = (node: { text: string }) => node.text.replace(/\s+/g, " ").trim();
const guide = (slug: string) => getGuide(slug)!.body.replace(/\*\*/g, "");
const urgent = /\b(?:999|101|NSPCC)\b/;

function dialsDisplayedNumber(link: typeof offline) {
  const numbers = text(link).match(/\d+(?: \d+)*/g) ?? [];
  return numbers.length === 1 && link.getAttribute("href") === "tel:" + numbers[0].replace(/ /g, "");
}

// Compare complete instructions within the same incident, including the order of actions.
function instructions(page: typeof web, heading: string): string[] {
  const card = page.querySelectorAll("article, section.card").find(
    (node: typeof web) => text(node.querySelector("h2, h3")) === heading,
  );
  const paragraphs = card.querySelectorAll("p").map(text) as string[];
  return paragraphs.filter(p => urgent.test(p));
}

/** Whichever page ships: the older ones, or the rebuilt ones once helpPagesHeld() is off. Each check below has its words for both. */
const rebuilt = !helpPagesHeld();
const blackmail = "Sextortion or blackmail in progress";
const concern = "Worried about a child in general";
const scam = "A scam, fraud, or money lost";
const distress = "Your child is distressed, or at risk of self-harm";
const danger = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
const scotland = "In Scotland, report to Police Scotland on 101.";
const phone = "0808 800 5000 (phone Mon–Fri 10am–4pm)";

type Compare = (location: string, reference: string, actual: string) => void;

function compareOffline(compare: Compare) {
  for (const heading of [blackmail, "Suspected grooming", scam, distress, "A concern connected to school", concern]) {
    const expected = instructions(web, heading);
    const mobile = instructions(offline, heading);
    expect(expected.length, heading).toBeGreaterThan(0);
    expect(mobile.length, heading).toBeGreaterThan(0);
    for (let i = 0; i < Math.max(expected.length, mobile.length); i++) {
      compare(`Offline • ${heading} • ${i + 1}`, expected[i] ?? "Absent", mobile[i] ?? "Absent");
    }
  }

  const actions = (page: typeof web) => text(page.querySelector("main article, main section.card"))
    .match(/999|101|Stop replying\./g)?.join(" → ") ?? "Absent";
  compare("Offline • Blackmail order", actions(web), actions(offline));

  // The original parity target gives each blackmail condition its own tap-to-call link.
  const picture = ["999", "101", "101", "101", "101"], bullying = ["999", "101", "101", "101", "0808 800 5000"], school = ["101"];
  const added = (numbers: string[]) => (pictureHelpHeld() ? [] : numbers);
  const target = ["999", "999", "999", "101", ...added(picture), ...added(bullying), "999", "101", "101", "999", "999", "0808 808 8000", "999", "101", ...added(school), "0808 800 5000"];
  const linked = offline.querySelectorAll('a[href^="tel:"]').map(text).filter((n: string) => /^(999|101|0808)/.test(n));
  compare("Offline • Call links", target.join(" → "), linked.join(" → "));
}

function compareGuides(compare: Compare) {
  const report = firstHour.querySelector("#report").querySelectorAll("li").map(text);
  if (rebuilt) expect(report).toContain(plain(REPORT.SCOTLAND));
  else compare("/first-hour", scotland, report.filter((line: string) => line.includes("Scotland")).join(" "));
  for (const slug of ["hi-mum-texts", "parcel-texts"]) {
    compare(slug, scotland, guide(slug).match(/[^.\n]*\bScotland\b[^.\n]*\./g)?.join(" ").trim() ?? "Absent");
  }
  for (const slug of ["cyberbullying", "picture-help"]) {
    compare(`${slug} • Helpline`, phone, guide(slug).match(/0808 800 5000[^.\n]*/g)?.join(" ") ?? "Absent");
  }
  for (const slug of ["cyberbullying", "ai-photo-apps", "ai-companions", "picture-help"]) {
    // Select the police paragraph, not an earlier 999 instruction about medical help.
    const body = guide(slug);
    const line = body.split("\n").find(p => p.includes(slug === "cyberbullying" ? "999" : "101")) ?? "";
    expect(line, slug).toContain("999");
    if (slug !== "cyberbullying") {
      expect(body.indexOf(line) + line.indexOf("999"), slug).toBeLessThan(body.indexOf("101"));
    }
    const deepfake = slug === "picture-help";
    const advice = line.replace(/^- /, "").split(/(?<=[.!?])\s+/)
      .filter(sentence => sentence.includes("999") || (deepfake && sentence.includes("101"))).join(" ");
    const police = "If there is no immediate danger, contact the police on 101 now.";
    compare(`${slug} • Police`, deepfake ? `${danger} ${police}` : danger, advice);
  }
  const contacts = new Set(guide("cyberbullying").match(/999|Childline|NSPCC/g));
  compare("cyberbullying • Order", "999 → Childline → NSPCC", [...contacts].join(" → "));
}

describe("emergency signpost and offline help", () => {
  it("reports only the exact cross-format differences documented for Ben", () => {
    const path = "docs/launch/EMERGENCY-WORDING-MISMATCHES.md";
    // The rebuilt pages and the page in the apps have no differences left to document, only the guides do.
    const documented = readFileSync(path, "utf8").split("\n").filter(line => line.startsWith("| ")).slice(2)
      .filter(line => !rebuilt || !/^\| (?:Offline •|\/first-hour \|)/.test(line));
    const differences: string[] = [];
    const compare: Compare = (location, reference, actual) => {
      if (reference !== actual) differences.push(`| ${location} | ${reference} | ${actual} |`);
    };
    if (rebuilt) for (const { title } of EMERGENCY_CARDS()) expect(instructions(offline, title), title).toEqual(instructions(web, title));
    else compareOffline(compare);
    compareGuides(compare);
    expect(differences, path).toEqual(documented);
  });

  it("keeps the rendered emergency page clear of pending claims", () => {
    expect(checkRenderedClaims("/emergency", text(web), claims)).toEqual([]);
  });

  it("leads with the same immediate action", () => {
    const banner = text(web.querySelector(".emergency-band"));
    expect(banner).toBe(rebuilt ? HELP.THRESHOLD : "If anyone is in immediate danger or someone is threatening violence, call 999 now.");
    if (rebuilt) expect(text(offline.querySelector(".band"))).toBe(banner);
    // The page in the apps keeps its approved line (CLM-971) until the held one replaces it (tests/safety/help-pages.test.tsx).
    expect(["If a child is in immediate danger, call 999 now.", banner]).toContain(text(offline.querySelector(".band")));
  });

  it("keeps the same urgent instructions in the printable markup of both pages", () => {
    // The browser check in print.mjs also applies the print stylesheet and checks visibility.
    for (const page of [web, firstHour]) {
      const copy = parsePage(page.toString());
      // Held in lib/safety/home-abuse-help.ts, and for the screen only on purpose.
      copy.querySelector("#more-help")?.remove();
      const instructions = () => copy.querySelectorAll(".emergency-band, aside, p, li").map(text)
        .filter((line: string) => urgent.test(line));
      const screen = instructions();
      expect(screen.length).toBeGreaterThan(0);
      for (const node of copy.querySelectorAll(`.no-print, .${styles.screenOnly}, [hidden]`)) node.remove();
      // On paper the rebuilt pages leave out repeats of a line, never the only copy of one.
      // The short 999 warning that starts steps 1, 2 and 5 is the longer one at the top of the page, so that one has to be printed.
      const onPaper = (line: string) => line === FIRST_HOUR_PAGE.DIRECT ? HELP.COLLECTOR : line;
      if (rebuilt) for (const line of screen) expect(instructions()).toContain(onPaper(line));
      else expect(instructions()).toEqual(screen);
      expect(copy.querySelector(`.${styles.printOnly}`)).toBeNull();
    }
  });

  it("puts police first on the web and dials the displayed numbers offline", () => {
    const card = text(web.querySelector(rebuilt ? "#child-threatened" : "main article"));
    const [stop, police] = rebuilt ? [EMERGENCY_PAGE.DONT_PAY, EMERGENCY_PAGE.REPORT_THREATS] : ["Stop replying.", "If there is no immediate danger, report the blackmail to police on 101 now."];
    expect(card).toContain(stop);
    expect(card.indexOf("999")).toBeLessThan(card.indexOf(stop));
    expect(card).toContain(police);
    for (const link of offline.querySelectorAll('a[href^="tel:"]')) {
      expect(dialsDisplayedNumber(link), link.toString()).toBe(true);
    }
  });

  it.each([
    '<a href="tel:101">Call 999 now.</a>',
    '<a href="tel:999">Call now.</a>',
    '<a href="tel:999">Call 999 or 101.</a>',
  ])("rejects a mismatched, missing or ambiguous number in %s", (html) => {
    const link = parsePage(html).querySelector("a");
    expect(dialsDisplayedNumber(link)).toBe(false);
  });
});

describe("shared instructions in first-hour help and free guides", () => {
  it("keeps the rendered first-hour page clear of pending claims", () => {
    expect(checkRenderedClaims("/first-hour", text(firstHour), claims)).toEqual([]);
  });

  it("keeps the urgent first-hour banner and Scottish reporting reference", () => {
    expect(text(firstHour.querySelector('[aria-label="Urgent help"]')))
      .toBe(urgentLine());
    expect(instructions(web, scam).join(" ")).toContain(rebuilt ? plain(REPORT.SCOTLAND) : scotland);
  });

  it("keeps the NSPCC phone and email hours on the signpost", () => {
    const lines = instructions(web, concern);
    const [call, email] = rebuilt ? lines.filter((line) => /^NSPCC Helpline|help@nspcc/.test(line)) : lines;
    expect(call).toBe(`NSPCC Helpline: ${phone}.`);
    expect(email).toContain("help@nspcc.org.uk from 11am to 4pm every day. Email sent outside those hours will not be received.");
  });

  it("keeps the incident-specific emergency instructions", () => {
    expect(instructions(web, rebuilt ? EMERGENCY_PAGE.BLACKMAIL : blackmail)[0].startsWith(rebuilt ? HELP.THRESHOLD : danger)).toBe(true);
    expect(guide("ai-photo-apps")).toContain("If someone is blackmailing, sexually pressuring or threatening a child, tell the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.");
    expect(guide("ai-companions")).toContain("If someone may be sexually pressuring, threatening or grooming your child, tell the police. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn't an emergency, call the police on 101 now.");
    expect(guide("hacked-account-or-lost-phone")).toContain("If anyone is in immediate danger or someone is threatening violence, call 999 now.");
    expect(guide("hacked-account-or-lost-phone")).toContain("Call 999 now if the theft is happening now, the person who took the phone may still be nearby, someone has been hurt or threatened, or anyone feels unsafe. In England and Wales, also call 999 if it has only just happened.");
    expect(text(firstHour.querySelector('[aria-labelledby="other"]'))).toContain(rebuilt ? FIRST_HOUR_REUSED.THEFT_REPORT : "If it was stolen, report it to the police on 101.");
    expect(guide("picture-help")).toContain("Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm.");
    expect(guide("ai-companions")).toContain("Call 999 now if there may have been an overdose or serious self-injury, or if you can't keep them from harm.");
    expect(guide("ai-companions")).toContain("call 999 if their life may be at risk.");
    const followUp = "If you become unsure you can keep them from harm, call 999.";
    expect(instructions(web, rebuilt ? EMERGENCY_PAGE.DISTRESS : distress).join(" ")).toContain(rebuilt ? HELP.MEDICAL : followUp);
    expect(guide("ai-companions")).toContain(followUp);
  });
});
