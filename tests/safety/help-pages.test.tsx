import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { unapproved } from "./approved";
import { parsePage } from "../../scripts/content/free-launch-link-audit.mjs";
import { HOLDS, offlineEmergencyDestination, offlineEmergencyFile, offlineEmergencyPage } from "../../scripts/build-offline-emergency.mjs";
import { APP_MEDICAL_LINE, EMERGENCY_CARDS, EMERGENCY_PAGE, FIRST_HOUR_PAGE, HELP, HELP_PAGES_KEPT_LINES, HELP_PAGES_LINES, helpPagesHeld, NO_VOICE_HELP, ONLINE_HARMS_PAGE, REPORT, SPECIALIST_LINES, plain } from "../../lib/safety/help-pages";
import { urgentLine } from "../../lib/safety/line-fixes";

type Node = ReturnType<typeof parsePage>;
const text = (node: Node): string => node.text.replace(/\s+/g, " ").trim();
const hrefs = (node: Node): [string, string][] => node.querySelectorAll("a").map((a: Node) => [text(a), a.getAttribute("href")]);
const load = async (held: boolean, abuseHeld = true) => {
  vi.resetModules();
  vi.doMock("../../lib/safety/home-abuse-help", async (original) => ({ ...(await original<object>()), homeAbuseHelpHeld: () => abuseHeld }));
  // All five go together, as they do on the day.
  vi.doMock("../../lib/safety/help-pages-held", () => ({ helpPagesHeld: () => held }));
  for (const [file, hold] of HOLDS.slice(1)) vi.doMock(`../../lib/safety/${file}`, async (original) => ({ ...(await original<object>()), [hold]: () => held }));
  const { default: Emergency } = await import("../../app/emergency/page");
  const { default: FirstHour } = await import("../../app/first-hour/page");
  const { default: OnlineHarms } = await import("../../app/topics/online-harms/page");
  const read = (page: React.ReactElement) => parsePage(renderToStaticMarkup(page));
  return { emergency: read(<Emergency />), firstHour: read(<FirstHour />), harms: read(<OnlineHarms />) };
};
afterEach(() => { vi.doUnmock("../../lib/safety/home-abuse-help"); for (const [file] of HOLDS) vi.doUnmock(`../../lib/safety/${file}`); vi.resetModules(); });
/** Every line is there, in the order given. */
const inOrder = (words: string, lines: readonly string[]) => {
  let from = 0;
  for (const line of lines) {
    const at = words.indexOf(line, from);
    expect(at, line).toBeGreaterThan(-1);
    from = at + line.length;
  }
};

