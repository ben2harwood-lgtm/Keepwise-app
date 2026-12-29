import { OfflineNote } from "../components/OfflineNote";
import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("../lib/billing/offers", () => ({ offersAllowed: async () => true, inStoreApp: async () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../lib/guard", () => ({ canAccessLibrary: vi.fn(async () => false) }));

import { canAccessLibrary } from "../lib/guard";
import StartPage from "../app/start/page";
import PlanPage, * as planModule from "../app/plan/page";
import * as planComponents from "../components/FirstPhonePlan";
import {
  DEVICE_ONLY_LINE,
  FirstPhoneQuestionsView,
  QUESTIONS,
  STORAGE_PROBLEM,
  choicesFrom,
  initialQuestionsState,
  questionsReducer,
  type QuestionsAction,
  type QuestionsState,
} from "../components/FirstPhoneQuestions";
import {
  ANSWERS_FILE_NAME,
  BAD_FILE_MESSAGE,
  FirstPhonePlanView,
  LOADED_MESSAGE,
  MEMBER_LINE,
} from "../components/FirstPhonePlan";
import {
  AGE_BANDS,
  PLAN_AGE_LABELS,
  APP_IDS,
  APP_LABELS,
  CHILD_PHONES,
  CHILD_PHONE_LABELS,
  MAX_ANSWERS_FILE_CHARS,
  NO_APPS_LABEL,
  PARENT_PHONES,
  PARENT_PHONE_LABELS,
  STORAGE_KEY,
  parseAnswersFile,
  parseChoices,
  serialiseChoices,
  type AppId,
  type FirstPhoneChoices,
} from "../lib/first-phone/choices";
import { LAST_CHECKED, apps, pairings, steps } from "../lib/first-phone/facts";
import { PLAN_TITLE, assemblePlan, formatDay } from "../lib/first-phone/assemble";
import { buildFirstPhonePlan, publicFacts } from "../lib/first-phone/plan";
import { lintText } from "../lib/content-lint.mjs";
import { LAUNCH_PATHS, isLaunchPath, shouldServe } from "../lib/launch";

const ROOT = join(__dirname, "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");
const RESEARCH = read("docs/launch/research/first-phone-facts-2026-11-11.md");
const FACTS_SRC = read("lib/first-phone/facts.ts");
const ENTRY_HEADING = /^\*\*((?:[AC]\d+b?)|(?:B\d-(?:iPhone|Android)(?: \([^)]+\))?))\. /gm;
const ENTRY_CITATION = /\b((?:[AC]\d+b?)|(?:B\d-(?:iPhone|Android)(?: \((?:search|Android parent)\))?))(?![\w-])/g;
const researchEntries = new Map(
  [...RESEARCH.matchAll(ENTRY_HEADING)].map((m) => {
    const body = RESEARCH.slice(m.index!);
    const status = /^Status:.*$/m.exec(body)!;
    return [m[1], body.slice(0, status.index + status[0].length)];
  }),
);


const text = (html: string) =>
  html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/\s+/g, " ");

/** Every string inside a value, links left out (a link is an address, not wording). */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") { if (!value.startsWith("https://")) out.push(value); }
  else if (Array.isArray(value)) value.forEach((v) => strings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => strings(v, out));
  return out;
}
/** Every https link inside a value. */
function links(value: unknown, out: string[] = []): string[] {
  if (typeof value === "string") { if (value.startsWith("http")) out.push(value); }
  else if (Array.isArray(value)) value.forEach((v) => links(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => links(v, out));
  return out;
}

const SOME_APPS: AppId[] = ["whatsapp", "roblox", "gemini"];
const APP_SETS: AppId[][] = [[], SOME_APPS, [...APP_IDS]];
const ALL_CHOICES: FirstPhoneChoices[] = AGE_BANDS.flatMap((ageBand) =>
  CHILD_PHONES.flatMap((childPhone) =>
    PARENT_PHONES.flatMap((parentPhone) =>
      APP_SETS.map((chosen) => ({ ageBand, childPhone, parentPhone, apps: chosen })))));
const good: FirstPhoneChoices = { ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["whatsapp"] };

/** Rule 4 of LAUNCH_RULES, plus the brief's "never a verdict, a tick, a cross, ready or not ready". */
const BANNED = [
  /\bsafe\b/i, /\bprotect(?:ed|s)?\b/i, /\bverified\b/i, /\bcertified\b/i, /reviewed for you/i,
  /checked by a person/i, /editor-?reviewed/i, /guarantee/i, /\bscores?\b/i, /\bstreaks?\b/i, /\bbadges?\b/i,
  /testimonial/i, /countdown/i, /\bdiscount/i, /under-?16/i, /\bban(?:ned)?\b/i, /\bincident/i,
  /\bready\b/i, /\bverdict\b/i, /\btick(?:ed)?\b/i, /\bcross(?:ed)?\b/i, /[✓✔☑✅✗✘❌]/,
];
function expectCleanWording(sentence: string) {
  for (const re of BANNED) expect(sentence, `${re} in: ${sentence}`).not.toMatch(re);
  expect(lintText(sentence), sentence).toEqual([]);
}

describe("KW-A2 the four choices", () => {
  it("accepts exactly the four keys with allowed values, and puts apps in the fact file's order", () => {
    expect(parseChoices(good)).toEqual(good);
    expect(parseChoices({ ...good, apps: [] })?.apps).toEqual([]);
    expect(parseChoices({ ...good, apps: ["tiktok", "whatsapp"] })?.apps).toEqual(["whatsapp", "tiktok"]);
    for (const c of ALL_CHOICES) expect(parseChoices(c)).toEqual(c);
  });

  it("rejects bad choices: wrong values, missing or extra keys, free text, repeats and non-objects", () => {
    const bad: unknown[] = [
      null, undefined, "11-12", 12, [], [good], () => good,
      {}, { ageBand: "11-12" },
      { ...good, ageBand: "12" }, { ...good, ageBand: "11 to 12" }, { ...good, ageBand: 11 },
      { ...good, childPhone: "ipad" }, { ...good, childPhone: "none" }, { ...good, parentPhone: "windows" },
      { ...good, parentPhone: null }, { ...good, apps: "whatsapp" }, { ...good, apps: null },
      { ...good, apps: ["whatsapp", "whatsapp"] }, { ...good, apps: ["telegram"] }, { ...good, apps: [1] },
      { ...good, apps: ["whatsapp", "my son Sam uses it at school"] },
      { ...good, childName: "Sam" }, { ...good, note: "free text" }, { ...good, version: 1 },
      { ...good, apps: [...APP_IDS, "whatsapp"] },
      { ageBand: good.ageBand, childPhone: good.childPhone, parentPhone: good.parentPhone },
      new (class Choices { ageBand = "11-12"; childPhone = "iphone"; parentPhone = "android"; apps = []; })(),
    ];
    for (const value of bad) {
      expect(parseChoices(value), JSON.stringify(value)).toBeNull();
      expect(() => buildFirstPhonePlan(value), JSON.stringify(value)).toThrow("Invalid first-phone choices");
    }
  });

  it("the answers file holds the four choices only, and a tampered file is rejected", () => {
    const file = serialiseChoices(good);
    expect(Object.keys(JSON.parse(file)).sort()).toEqual(["ageBand", "apps", "childPhone", "parentPhone"]);
    expect(parseAnswersFile(file)).toEqual(good);
    const tampered: unknown[] = [
      "", "not json", "null", "[]", "{", '"11-12"',
      JSON.stringify({ ...good, extra: true }),
      JSON.stringify({ ...good, childName: "Sam" }),
      JSON.stringify({ ...good, ageBand: "12" }),
      JSON.stringify({ ...good, apps: ["whatsapp", "something I typed"] }),
      JSON.stringify({ choices: good }),
      JSON.stringify([good]),
      '{"__proto__":{"x":1},' + file.slice(1),
      file + " ".repeat(MAX_ANSWERS_FILE_CHARS),
      42, null, undefined, good,
    ];
    for (const value of tampered) expect(parseAnswersFile(value), String(value).slice(0, 60)).toBeNull();
  });
});

describe("KW-A2 the fact file", () => {
  const PHONE_HOSTS = { iphone: "support.apple.com", android: "support.google.com" } as const;
  const PHONE_MAKER_HOSTS = ["support.apple.com", "support.google.com", "families.google"];
  const APP_HOSTS: Record<AppId, string[]> = {
    whatsapp: ["www.whatsapp.com", "faq.whatsapp.com"],
    youtube: ["www.youtube.com", "support.google.com"],
    "youtube-kids": ["support.google.com"],
    roblox: ["en.help.roblox.com"],
    minecraft: ["www.minecraft.net", "support.microsoft.com"],
    fortnite: ["safety.epicgames.com", "legal.epicgames.com"],
    snapchat: ["www.snap.com", "parents.snapchat.com"],
    tiktok: ["www.tiktok.com", "support.tiktok.com"],
    instagram: ["help.instagram.com", "familycenter.meta.com"],
    discord: ["discord.com", "support.discord.com"],
    chatgpt: ["openai.com", "help.openai.com"],
    gemini: ["support.google.com"],
    copilot: ["support.microsoft.com"],
  };
  const expectHttpsOn = (url: string, hosts: string[], where: string) => {
    const u = new URL(url);
    expect(u.protocol, `${where}: ${url}`).toBe("https:");
    expect(hosts, `${where}: ${url}`).toContain(u.hostname);
  };

  it("has all six pairings, ten ordered steps for each child phone, and one entry per Part C app", () => {
    expect(pairings.map((p) => p.id).sort()).toEqual([
      "android-android", "android-iphone", "iphone-android", "iphone-iphone", "none-android", "none-iphone",
    ]);
    for (const p of pairings) {
      expect(p.id).toBe(`${p.parentPhone}-${p.childPhone}`);
      for (const list of [p.where, p.can, p.cannot]) expect(list.length, p.id).toBeGreaterThan(0);
    }
    const order = ["date-of-birth", "", "", "approvals", "quiet-period", "content", "contacts", "location", "apps-together", "charging-spot"];
    for (const phone of CHILD_PHONES) {
      expect(steps[phone]).toHaveLength(10);
      steps[phone].forEach((step, i) => {
        expect(step.id.startsWith(`${phone}-`), step.id).toBe(true);
        if (order[i]) expect(step.id).toBe(`${phone}-${order[i]}`);
        for (const field of [step.title, step.whatItIsFor, step.check]) expect(field.length, step.id).toBeGreaterThan(10);
        expect(step.how.length, step.id).toBeGreaterThan(0);
        expect(step.limit.length, step.id).toBeGreaterThan(0);
        expect(step.help.length, step.id).toBeGreaterThan(0);
        expect(Number.isInteger(step.minutes) && step.minutes > 0 && step.minutes <= 30, step.id).toBe(true);
      });
    }
    expect(steps.iphone[1].id).toBe("iphone-family-group");
    expect(steps.iphone[2].id).toBe("iphone-passcode");
    expect(steps.android[1].id).toBe("android-family-link");
    expect(steps.android[2].id).toBe("android-lock");
    expect(apps.map((a) => a.id)).toEqual([...APP_IDS]);
    for (const app of apps) expect(app.name).toBe(APP_LABELS[app.id]);
  });

  it("every fact has an https source on the maker's own domain and a last-checked date", () => {
    for (const p of pairings) {
      expectHttpsOn(p.source, [PHONE_HOSTS[p.childPhone]], p.id);
      for (const url of links(p)) expectHttpsOn(url, PHONE_MAKER_HOSTS, p.id);
      for (const n of p.notSaid) expectHttpsOn(n.link.url, [PHONE_HOSTS[p.childPhone]], p.id);
      expect(p.lastChecked).toBe("2026-11-11");
    }
    for (const phone of CHILD_PHONES) {
      for (const step of steps[phone]) {
        expectHttpsOn(step.source, [PHONE_HOSTS[phone]], step.id);
        for (const h of step.help) expectHttpsOn(h.url, [PHONE_HOSTS[phone]], step.id);
        for (const url of links(step)) expectHttpsOn(url, PHONE_MAKER_HOSTS, step.id);
        expect(step.lastChecked).toBe("2026-11-11");
      }
    }
    for (const app of apps) {
      expect(app.parentPages.length, app.id).toBeGreaterThan(0);
      for (const url of links(app)) expectHttpsOn(url, APP_HOSTS[app.id], app.id);
      expect(app.lastChecked).toBe("2026-11-11");
      expect(app.minAge === null || (Number.isInteger(app.minAge) && app.minAge >= 5 && app.minAge <= 18), app.id).toBe(true);
    }
    expect(LAST_CHECKED).toBe("2026-11-11");
    expect(formatDay(LAST_CHECKED)).toBe("11 November 2026");
  });

  it("every link in the fact file is one the research file records", () => {
    const all = [...new Set(links({ pairings, steps, apps }))];
    expect(all.length).toBeGreaterThan(80);
    for (const url of all) expect(RESEARCH.includes(url), url).toBe(true);
  });

  it("each source and otherSources link belongs to an entry its comment cites", () => {
    const entries = new Map(researchEntries);
    entries.set("Read-first 1", /^1\. [\s\S]*?(?=^2\. )/m.exec(RESEARCH)![0]);
    let inOtherSources = false;
    let checked = 0;
    for (const line of FACTS_SRC.split("\n")) {
      if (/^\s*otherSources: \[/.test(line)) inOtherSources = true;
      if (/^\s*source:/.test(line) || inOtherSources) {
        const comment = line.slice(line.lastIndexOf(" // ") + 4);
        const ids = [...comment.matchAll(ENTRY_CITATION)].map((m) => m[1]);
        if (comment.includes("Read-first 1")) ids.push("Read-first 1");
        const cited = ids.map((id) => entries.get(id) ?? "").join("\n");
        for (const m of line.matchAll(/"(https:\/\/[^" ]+)"/g)) {
          checked++;
          expect(ids.length, line.trim()).toBeGreaterThan(0);
          expect(cited.includes(m[1]), line.trim()).toBe(true);
        }
      }
      if (inOtherSources && line.split(" // ")[0].includes("]")) inOtherSources = false;
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("every research entry cited in a comment exists, and an UNVERIFIED one is only cited as UNVERIFIED", () => {
    const status = new Map<string, string>();
    for (const [id, body] of researchEntries) {
      status.set(id, /^Status: (CONFIRMED|UNVERIFIED)/m.exec(body)![1]);
    }
    expect(status.size).toBe(57);
    let cited = 0;
    for (const line of FACTS_SRC.split("\n")) {
      const comment = line.trim().startsWith("//") ? line : line.includes(" // ") ? line.slice(line.lastIndexOf(" // ")) : "";
      if (!comment) continue;
      for (const m of comment.matchAll(ENTRY_CITATION)) {
        cited++;
        expect(status.has(m[1]), `${m[1]} in: ${line.trim()}`).toBe(true);
        if (status.get(m[1]) === "UNVERIFIED") expect(comment, line.trim()).toContain("UNVERIFIED");
      }
    }
    expect(cited).toBeGreaterThan(250);
    // Every UNVERIFIED point we show sits in a notSaid with the maker's link, never in an instruction.
    for (const id of ["A7", "A8", "A11", "A12", "B7-iPhone (Android parent)", "C1b", "C5b", "C10b"]) {
      expect(FACTS_SRC, id).toContain(`// ${id} (UNVERIFIED`);
    }
    for (const id of ["A21", "A25"]) expect(FACTS_SRC).not.toMatch(new RegExp(`\\b${id}\\b`));
  });

  it("every data line in the fact file names where it came from", () => {
    // A string value in facts.ts is a statement; the line above it, or the line itself, carries the comment.
    const lines = FACTS_SRC.split("\n");
    const start = lines.findIndex((l) => l.includes("PAIRINGS: parent phone"));
    const missing: string[] = [];
    for (let i = start; i < lines.length; i++) {
      const line = lines[i].trim();
      const isSentence = /^(?:(?:whatItIsFor|checkQuestion|check|parentNote|ageLine|text|stepsNote): )?"(?!https).{26,}",?(?: \/\/.*)?$/.test(line);
      if (!isSentence) continue;
      const own = /"\s*,?\s*\/\/ \S/.test(line);
      let above = i - 1;
      while (above > 0 && /^\s*(?:whatItIsFor|check|parentNote|ageLine|text|stepsNote|notSaid|how|limit|conditions|where|can|cannot)?:?\s*[\[{]?$/.test(lines[above])) above--;
      const prior = lines[above].trim().startsWith("//");
      if (!own && !prior) missing.push(`${i + 1}: ${line.slice(0, 70)}`);
    }
    expect(missing).toEqual([]);
  });

  it("iPhone steps give the version 27 names and route first, then one line for older software", () => {
    const withEarlierNames = ["iphone-family-group", "iphone-passcode", "iphone-quiet-period", "iphone-content", "iphone-contacts"];
    for (const step of steps.iphone) {
      // The website step names each version (outside check R29, 27 Dec 2026).
      const older = step.how.filter((line) => /^On (?:older iPhone software:|iOS 26 or 18,)/.test(line));
      if (withEarlierNames.includes(step.id)) {
        expect(older, step.id).toHaveLength(1);
        expect(step.how[step.how.length - 1], step.id).toBe(older[0]);
      } else if (["iphone-date-of-birth", "iphone-approvals", "iphone-location"].includes(step.id)) {
        // Corrected 27 Dec 2026 (outside check J02-2, J02-14): two of these steps do have a route on older software.
        const fallback = step.id === "iphone-date-of-birth"
          ? "On older iPhone software: you can check and correct the birthday in a web browser at account.apple.com."
          : step.id === "iphone-approvals"
            ? "On older iPhone software: Settings > Family > [child's name] > Ask To Buy > Turn on Ask to Buy."
            : "On older iPhone software: see Apple's page for the route.";
        expect(older, step.id).toEqual([fallback]);
        expect(step.how[step.how.length - 1], step.id).toBe(fallback);
      } else expect(older, step.id).toHaveLength(0);
      for (const line of step.how.slice(0, -1)) expect(line, step.id).not.toMatch(/\bDowntime\b|\bApp Limits\b|Communication Limits/);
    }
    const familyGroup = steps.iphone.find((s) => s.id === "iphone-family-group")!;
    expect(familyGroup.how[familyGroup.how.length - 1]).toBe("On older iPhone software: the controls use the earlier names Downtime and App Limits. If your screen shows the old layout, use Apple's iOS 26 Screen Time guide in the help links for this step.");
    expect(familyGroup.help).toContainEqual(expect.objectContaining({
      url: "https://support.apple.com/en-gb/guide/iphone/ipha200da319/26/ios/26",
    }));
    const quiet = steps.iphone.find((s) => s.id === "iphone-quiet-period")!;
    expect(quiet.whatItIsFor).toContain("Screen Time Schedule");
    expect(quiet.how.join(" ")).toMatch(/Settings > Family > \[child's name\].*Screen Time Schedule.*Time Allowances.*On older iPhone software: the names are Downtime, App Limits and Always Allowed/);
    expect(steps.iphone.find((s) => s.id === "iphone-passcode")!.how.join(" "))
      .toMatch(/Settings > Family > \[child's name\] > Passcode & Management > Lock Screen Time Settings.*On older iPhone software: Settings > Screen Time > \[family member\] > Manage Screen Time > Lock Screen Time Settings/);
    expect(steps.iphone.find((s) => s.id === "iphone-contacts")!.how.join(" ")).toMatch(/Allowed Contacts.*On older iPhone software: .*Communication Limits/);
    for (const step of steps.android) expect(step.how.join(" "), step.id).not.toContain("On older iPhone software");
  });

  it("says exactly what is confirmed for a parent without an Apple device, and \"Apple's pages do not say\" for the rest", () => {
    for (const id of ["android-iphone", "none-iphone"] as const) {
      const p = pairings.find((x) => x.id === id)!;
      const where = p.where.join(" ");
      expect(where).toContain("Most of Apple's instructions are for a parent using their own iPhone, iPad or Mac. If you have no Apple device, Apple says you can still create a Child Account directly on your child's iPhone.");
      expect(where).toContain("The other route Apple documents is to set Screen Time on your child's iPhone itself, locked with a Screen Time passcode.");
      expect(where).toContain("Settings > Screen Time > Passcode & Management > Lock Screen Time Settings");
      expect(p.cannot.join(" ")).toContain("In the UK a child under 13 cannot have an Apple Account without a parent's help and consent, and must be in a Family Sharing group.");
      // One of the two gaps is now answered (outside check R28 to R32, 27 Dec 2026).
      expect(p.notSaid.filter((n) => n.text.startsWith("Apple's pages do not say")).length).toBeGreaterThanOrEqual(1);
      expect(p.notSaid.map((n) => n.text).join(" ")).toContain("Apple explains how to start a family");
      expect(p.stepsNote).toContain("written for a parent's own iPhone, iPad or Mac");
      // No instruction of ours sits beside an unverified point: only the statement and Apple's link.
      for (const n of p.notSaid) expect(n.text).not.toMatch(/\byou (?:can|should|could|must)\b|\btry\b/i);
    }
    const android = pairings.find((x) => x.id === "android-iphone")!;
    expect(android.where[1]).toBe("No Apple page we read describes an Android app for parents.");
    expect(android.notSaid.map((n) => n.text).join(" ")).toContain("Apple's pages do not describe following a child's location from an Android phone.");
  });

  it.each(["android-iphone", "none-iphone"] as const)("%s keeps family-only capabilities conditional and links the unknown case", (id) => {
    const pairing = buildFirstPhonePlan({ ...good, parentPhone: id === "android-iphone" ? "android" : "none" }).pairing;
    for (const line of pairing.can) {
      if (/Ask to Buy|\bapprov\w*|Ask to Browse|Allowed Contacts|family member|Find Devices|iCloud\.com/i.test(line)) {
        expect(line, id).toMatch(/^Where a family group is set up,/);
      }
    }
    expect(pairing.cannot).toContain("Where a family group is set up, Apple says a parent who is with the child can approve a request on the child's phone: for an app, open it in the App Store, tap Approve and enter the parent's Apple Account password; for a website or more time, enter the Screen Time passcode.");
    expect(pairing.cannot).toContain("Where a family group is set up, Find Devices on iCloud.com can look for a family member's missing device. It only shows where the device is if it was already sharing its location.");
    expect(pairing.notSaid).toContainEqual({
      text: "Apple's pages do not say whether Ask to Buy, Ask to Browse or Allowed Contacts can be used without a family group. Every Apple page for those three starts from the parent's device and a family group.",
      link: { label: "Apple's page on Screen Time on the phone itself", url: "https://support.apple.com/en-gb/guide/iphone/iphbfa595995/ios" },
    });
  });

  it("uses the confirmed on-device route for a parent with no smartphone, and for Android 17", () => {
    const none = pairings.find((x) => x.id === "none-android")!;
    expect(none.where.join(" ")).toContain("Settings > Parental controls > Set up parental controls PIN");
    expect(none.where.join(" ")).toContain("They need no parent app and no parent phone.");
    expect(none.cannot.join(" ")).toContain("need Android 17 or later");
    expect(none.stepsNote).toContain("Family Link app on a parent's phone");
    for (const id of ["iphone-android", "android-android"] as const) {
      expect(pairings.find((x) => x.id === id)!.can.join(" ")).toContain("Settings > Parental controls > Set up parental controls PIN");
    }
  });

  it("states the paid-content limit for an iPhone parent, and what Google's pages say about iPhone software", () => {
    const p = pairings.find((x) => x.id === "iphone-android")!;
    expect(p.cannot[0]).toBe("On an iPhone you can only approve a request for paid content on your child's phone itself.");
    const software = p.notSaid.find((n) => n.text.includes("iOS 16 or later"))!;
    expect(software.text).toContain("The App Store says the Family Link app needs iOS 17 or later.");
    expect(software.link.url).toBe("https://support.google.com/families/answer/7101025?hl=en-GB");
  });

  it("gives app ages and conditions as the makers state them, and only a link where the UK position is not stated", () => {
    const by = (id: AppId) => apps.find((a) => a.id === id)!;
    expect(apps.filter((a) => a.minAge === 13).map((a) => a.id)).toEqual(
      ["whatsapp", "youtube", "snapchat", "tiktok", "instagram", "discord", "chatgpt", "gemini", "copilot"]);
    expect(by("roblox").minAge).toBe(5);
    for (const id of ["youtube-kids", "minecraft", "fortnite"] as const) expect(by(id).minAge).toBeNull();
    expect(by("whatsapp").ageLine).toBe("WhatsApp's UK terms say 13 or over to use it on your own.");
    expect(by("whatsapp").notSaid!.text).toContain("It does not say whether they are available in the UK today.");
    expect(by("discord").ageLine).toContain("13 or over, or higher where a country requires it");
    expect(by("discord").notSaid!.text).toContain("no UK line");
    expect(by("minecraft").notSaid!.text).toContain("does not say");
    expect(by("fortnite").notSaid!.text).toContain("does not name the UK's age of digital consent");
    for (const app of apps) if (app.notSaid) expect(app.notSaid.link.url.startsWith("https://")).toBe(true);
  });
});

describe("KW-A2 the plan function", () => {
  it("builds the plan for every pairing and age band, with no apps, some apps and all apps", () => {
    expect(ALL_CHOICES).toHaveLength(5 * 2 * 3 * 3);
    for (const choices of ALL_CHOICES) {
      const plan = buildFirstPhonePlan(choices);
      const where = JSON.stringify(choices);
      expect(Object.keys(plan).slice(0, 7)).toEqual(["title", "choices", "summary", "pairing", "steps", "apps", "laterStages"]);
      expect(plan.title).toBe("Before you hand it over");
      expect(plan.choices).toEqual(choices);
      expect(plan.pairing.id, where).toBe(`${choices.parentPhone}-${choices.childPhone}`);
      const hide = choices.childPhone === "iphone" && choices.parentPhone !== "iphone";
      expect(plan.steps, where).toEqual(steps[choices.childPhone].map((s) => hide && s.checkOnParentAppleDevice ? { ...s, checkHidden: true } : s));
      expect(plan.apps.map((a) => a.id), where).toEqual(choices.apps);
      for (const line of plan.apps) {
        const fact = apps.find((a) => a.id === line.id)!;
        expect(line.line).toBe(`${fact.ageLine} Your age band is ${PLAN_AGE_LABELS[choices.ageBand]}.`);
        expect(line.source).toBe(fact.source);
      }
      expect(plan.laterStages).toEqual([
        { id: "agree-together", title: "Agree together", date: null },
        { id: "recheck-30-day", title: "30-day re-check", date: null },
      ]);
      expect(plan.summary).toContain(PLAN_AGE_LABELS[choices.ageBand]);
      expect(plan.lastChecked).toBe("2026-11-11");
      expect(plan.sources).toHaveLength(1 + 10 + choices.apps.length);
      for (const group of plan.sources) expect(group.urls.length).toBe(new Set(group.urls).size);
    }
  });

  it("words an app line as facts only", () => {
    const plan = buildFirstPhonePlan(good);
    expect(plan.apps[0].line).toBe("WhatsApp's UK terms say 13 or over to use it on your own. Your age band is 11 to 12.");
    expect(buildFirstPhonePlan({ ...good, ageBand: "5-10", apps: ["roblox"] }).apps[0].line)
      .toBe("Roblox's terms say accounts are open from age 5. Your age band is 5 to 10.");
  });

  it("uses no clock: the same choices give the same plan, and only a passed-in date dates the re-check", () => {
    expect(buildFirstPhonePlan(good)).toEqual(buildFirstPhonePlan(good));
    expect(buildFirstPhonePlan(good, "2026-11-11").laterStages[1].date).toBe("2026-12-11");
    expect(buildFirstPhonePlan(good, "2026-12-25").laterStages[1].date).toBe("2027-01-24");
    expect(buildFirstPhonePlan(good, "2028-02-01").laterStages[1].date).toBe("2028-03-02");
    for (const bad of ["today", "11/11/2026", "2026-02-30", "2026-13-01", ""]) {
      expect(() => buildFirstPhonePlan(good, bad), bad).toThrow("Not a date");
    }
    const src = read("lib/first-phone/assemble.ts") + read("lib/first-phone/plan.ts") + read("lib/first-phone/choices.ts") + FACTS_SRC;
    expect(src).not.toMatch(/Date\.now|new Date\(\)|localStorage|sessionStorage|document\.|window\./);
  });

  it("every sentence the function can produce passes the wording rules", () => {
    const seen = new Set<string>();
    for (const choices of ALL_CHOICES) for (const s of strings(buildFirstPhonePlan(choices, "2026-11-11"))) seen.add(s);
    for (const s of strings({ pairings, steps, apps })) seen.add(s);
    for (const s of [MEMBER_LINE, DEVICE_ONLY_LINE, STORAGE_PROBLEM, BAD_FILE_MESSAGE, LOADED_MESSAGE, NO_APPS_LABEL, PLAN_TITLE, ...QUESTIONS]) seen.add(s);
    expect(seen.size).toBeGreaterThan(350);
    for (const s of seen) expectCleanWording(s);
    expect(lintText([...seen].join("\n"))).toEqual([]);
  });

  it("the facts handed to the free page carry no how, limit or check", () => {
    for (const phone of CHILD_PHONES) {
      expect(publicFacts.steps[phone]).toHaveLength(10);
      for (const step of publicFacts.steps[phone]) {
        const flag = step.id in PARENT_DEVICE_CHECKS ? ["checkOnParentAppleDevice"] : [];
        expect(Object.keys(step).sort()).toEqual([...flag, "checkQuestion", "id", "lastChecked", "minutes", "otherSources", "source", "title", "whatItIsFor"].sort());
      }
    }
    const sent = JSON.stringify(publicFacts);
    for (const phone of CHILD_PHONES) {
      for (const step of steps[phone]) {
        for (const line of [...step.how, ...step.limit, step.check]) expect(sent.includes(JSON.stringify(line).slice(1, -1)), line).toBe(false);
      }
    }
    for (const choices of ALL_CHOICES) {
      const free = assemblePlan(publicFacts, choices);
      const full = buildFirstPhonePlan(choices);
      expect(free.pairing).toEqual(full.pairing);
      expect(free.apps).toEqual(full.apps);
      expect(free.steps.map((s) => [s.id, s.title, s.whatItIsFor, s.minutes])).toEqual(full.steps.map((s) => [s.id, s.title, s.whatItIsFor, s.minutes]));
    }
  });
});

function elements(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    if (child.type === OfflineNote) return []; // a hook-using client note; rendered by renderToStaticMarkup instead
    if (typeof child.type === "function") {
      return elements((child.type as (props: unknown) => ReactNode)(child.props));
    }
    return [child, ...elements(child.props.children)];
  });
}
function harness(initial: QuestionsState = initialQuestionsState) {
  let state = initial;
  let finished: FirstPhoneChoices | null = null;
  const dispatch = (action: QuestionsAction) => { state = questionsReducer(state, action); };
  const tree = () => FirstPhoneQuestionsView({ state, onAction: dispatch, onFinish: (c) => { finished = c; } });
  const buttons = () => elements(tree()).filter((e) => e.type === "button");
  return {
    state: () => state,
    finished: () => finished,
    html: () => renderToStaticMarkup(tree()),
    labels: () => buttons().map((b) => String(b.props.children)),
    button: (label: string) => buttons().find((b) => b.props.children === label),
    click(label: string) {
      const found = buttons().find((b) => b.props.children === label);
      expect(found, label).toBeDefined();
      found!.props.onClick();
    },
  };
}

describe("KW-A2 /start: four questions, one screen each", () => {
  it("replaces the July safety check with question 1 of 4 and says where the answers stay", () => {
    const html = renderToStaticMarkup(StartPage());
    const t = text(html);
    expect(t).toContain("Question 1 of 4");
    expect(t).toContain(QUESTIONS[0]);
    for (const label of ["5 to 10", "11 to 12", "13 to 14", "15 to 16", "17 to 18"]) expect(t).toContain(label);
    expect(t).toContain("Your answers stay on this device. We never receive them.");
    expect(t).not.toMatch(/safety check|Household System|What we ask, and what we never ask/i);
    // Only the hidden picker for an answers file they downloaded (components/FirstPhoneQuestions.tsx).
    expect(html.replace(/<input type="file"[^>]*hidden=""[^>]*>/, "")).not.toMatch(/<form|<input|<textarea|<select/);
    // The shared site footer (KW-D2P) carries the approved "not ... a guarantee" disclaimer, which content-lint allows;
    // the banned-word scan covers the page's own words, outside that footer.
    const own = text(html.replace(/<footer[\s\S]*<\/footer>/, ""));
    for (const re of BANNED) expect(own, String(re)).not.toMatch(re);
    expect(read("app/start/page.tsx")).not.toMatch(/import[^;]*StartSafetyCheck/);
    expect(statSync(join(ROOT, "components/StartSafetyCheck.tsx")).isFile()).toBe(true);
  });

  it("walks the four screens with the exact labels, a back button and the progress line", () => {
    const h = harness();
    expect(h.labels()).toEqual(["5 to 10", "11 to 12", "13 to 14", "15 to 16", "17 to 18", "Back"]);
    expect(h.button("Back")!.props.disabled).toBe(true);
    h.click("11 to 12");
    expect(text(h.html())).toContain("Question 2 of 4");
    expect(h.labels()).toEqual(["iPhone", "Android (Samsung, Pixel and most others)", "Back"]);
    h.click("Back");
    expect(text(h.html())).toContain("Question 1 of 4");
    expect(h.button("11 to 12")!.props["aria-pressed"]).toBe(true);
    h.click("11 to 12");
    h.click("Android (Samsung, Pixel and most others)");
    expect(text(h.html())).toContain("Question 3 of 4");
    expect(h.labels()).toEqual(["iPhone", "Android", "I don't have a smartphone", "Back"]);
    h.click("I don't have a smartphone");
    expect(text(h.html())).toContain("Question 4 of 4");
    expect(h.labels()).toEqual([...APP_IDS.map((id) => APP_LABELS[id]), "None yet or not sure", "Back", "See my plan"]);
    expect(h.button("See my plan")!.props.disabled).toBe(true);
    h.click("See my plan");
    expect(h.finished()).toBeNull();
    h.click("TikTok");
    h.click("WhatsApp");
    h.click("See my plan");
    expect(h.finished()).toEqual({ ageBand: "11-12", childPhone: "android", parentPhone: "none", apps: ["whatsapp", "tiktok"] });
    for (const b of elements(FirstPhoneQuestionsView({ state: h.state(), onAction: () => {}, onFinish: () => {} })).filter((e) => e.type === "button")) {
      expect(b.props.type).toBe("button");
    }
  });

  it("\"None yet or not sure\" clears the apps, and picking an app clears it", () => {
    const h = harness({ ...initialQuestionsState, step: 3, ageBand: "13-14", childPhone: "iphone", parentPhone: "iphone" });
    h.click("Roblox");
    h.click("None yet or not sure");
    expect(h.state().apps).toEqual([]);
    expect(choicesFrom(h.state())).toEqual({ ageBand: "13-14", childPhone: "iphone", parentPhone: "iphone", apps: [] });
    h.click("Roblox");
    expect(h.state().noApps).toBe(false);
    h.click("Roblox");
    expect(choicesFrom(h.state())).toBeNull();
    expect(choicesFrom(initialQuestionsState)).toBeNull();
    const restored = questionsReducer(initialQuestionsState, { type: "restore", choices: good });
    expect(restored.step).toBe(0);
    expect(choicesFrom(restored)).toEqual(good);
    expect(PARENT_PHONE_LABELS.none).toBe("I don't have a smartphone");
    expect(CHILD_PHONE_LABELS.android).toBe("Android (Samsung, Pixel and most others)");
  });
});

/** iPhone steps whose check is run on the parent's own Apple device (lib/first-phone/facts.ts). */
const PARENT_DEVICE_CHECKS = { "iphone-family-group": 1, "iphone-approvals": 1, "iphone-contacts": 1, "iphone-location": 1 };

describe("flagged checks", () => {
  it("flags exactly the iPhone checks run on the parent's own Apple device", () => {
    expect(steps.iphone.filter((s) => s.checkOnParentAppleDevice).map((s) => s.id)).toEqual(Object.keys(PARENT_DEVICE_CHECKS));
    expect(steps.android.some((s) => s.checkOnParentAppleDevice)).toBe(false);
  });
});

describe("KW-A2 /plan", () => {
  const visitor = (choices: FirstPhoneChoices) =>
    renderToStaticMarkup(<FirstPhonePlanView sales plan={assemblePlan(publicFacts, choices, "2026-11-11")} isMember={false} />);
  const member = (choices: FirstPhoneChoices) =>
    renderToStaticMarkup(<FirstPhonePlanView sales plan={assemblePlan(publicFacts, choices, "2026-11-11")} isMember />);

  it("is on the launch list", () => {
    expect(LAUNCH_PATHS).toContain("/plan");
    expect(isLaunchPath("/plan")).toBe(true);
    expect(shouldServe("/plan", undefined)).toBe(true);
    expect(shouldServe("/planner", undefined)).toBe(false);
  });

  it("B3: is worked out per request, so a signed-in member is never served the visitors' copy built in advance", () => {
    expect((planModule as { dynamic?: string }).dynamic).toBe("force-dynamic");
  });

  it("has one distinct heading for the questions, the missing plan and the saved plan", async () => {
    const start = renderToStaticMarkup(StartPage());
    const plan = renderToStaticMarkup(await PlanPage());
    const headings = (html: string) => html.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/g) ?? [];
    const questions = headings(start);
    expect(questions).toHaveLength(1);
    expect(start).toContain('<main id="no-plan" class="group">');
    expect(text(questions[0]!).trim()).toBe("Start your first-phone plan");
    // Another tab may have a plan open, so nothing is said about the whole device (Astra roll-24 Q04 J01-15).
    expect(start).not.toContain("on this device yet");
    expect(headings(plan).map((heading) => text(heading).trim())).toEqual(["Before you hand it over"]);
  });

  it.each(["r0m", "r1"])("%s respects checkout availability once saved answers load", async (release) => {
    vi.stubEnv("KEEPWISE_RELEASE", release);
    const saved = vi.spyOn(planComponents, "FirstPhonePlan").mockImplementation(({ facts, ...props }) =>
      <FirstPhonePlanView {...props} plan={assemblePlan(facts, good)} />);
    try {
      const html = renderToStaticMarkup(await PlanPage());
      expect(html).toContain("data-boundary");
      if (release === "r0m") {
        expect(html).not.toMatch(/href="\/checkout\/|£/);
        expect(saved.mock.calls[0][0].children).toBeFalsy();
      } else {
        expect(html).toContain('href="/checkout/system"');
      }
    } finally { saved.mockRestore(); vi.unstubAllEnvs(); }
  });

  it("with no saved answers the page shows no plan, only the way to /start", async () => {
    const html = renderToStaticMarkup(await PlanPage());
    expect(canAccessLibrary).toHaveBeenCalled();
    expect(html).toContain("data-plan-waiting");
    expect(html).toContain('href="/start"');
    expect(html).not.toContain("data-pairing");
    expect(text(html)).toContain("Before you hand it over");
    const src = read("components/FirstPhonePlan.tsx");
    expect(src).toMatch(/if \(!saved\) \{\s*showing\.current = null;\s*setPlan\(null\);\s*if \(!problem \|\| !unreadable\) window\.location\.replace\("\/start#no-plan"\);/);
  });

  it("shows the pairing note first, in its own box, then steps with title, purpose and time", () => {
    for (const choices of ALL_CHOICES.filter((c) => c.apps.length === 3)) {
      const html = visitor(choices);
      const order = ["data-pairing", "data-steps", "data-member-box", "data-apps", "data-later", "data-sources", "data-answers"].map((m) => html.indexOf(m));
      expect(order.every((n) => n > 0), JSON.stringify(choices)).toBe(true);
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      const t = text(html);
      const plan = buildFirstPhonePlan(choices);
      expect(t).toContain(plan.pairing.title);
      for (const line of [...plan.pairing.where, ...plan.pairing.can, ...plan.pairing.cannot]) expect(t, line).toContain(line);
      for (const n of plan.pairing.notSaid) {
        expect(t).toContain(n.text);
        expect(html).toContain(`href="${n.link.url.replace(/&/g, "&amp;")}"`);
      }
      for (const step of plan.steps) {
        expect(t).toContain(step.title);
        expect(t).toContain(step.whatItIsFor);
        expect(t).toContain(`About ${step.minutes} minutes`);
        // how, limit and check are for members and are not on this page for anyone
        for (const line of [...step.how, ...step.limit, step.check]) expect(t.includes(line), line).toBe(false);
      }
      for (const app of plan.apps) {
        expect(t).toContain(app.line);
        for (const page of app.parentPages) expect(html).toContain(`href="${page.url}"`);
      }
      expect(t).toContain("Agree together");
      expect(t).toContain("30-day re-check");
      expect(t).toContain("Provisional: 30 days from today is 11 December 2026.");
      expect(t).toContain("Sources last checked 11 November 2026");
      expect(html).toContain(`href="${plan.pairing.source.replace(/&/g, "&amp;")}"`);
      for (const step of plan.steps) expect(html).toContain(`href="${step.source.replace(/&/g, "&amp;")}"`);
      for (const re of BANNED) expect(t, `${re} ${JSON.stringify(choices)}`).not.toMatch(re);
      expect(html).not.toMatch(/<form|<textarea|<select|\?answers|href="\/plan\?|href="\/start\?/);
    }
  });

  it("shows what each step can confirm and names the missing date-of-birth check for both phones", () => {
    for (const childPhone of CHILD_PHONES) {
      const maker = childPhone === "iphone" ? "Apple" : "Google";
      const noCheck = `There is no check for this step in the ${maker} guidance we used.`;
      for (const render of [visitor, member]) {
        // A parent on the same maker's phone, so every check is shown (a parent without an iPhone is tested below).
        const page = text(render({ ...good, childPhone, parentPhone: childPhone }));
        expect(page.split(noCheck)).toHaveLength(2);
        for (const step of steps[childPhone]) {
          if (step.check.includes("give no check for this step")) {
            expect(step.id).toBe(`${childPhone}-date-of-birth`);
            expect(step.checkQuestion).toBeNull();
          } else {
            expect(step.checkQuestion, step.id).toMatch(/\?$/);
          }
          expect(page, step.id).toContain(`${step.whatItIsFor} ${step.checkQuestion ?? noCheck} About ${step.minutes} minutes`);
        }
      }
    }
  });

  // Flow review, 23 Dec 2026: the plan tells these parents Apple's steps are written for a parent's own iPhone, iPad or
  // Mac, so it doesn't then ask them checks run on one. Those steps show no check line at all, never a false "no check".
  it.each(["android", "none"] as const)("a %s parent of an iPhone child sees no check that needs their own Apple device", (parentPhone) => {
    for (const render of [visitor, member]) {
      const page = text(render({ ...good, childPhone: "iphone", parentPhone }));
      for (const step of steps.iphone) {
        if (step.id in PARENT_DEVICE_CHECKS) {
          expect(page, step.id).not.toContain(step.checkQuestion!);
          expect(page, step.id).toContain(`${step.whatItIsFor} About ${step.minutes} minutes`);
        } else {
          expect(page, step.id).toContain(`${step.whatItIsFor} ${step.checkQuestion ?? "There is no check for this step in the Apple guidance we used."} About`);
        }
      }
      expect(page).not.toMatch(/on your Apple device|reach you in Messages|your Family Sharing group\?/);
      expect(page.split("There is no check for this step in the Apple guidance we used.")).toHaveLength(2);
    }
  });

  it("a visitor sees the buy box and the membership line; a member sees a button to the set-up steps", () => {
    const v = visitor(good);
    expect(text(v)).toContain("Membership shows you how to do each step and run the checks where available. It also includes your family agreement and printable pack.");
    expect(v.match(/data-buy-box/g)).toHaveLength(1);
    expect(v).toContain('href="/checkout/system"');
    expect(v).not.toContain('href="/library/first-phone"');
    expect(text(v)).toContain("KeepWise is for prevention planning, not emergency help");
    const m = member(good);
    expect(m).toContain('href="/library/first-phone"');
    expect(m).not.toContain("data-buy-box");
    expect(m).not.toContain("/checkout/");
    for (const step of steps.iphone) for (const line of [...step.how, ...step.limit, step.check]) expect(text(m).includes(line), line).toBe(false);
  });

  it("has the three small buttons, the device line, and a plain line when no apps were chosen", () => {
    const calls: string[] = [];
    const tree = FirstPhonePlanView({ sales: true,
      plan: assemblePlan(publicFacts, { ...good, apps: [] }), isMember: false, message: BAD_FILE_MESSAGE,
      onDownload: () => calls.push("download"), onLoad: () => calls.push("load"), onClear: () => calls.push("clear"),
    });
    const buttons = elements(tree).filter((e) => e.type === "button");
    expect(buttons.map((b) => b.props.children)).toEqual(["Download my answers", "Load my answers", "Clear my answers from this device"]);
    buttons.forEach((b) => { expect(b.props.type).toBe("button"); b.props.onClick(); });
    expect(calls).toEqual(["download", "load", "clear"]);
    const t = text(renderToStaticMarkup(tree));
    expect(t).toContain("Your answers stay on this device. We never receive them.");
    expect(t).toContain("You chose none yet.");
    expect(t).toContain("That file is not a first-phone answers file. Nothing was loaded.");
    expect(t).not.toContain("30 days from today");
    expect(ANSWERS_FILE_NAME).toBe("first-phone-answers.json");
    expect(STORAGE_KEY).toBe("first-phone:choices:v1");
  });
});

describe("KW-A2 the answers never leave the device", () => {
  const files = (dir: string): string[] =>
    readdirSync(join(ROOT, dir)).flatMap((entry) => {
      const rel = join(dir, entry);
      return statSync(join(ROOT, rel)).isDirectory() ? files(rel) : [rel];
    });
  const scanned = [
    ...files("app/start"), ...files("app/plan"), ...files("lib/first-phone"),
    "components/FirstPhoneQuestions.tsx", "components/FirstPhonePlan.tsx",
  ];

  it("app/start, app/plan, lib/first-phone and their two components import no events or db code and make no request", () => {
    expect(scanned.length).toBeGreaterThanOrEqual(8);
    for (const file of scanned) {
      const src = read(file);
      expect(src, file).not.toMatch(/lib\/events|lib\/db|["'][^"']*\/events["']|["'][^"']*\/db["']/);
      expect(src, file).not.toMatch(/\bfetch\s*\(|\btrack\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|axios/);
      expect(src, file).not.toMatch(/<form\b|method=|action=|useSearchParams|searchParams|location\.search|URLSearchParams|encodeURIComponent/);
      expect(src, file).not.toMatch(/["'`]\/(?:plan|start)\?/);
      expect(src, file).not.toMatch(/document\.cookie|sessionStorage|indexedDB/);
      expect(src, file).not.toMatch(/Keepwise|£\d/);
    }
  });

  it("keeps the answers under one localStorage key and nowhere else", () => {
    const uses = scanned.flatMap((file) => [...read(file).matchAll(/localStorage\.(\w+)\(([^,)]*)/g)].map((m) => `${m[1]}:${m[2]}`));
    expect(new Set(uses)).toEqual(new Set(["getItem:STORAGE_KEY", "setItem:STORAGE_KEY", "removeItem:STORAGE_KEY"]));
  });

  it("the browser code never imports the full fact file, so members' text is not sent to a visitor", () => {
    for (const file of ["components/FirstPhoneQuestions.tsx", "components/FirstPhonePlan.tsx", "lib/first-phone/assemble.ts", "lib/first-phone/choices.ts"]) {
      const src = read(file);
      for (const m of src.matchAll(/^import (type )?[^;]*?from "([^"]+)";/gms)) {
        if (/first-phone\/(facts|plan)$|^\.\/(facts|plan)$/.test(m[2])) expect(m[1], `${file} imports ${m[2]}`).toBe("type ");
      }
    }
    expect(read("app/plan/page.tsx")).toMatch(/facts=\{publicFacts\}/);
    expect(read("app/plan/page.tsx")).toMatch(/await canAccessLibrary\(\)/);
  });
});