describe("the help pages after the joined safeguarding check", () => {
  it("come off hold only once Ben has approved every line", () => {
    if (!helpPagesHeld()) expect(unapproved([...HELP_PAGES_LINES, ...HELP_PAGES_KEPT_LINES(), APP_MEDICAL_LINE])).toEqual([]);
  });

  it("ends the apps' offline page with the line Google Play asks for, after all the help, and leaves it off the website", async () => {
    const offline = readFileSync(await offlineEmergencyFile(), "utf8");
    expect(offline.match(/Consult a healthcare professional/g)).toHaveLength(1);
    expect(offline.indexOf("Consult a healthcare professional")).toBeGreaterThan(offline.indexOf("</main>"));
    const { emergency, firstHour } = await load(false);
    for (const page of [emergency, firstHour]) expect(text(page)).not.toContain(APP_MEDICAL_LINE);
  });

  it("need an approval for every line of every card, wherever its words are written", () => {
    const checked = new Set([...HELP_PAGES_LINES, ...HELP_PAGES_KEPT_LINES()]);
    for (const { title, blocks } of EMERGENCY_CARDS()) for (const line of [title, ...blocks.map(plain)]) expect(checked).toContain(line);
    for (const service of ["0808 808 8000", "0808 800 5000", "0345 6000 459", "help@nspcc.org.uk"]) expect([...checked].some((line) => line.includes(service)), service).toBe(true);
  });

  /** What the pages show that isn't in the lists checked for an approval. */
  const unchecked = async (abuseHeld: boolean) => {
    const pages = await load(false, abuseHeld);
    const { HOME_ABUSE_HELP_LINES } = await import("../../lib/safety/home-abuse-help");
    // Longest first, so a short line can't take a piece out of a longer one.
    const checked = [...HELP_PAGES_LINES, ...HELP_PAGES_KEPT_LINES(), ...(abuseHeld ? [] : HOME_ABUSE_HELP_LINES), urgentLine(), APP_MEDICAL_LINE].sort((a, b) => b.length - a.length);
    /** Every piece of text on the page, wherever it sits: each run of words between two blocks, headers and footers included. */
    const BLOCKS = /^(?:p|li|h\d|div|section|article|aside|header|footer|main|nav|details|summary|button|ul|ol|dl|dt|dd|table|tbody|tr|td|th|label|body|html|br)$/i;
    const left = (page: Node) => {
      const runs = [""];
      const walk = (node: Node) => {
        if (node.nodeType === 3) runs[runs.length - 1] += node.text;
        if (/^(?:head|style|script|svg|title)$/i.test(node.rawTagName ?? "")) return;
        const block = BLOCKS.test(node.rawTagName ?? "");
        if (block) runs.push("");
        for (const child of node.childNodes ?? []) walk(child);
        if (block) runs.push("");
      };
      walk(page);
      return [...new Set(runs.map((run) => {
        let words = run.replace(/\s+/g, " ").trim();
        for (const line of checked) words = words.split(line).join(" ");
        return words.trim();
      }).filter((words) => /\w/.test(words)))];
    };
    // The red band at the top of /first-hour keeps the 999 line Ben signed.
    expect(text(pages.firstHour.querySelector('aside[aria-label="Urgent help"]'))).toBe(urgentLine());
    expect(Boolean(pages.emergency.querySelector("#more-help"))).toBe(!abuseHeld);
    return { emergency: left(pages.emergency), firstHour: left(pages.firstHour), harms: left(pages.harms.querySelector("main section")), apps: left(parsePage(await offlineEmergencyPage())) };
  };
  it("show nothing, in the apps either, that isn't in the lists checked for an approval", async () => {
    const found = await unchecked(true);
    // What is left is approved or registered elsewhere: page furniture, bold labels, and two older lines with one sentence swapped
    // for a checked one. A new entry here means a line that nobody has been asked to approve, so never accept one with -u unread.
    expect(found).toMatchInlineSnapshot(`
      {
        "apps": [
          "<!doctype html>",
          "‹ KeepWise Works offline",
          "General signposting, not legal or professional advice. Checked against the website's emergency page when this version of the app was built.",
        ],
        "emergency": [
          "KeepwiseEmergency signpost",
          "HomePrivacy",
          "Who to contact",
          "There's nothing to sell you here.",
          "This page is free to read. If something urgent is happening, the routes above are the right ones — use them first.",
          "When you're ready, you can read about fake pictures or videos of your child, “nudify” apps or AI companions.",
          "Last checked 3 July 2026 against the National Crime Agency / CEOP, Internet Watch Foundation, NSPCC, Childline, Samaritans, Shout, Report Fraud, GOV.UK police guidance, and the UK Safer Internet Centre. Distress routes (Childline, Shout, Samaritans, NSPCC) re-checked 20 November 2026. Scam, image, grooming and harmful content cards re-checked 21 December 2026, including Take It Down and Report Harmful Content. This is general signposting, not professional, legal, clinical, or emergency advice. Keepwise is not an emergency service, safeguarding authority, legal adviser or clinical service.",
          "Home / Privacy",
        ],
        "firstHour": [
          "KeepwiseThe first hour",
          "Emergency signpostPrivacy",
          "Free · no account · nothing to buy",
          "The first hour after a scam",
          "Short steps after a scam.",
          "1.",
          "2. Call your bank",
          "3. Secure your accounts",
          "4. Write down what happened",
          "5. Report it",
          "6. What rules may apply",
          "7.",
          "1",
          "Step 1:",
          "2",
          "Step 2: Call your bank",
          "3",
          "Step 3: Secure your accounts",
          "4",
          "Step 4: Write down what happened",
          "5",
          "Step 5: Report it",
          "6",
          "Step 6: What rules may apply",
          "A bank transfer you were tricked into making. Since 7 October 2024, UK banks and payment firms have had to reimburse many victims of these scams when the money went by Faster Payments or CHAPS to someone else's UK account, up to £85,000 per claim. Report it straight away. For these reimbursement rules, the deadline is 13 months after the last payment in the claim. They can take off up to £100, and they can refuse in a few cases, such as gross negligence, which is a high bar.   For eligible UK bank transfers through Faster Payments or CHAPS, if that made it significantly harder to protect yourself from this scam when you paid, your bank can't deduct any excess (up to £100) or refuse your claim for gross negligence. An ordinary dispute over goods or services without fraud isn't covered. If you were tricked into paying, report it even if the business is real.",
          "A card payment.",
          "A payment you didn't make or agree to.",
          "Cash, cryptocurrency or gift cards.",
          "If you disagree with your bank, complain to the bank first, then to the free Financial Ombudsman Service.",
          "7",
          "Step 7:",
          "Something else happened?",
          "An account has been hacked",
          "On a device you trust, start recovery in the service's own app or type its website address yourself. Don't use links from unexpected messages. If the service sends a reset link you just requested, check it's genuine before using it. Start with your email account. Change the password if there is one, sign out all other devices, turn on 2-step verification, and check the recovery phone and email. In your email settings, remove any forwarding rules or filters you didn't set up.   The National Cyber Security Centre has step-by-step help.",
          "A phone is lost or stolen",
          "Do one at a time. It is not your fault.",
          "4.",
          "Sources",
          "Last checked 6 December 2026 against: Stop Scams UK (159); Report Fraud and Police Scotland (reporting routes); the Payment Systems Regulator (reimbursement rules and protections for vulnerable customers); the Financial Ombudsman Service; the National Cyber Security Centre; Samaritans. Steps 1 to 3 re-checked 21 December 2026 against Stop Scams UK, Report Fraud, Stop! Think Fraud, the Metropolitan Police, Age UK, Which?, the Financial Conduct Authority and the National Cyber Security Centre. This is general guidance, not legal or financial advice. Keepwise is not an emergency service and can't act for you with your bank or the police.",
          "There's nothing to sell you on this page. Everything here is free.",
          "Home / Emergency signpost / Privacy",
        ],
        "harms": [
          "Grow up AI-wise and online-wise",
          "Online harms",
          "Calm, practical guidance for the harder conversations, with official help routes.",
        ],
      }
    `);
    // The card for someone being hurt at home opens later, with its own list.
    expect(await unchecked(false)).toEqual(found);
  });

  it("reach the apps only when all five switches are off, and stop at any mixture", () => {
    for (let mix = 0; mix < 2 ** HOLDS.length; mix++) {
      const held = HOLDS.map((_, i) => Boolean(mix & (1 << i)));
      if (mix === 0) expect(offlineEmergencyDestination(held)).toBe("mobile/www/emergency.html");
      else if (held.every(Boolean)) expect(offlineEmergencyDestination(held)).toBe("mobile/held/emergency.html");
      else expect(() => offlineEmergencyDestination(held), String(held)).toThrow();
    }
    expect(HOLDS).toHaveLength(5);
  });

  it("say in the register that the owner, not a specialist, reviews the lines Astra wanted a specialist for", () => {
    for (const line of Object.values(SPECIALIST_LINES)) {
      const claim = claims.find((one) => one.wording === line);
      expect(claim?.evidence, line).toContain("never as an independent or professional one");
    }
  });

  it("show nothing new while they are held", async () => {
    const pages = await load(true);
    const live = Object.values(pages).map(text).join(" ");
    // Words the pages already show, kept as they are.
    const reused = [EMERGENCY_PAGE.NOT_FAULT, EMERGENCY_PAGE.PLATFORM_KINDS, EMERGENCY_PAGE.SCHOOL_KINDS, EMERGENCY_PAGE.SAMARITANS, FIRST_HOUR_PAGE.ASK];
    // A heading or link of a few words can be inside an older sentence.
    expect(HELP_PAGES_LINES.filter((line) => line.length > 45 && live.includes(line) && !reused.includes(line as never))).toEqual([]);
    expect(pages.emergency.querySelector("#no-voice")).toBeFalsy();
  });

  it("show every line once they are on", async () => {
    const pages = await load(false);
    const shown = Object.values(pages).map(text).join(" ");
    // The short steps' first sentence is their heading, so it's apart from the rest.
    expect(HELP_PAGES_LINES.filter((line) => line !== FIRST_HOUR_PAGE.SHORT && !shown.includes(line))).toEqual([]);
    inOrder(text(pages.firstHour.querySelector("#easy-read")), FIRST_HOUR_PAGE.SHORT.split(/(?<=scam\.) /));
  });

  it("list every situation before the first card, blackmail first", async () => {
    const { emergency } = await load(false);
    expect(text(emergency.querySelector(".emergency-band"))).toBe(HELP.THRESHOLD);
    const cards = emergency.querySelectorAll("article.emergency-card").map((card: Node) => card.getAttribute("id"));
    expect(cards.slice(0, 2)).toEqual(["no-voice", "child-threatened"]);
    expect(emergency.querySelectorAll('nav[aria-labelledby="situations-title"] a').map((a: Node) => a.getAttribute("href").slice(1))).toEqual(cards.slice(1));
    inOrder(text(emergency), [HELP.THRESHOLD, "Can't speak or hear?", EMERGENCY_PAGE.TITLE, EMERGENCY_PAGE.SITUATIONS, NO_VOICE_HELP.TITLE]);
  });

  it("put 999, then the way to call without speaking, before anything else in each card", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain);
      if (id === "no-voice") continue;
      const first = words.findIndex((line) => /\b999\b/.test(line));
      expect(first, id).toBeLessThanOrEqual(id === "platform" ? 1 : 0);
      expect(words[first + 1], id).toBe(HELP.NO_VOICE);
      const slower = words.findIndex((line) => /\b(101|111|116 123|0800 1111)\b/.test(line) && !/\b999\b/.test(line));
      if (slower > -1) expect(slower, id).toBeGreaterThan(first);
    }
  });

  it("give the picture rule before any question about a picture, a report or a removal service", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain);
      const about = words.findIndex((line) => [EMERGENCY_PAGE.UNSURE, EMERGENCY_PAGE.ORDINARY, EMERGENCY_PAGE.REMOVAL, EMERGENCY_PAGE.IWF, HELP.PICTURE, HELP.OTHER_BULLYING].includes(line as never));
      if (about > -1) expect(words.indexOf(HELP.PICTURE_RULE), id).toBeGreaterThan(-1);
      if (about > -1) expect(words.indexOf(HELP.PICTURE_RULE), id).toBeLessThan(about);
    }
  });

  it("give the Northern Ireland number for networks that can't reach 101 in every card that says to call it", () => {
    for (const { id, blocks } of EMERGENCY_CARDS()) {
      const words = blocks.map(plain).join(" ");
      if (/(?<!18001 |app, enter )\b101\b/.test(words)) expect(words, id).toContain("028 9065 0222");
    }
  });

  it("say what the private help numbers are for, because every warning about a feared person leads there", () => {
    const card = EMERGENCY_CARDS().find(({ id }) => id === "support-options")!.blocks.map(plain);
    expect(card.slice(0, 3)).toEqual([HELP.THRESHOLD, HELP.NO_VOICE, EMERGENCY_PAGE.AFRAID]);
    expect(card[3]).toContain("0808 2000 247");
  });

  it("never ask anyone to keep a picture, a chat or a screenshot as evidence", async () => {
    for (const page of Object.values(await load(false))) {
      expect(text(page)).not.toMatch(/screenshot the|keep (?:the|your|any) (?:chat|messages|emails|evidence)|delete the chat|before you block/i);
    }
  });

  it("ask about the school's own staff, and someone feared at home, before telling either", async () => {
    const { emergency } = await load(false);
    inOrder(text(emergency.querySelector("#image-shared")), [EMERGENCY_PAGE.HOME, HELP.PICTURE_RULE, HELP.STAFF, EMERGENCY_PAGE.ORDINARY, EMERGENCY_PAGE.PICTURE_POLICE, EMERGENCY_PAGE.PUPILS]);
    inOrder(text(emergency.querySelector("#bullying")), [HELP.STAFF, EMERGENCY_PAGE.BULLYING_TEACHER]);
    inOrder(text(emergency.querySelector("#school")), [EMERGENCY_PAGE.SCHOOL_POLICE, EMERGENCY_PAGE.SCHOOL_STAFF, EMERGENCY_PAGE.SCHOOL_HEAD, EMERGENCY_PAGE.SCHOOL_PUPILS]);
  });

  it("ask about someone feared before the platform card says to call or report", () => {
    const words = EMERGENCY_CARDS().find(({ id }) => id === "platform")!.blocks.map(plain);
    const fear = words.indexOf(EMERGENCY_PAGE.PLATFORM_FEAR);
    expect(fear).toBeGreaterThan(words.indexOf(HELP.THRESHOLD));
    for (const later of [EMERGENCY_PAGE.PLATFORM_POLICE, EMERGENCY_PAGE.IWF, EMERGENCY_PAGE.PLATFORM_OTHER]) expect(words.indexOf(later), later).toBeGreaterThan(fear);
  });

  it("warn about a collector, then someone feared, then the screen and the landline, before the bank", async () => {
    const { emergency, firstHour } = await load(false);
    const order = [HELP.COLLECTOR, HELP.PRIVATE, HELP.HANG_UP, HELP.SCREEN, HELP.LANDLINE];
    inOrder(text(emergency.querySelector("#scam")), [...order, EMERGENCY_PAGE.BANK]);
    inOrder(text(firstHour.querySelector("main")), [...order, FIRST_HOUR_PAGE.CALL]);
    inOrder(text(firstHour.querySelector("#easy-read")), [...order, FIRST_HOUR_PAGE.CALL]);
    for (const id of ["stop", "bank", "secure"]) expect(text(firstHour.querySelector(`#${id}`)), id).toContain(HELP.PRIVATE);
  });

  it("send every link somewhere that exists, and dial only numbers that should be dialled", async () => {
    const { emergency, firstHour, harms } = await load(false);
    for (const page of [emergency, firstHour, harms]) for (const [words, to] of hrefs(page)) {
      expect(to, words).toBeTruthy();
      const id = to.startsWith("#") ? to.slice(1) : null;
      if (id) expect(page.querySelector(`[id="${id}"]`), `${words}: ${to}`).toBeTruthy();
      if (to.startsWith("/emergency#")) expect(emergency.querySelector(`[id="${to.split("#")[1]}"]`), `${words}: ${to}`).toBeTruthy();
      if (to.startsWith("/first-hour#")) expect(firstHour.querySelector(`[id="${to.split("#")[1]}"]`), `${words}: ${to}`).toBeTruthy();
      if (/^(?:tel|sms):/.test(to)) expect(to.slice(4), words).toBe(words.replace(/ /g, ""));
      expect(to).not.toMatch(/^tel:(?:159|55|7726|1800[01].*)$/);
    }
    // Someone who can't make a voice call is never sent to one.
    const quiet = emergency.querySelector("#no-voice");
    const dials = quiet.querySelectorAll("p").filter((p: Node) => /BSL|Tap 999|text 999/.test(text(p))).flatMap((p: Node) => hrefs(p).map(([, to]) => to));
    expect(dials).toEqual(["https://999bsl.co.uk/"]);
  });

  it("tell a child on the online harms page who to go to, straight after the picture rule", async () => {
    const { harms } = await load(false);
    inOrder(text(harms.querySelector("main section")), [urgentLine(), HELP.NO_VOICE, HELP.CHECKED, HELP.PICTURE_RULE, ONLINE_HARMS_PAGE.TELL]);
    expect(hrefs(harms.querySelector("main section")).slice(-2)).toEqual([["Get help now", "/emergency"], ["Grooming, secret chats or pressure to meet", "/emergency#grooming"]]);
  });

  it("keep the apps' offline copy built from the same words", async () => {
    const file = readFileSync(await offlineEmergencyFile(), "utf8");
    expect(file, "Run node scripts/build-offline-emergency.mjs").toBe(await offlineEmergencyPage());
    const offline = parsePage(file);
    const cards = offline.querySelectorAll("section.card");
    expect(cards.map((card: Node) => text(card.querySelector("h2")))).toEqual(EMERGENCY_CARDS().map((card) => card.title));
    // Only a paragraph that opens another page of the website is missing, because the apps don't hold those pages.
    const missing = EMERGENCY_CARDS().flatMap((card, i) => card.blocks.map(plain).filter((line) => !text(cards[i]).includes(line)));
    expect(missing).toEqual(["Cyberbullying: what to do first", "What to do in the first hour after a scam"]);
  });
});

describe("someone who follows a link straight to one part of a page", () => {
  it("gets the 999 warning, the way to call without speaking and any earlier step first, in steps 1, 2 and 5", async () => {
    const { firstHour } = await load(false);
    const first = [FIRST_HOUR_PAGE.DIRECT, HELP.NO_VOICE];
    inOrder(text(firstHour.querySelector("#stop")), [...first, HELP.PRIVATE, HELP.HANG_UP]);
    inOrder(text(firstHour.querySelector("#bank")), [...first, FIRST_HOUR_PAGE.BANK_LINK, HELP.PRIVATE, HELP.LANDLINE, FIRST_HOUR_PAGE.CALL]);
    inOrder(text(firstHour.querySelector("#report")), [...first, FIRST_HOUR_PAGE.REPORT_FEAR, HELP.LANDLINE, plain(REPORT.EMERGENCY), plain(REPORT.SCOTLAND), REPORT.OTHERWISE]);
    for (const step of ["#stop", "#bank", "#report"]) expect(hrefs(firstHour.querySelector(step)), step).toContainEqual([HELP.NO_VOICE, "/emergency#no-voice"]);
    expect(hrefs(firstHour.querySelector("#bank"))).toContainEqual(["Follow step 1 first", "#stop"]);
    expect(hrefs(firstHour.querySelector("#report"))).toContainEqual(["Get help privately", "/emergency#support-options"]);
  });
  it("is asked about danger at home before being told to tell an adult, on the picture and blackmail cards", async () => {
    inOrder(text((await load(false)).emergency.querySelector("#child-threatened")), [HELP.NO_VOICE, EMERGENCY_PAGE.DONT_PAY, EMERGENCY_PAGE.HOME, EMERGENCY_PAGE.TELL]);
    inOrder(text((await load(false)).emergency.querySelector("#image-shared")), [HELP.NO_VOICE, EMERGENCY_PAGE.HOME, HELP.TRUSTED]);
  });
  it("can follow every link in the help while the site is closed", async () => {
    const { emergency, firstHour } = await load(false);
    const { openWhileHolding } = await import("../../lib/holding");
    // The corrected /code-word goes on in the same release.
    const links = [emergency, firstHour].flatMap((page) => hrefs(page.querySelector("main"))).map(([, href]) => href.split("#")[0]).filter((href) => href.startsWith("/") && href !== "/code-word");
    expect(links).toContain("/guides/cyberbullying");
    expect(links.filter((href) => !openWhileHolding(href))).toEqual([]);
  });
  it("never dials 101 from the Relay UK app's instruction, because the app has to add its own prefix", async () => {
    const line = (await load(false)).emergency.querySelector("#no-voice").querySelectorAll("p").find((p: Node) => text(p) === NO_VOICE_HELP.NOT_EMERGENCY);
    expect(hrefs(line)).toEqual([]);
  });
});

/** The rules tests/free-tools keeps for the older pages (crisis-route, free-tools and learning-extras), kept by the rebuilt ones. */
describe("the rules the older pages had", () => {
  const easy = (page: Node) => page.querySelector("#easy-read");
  const tapped = (node: Node) => node.querySelectorAll('a[href^="tel:"]').map(text);

  it("make every number a tap-to-call link, and give the reporting and removal services for both ages", async () => {
    const { emergency, firstHour } = await load(false);
    for (const page of [emergency, firstHour]) for (const line of page.querySelectorAll("p, li")) {
      for (const number of text(line).match(/(?<!text )\b(?:999(?! (?:BSL|in the app))|0800 1111|0808 800 5000|116 123|0300 123 2040|0345 6000 459)\b/g) ?? []) expect(tapped(line).join(" "), text(line)).toContain(number);
    }
    const card = (id: string) => hrefs(emergency.querySelector(id)).map(([, href]) => href);
    expect(card("#child-threatened")).toEqual(expect.arrayContaining(["tel:999", "tel:101", "tel:08001111", "tel:116123", "tel:03456000459", "https://www.ceop.police.uk/ceop-reporting/",
      "https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/", "https://takeitdown.ncmec.org/", "https://stopncii.org/"]));
  });

  it("keep the blackmail card's order: 999, don't pay, someone to talk to and the police before either age", async () => {
    inOrder(text((await load(false)).emergency.querySelector("#child-threatened")), [HELP.THRESHOLD, EMERGENCY_PAGE.DONT_PAY, EMERGENCY_PAGE.SAMARITANS, EMERGENCY_PAGE.REPORT_THREATS,
      HELP.PICTURE_RULE, "If you're under 18, or anyone pictured was under 18", EMERGENCY_PAGE.REMOVAL_TITLE, "If you're 18 or over, and everyone pictured was 18 or over", EMERGENCY_PAGE.ADULT_HELPLINE]);
  });

  it("sell nothing, and have no picture without a description", async () => {
    for (const page of Object.values(await load(false))) {
      expect((page.querySelector("main") ?? page).toString()).not.toMatch(/href="\/(?:pricing|checkout|quiz)|data-buy|support@keepwise\.uk/);
      for (const img of page.querySelectorAll("img")) expect(img.getAttribute("alt")).not.toBeUndefined();
    }
  });

  it("offer lost phone help before the scam steps, and lock it before anything else without suggesting an erase", async () => {
    const { firstHour } = await load(false);
    const html = firstHour.toString();
    expect(html.indexOf('href="/guides/hacked-account-or-lost-phone"')).toBeGreaterThan(-1);
    expect(html.indexOf('href="/guides/hacked-account-or-lost-phone"')).toBeLessThan(html.indexOf('aria-label="Steps on this page"'));
    const lost = text(firstHour).split("A phone is lost or stolen")[1].split("Private picture shared or threatened?")[0];
    expect(lost).toMatch(/999.*lost in Find My or Find Hub.*bank.*block the SIM/);
    expect(lost).not.toMatch(/erase/i);
  });

  it("give the official routes for every UK nation, in the short steps too", async () => {
    const { firstHour } = await load(false);
    for (const words of [text(firstHour), text(easy(firstHour))]) {
      for (const route of [/\b159\b/, /Report Fraud online/, /0300 123 2040/, /Police Scotland on 101/, /England and Wales\./, /Northern Ireland\./, /\b7726\b/, /\b999\b/, /116 123/]) expect(words).toMatch(route);
    }
  });

  it("disconnect a watched device, then the bank, then passwords, in the short steps too", async () => {
    const { firstHour } = await load(false);
    for (const words of [text(firstHour.querySelector("#stop")) + text(firstHour.querySelector("#bank")) + text(firstHour.querySelector("#secure")), text(easy(firstHour))]) {
      inOrder(words, ["disconnect that device now", "Never wait to call 999.", "159 never calls you.", "remove only the scammer's app"].filter((line) => words.includes(line)));
      for (const line of ["disconnect that device now", "wait at least 10 to 15 minutes", "159 never calls you.", "remove only the scammer's app"]) expect(words).toContain(line);
      expect(words.search(/disconnect that device now/)).toBeLessThan(words.search(/dial 159 yourself/));
      expect(words.search(/dial 159 yourself/)).toBeLessThan(words.search(/change exposed passwords|Change email then bank passwords/));
      expect(words).not.toMatch(/can't fake|freeze the card in your banking app|wait five minutes|back of your card/);
    }
  });

  it("promise no refund, outcome or time, and give the bank rules and their limits", async () => {
    const { firstHour } = await load(false);
    const words = text(firstHour);
    expect(words).toMatch(/can't tell you whether you'll get money back/);
    expect(text(easy(firstHour))).toMatch(/can't tell you whether you'll get money back/);
    // How long the reader has to report is a fact to give. How soon a bank will pay is not.
    const windows = [...words.matchAll(/[^.]*\bwithin \d+ (?:hours|days|months)[^.]*\./gi)].map(([sentence]) => sentence);
    expect(windows.length).toBeGreaterThan(0);
    for (const sentence of windows) expect(sentence).toMatch(/\breport (?:it )?within 13 months\b/);
    expect(words).not.toMatch(/you will (?:get|be) (?:refunded|reimbursed|paid back)|guarantee/i);
    expect(words).toMatch(/gross negligence, which is a high bar/);
    expect(words).toMatch(/significantly harder to protect yourself from this scam when you paid, your bank can't deduct any excess \(up to £100\) or refuse your claim for gross negligence/);
    expect(words).toMatch(/cash price was more than £100 and no more than £30,000/);
    // The figure for a year's losses isn't on the rebuilt page, so its source isn't either.
    expect(words).not.toMatch(/£576\.4 million|UK Finance/);
  });

  it("give the picture rule before any mention of a screenshot or of writing things down, in the short steps too", async () => {
    const { firstHour } = await load(false);
    for (const part of [firstHour, easy(firstHour)]) {
      const words = text(part);
      expect(words.indexOf("Don't open, save, screenshot, record")).toBeGreaterThan(-1);
      expect(words.search(/screenshot|save (?:the )?messages|keep (?:the )?evidence/i)).toBeGreaterThanOrEqual(words.indexOf("Don't open, save, screenshot, record"));
    }
    const evidence = text(firstHour.querySelector("#evidence"));
    expect(evidence.indexOf("Don't open, save")).toBeLessThan(evidence.indexOf("note what happened"));
    const report = text(firstHour.querySelector("#report"));
    for (const line of report.match(/[^.]*\bforward a scam (?:text|email)[^.]*\./g) ?? [""]) expect(line).toMatch(/already sure it's text only/);
  });

  it("keep the short steps in the page's order, 999 first", async () => {
    const { firstHour } = await load(false);
    inOrder(text(easy(firstHour)), [urgentLine(), "1. Stop contact", "2. Call your bank", "3. Secure your accounts", "4. Note details only if private", "5. Report it"]);
  });
});
