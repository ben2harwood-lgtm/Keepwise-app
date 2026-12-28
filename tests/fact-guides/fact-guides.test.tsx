import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { capabilityId, parseCapabilityManifest } from "../../contracts/capability";
import { parseSourceRecord } from "../../contracts/source";
import { FRESH_DAYS, isStale, londonToday, type CheckedSource } from "../../features/_kit/checked";
import { childrenUse } from "../../features/_kit/family-map";
import { whenLeft } from "../../features/_kit/map-choice";
import { capabilityVisible } from "../../features/_shell/catalogue";
import * as ai from "../../features/ai-apps-compared/apps";
import { manifest as aiManifest } from "../../features/ai-apps-compared/manifest";
import { AiAppsCompared, ageSummary } from "../../features/ai-apps-compared/ui/compare";
import { manifest as cleanManifest } from "../../features/clean-up-whats-public/manifest";
import * as clean from "../../features/clean-up-whats-public/routes";
import CleanUp from "../../features/clean-up-whats-public/ui/steps";
import { manifest as monitorManifest } from "../../features/monitoring-apps/manifest";
import * as monitor from "../../features/monitoring-apps/tools";
import { MonitoringApps } from "../../features/monitoring-apps/ui/guide";
import { getMemberSchema } from "../../lib/member/content";
import { emptyMember, type MemberState } from "../../lib/member/state";
import { collectSources } from "../../scripts/sources/watch.mjs";

import { isLaunchPath } from "../../lib/launch";
import { pendingOpen } from "../helpers/switch-state";
const today = "2026-12-22";
const guides = [
  { manifest: aiManifest, sources: ai.sources as Record<string, CheckedSource>, checkedOn: ai.checkedOn, used: ["ai-common-sense", "ai-family-link-web", ...ai.apps.flatMap((app) => app.sources)], html: renderToStaticMarkup(<><AiAppsCompared today={today} /><AiAppsCompared today={today} initialAge="under-13" /></>) },
  { manifest: monitorManifest, sources: monitor.sources as Record<string, CheckedSource>, checkedOn: monitor.checkedOn, used: [], html: renderToStaticMarkup(<MonitoringApps today={today} />) },
  { manifest: cleanManifest, sources: clean.sources as Record<string, CheckedSource>, checkedOn: clean.checkedOn, used: clean.routes.flatMap((route) => route.sources), html: renderToStaticMarkup(<CleanUp today={today} initialFound={clean.routes.map(({ id }) => id)} />) },
];

describe.each(guides)("$manifest.slug", ({ manifest, sources, checkedOn, html }) => {
  it("is one strict entry that ordinary builds leave out", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    // Left out until its launch line is on (lib/launch.ts LAUNCH_PENDING); then shown, and on the launch list.
    const open = pendingOpen(`/library/x/${manifest.slug}`);
    expect(capabilityVisible(parseCapabilityManifest(manifest)!, false)).toBe(open);
    expect(isLaunchPath(`/library/x/${manifest.slug}`)).toBe(open);
    expect([...manifest.sourceIds].sort()).toEqual(Object.keys(sources).sort());
  });
  it("links every source on the page", () => {
    for (const { href } of Object.values(sources)) expect(html).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
  });
  it("has a matching record for each source, which the weekly watcher collects", () => {
    const folder = `content/sources/${manifest.slug}`;
    expect(readdirSync(folder).map((file) => file.replace(".json", "")).sort()).toEqual(Object.keys(sources).sort());
    const watched = collectSources();
    for (const [id, source] of Object.entries(sources)) {
      const record = parseSourceRecord(JSON.parse(readFileSync(`${folder}/${id}.json`, "utf8")));
      expect(record, id).toMatchObject({
        id, url: source.href, supportingSection: source.supports, consulted: source.checkedOn ?? checkedOn, status: "draft",
        contentHash: createHash("sha256").update(`${source.href}\n${source.supports}`).digest("hex"),
      });
      expect(watched.get(source.href), id).toContain(`source:${id}`);
    }
  });
  it("shows when it was checked, links to urgent help and asks for no text", () => {
    expect(html).toContain("We last checked these facts on");
    expect(html).toContain('href="/emergency"');
    expect(html).not.toMatch(/type="(?:text|search|email|tel)"|<textarea/);
  });
  it("makes no promise about safety", () => {
    expect(html).not.toMatch(/\b(?:protected|guarantee|keeps? (?:them|your)[^.]*safe|expert|accredited|number one)\b/i);
  });
});

it("accepts the new feature numbers and nothing past them", () => {
  for (const id of ["KW136", "KW301", "KW309", "KW310", "KW318"]) expect(capabilityId(id)).toBe(true);
  for (const id of ["KW000", "KW137", "KW300", "KW319", "KW3010"]) expect(capabilityId(id)).toBe(false);
});

describe("checked dates", () => {
  it("warns only once the facts are older than the limit", () => {
    expect(isStale("2026-01-01", "2026-02-15")).toBe(false);
    expect(isStale("2026-01-01", "2026-02-16")).toBe(true);
    expect(FRESH_DAYS).toBe(45);
    expect(renderToStaticMarkup(<AiAppsCompared today="2027-06-01" />)).toContain("That’s a while ago");
  });
  it("uses the UK date", () => {
    expect(londonToday(new Date("2026-07-01T23:30:00Z"))).toBe("2026-07-02");
  });
});

describe("AI apps", () => {
  it("follows each company's age rule", () => {
    expect(ai.allowedAt("under-13")).toEqual([]);
    expect(ai.allowedAt("13-15").map(({ id }) => id)).toEqual(["chatgpt", "gemini", "copilot", "meta-ai", "my-ai", "grok"]);
    expect(ageSummary("16-17")).toBe("Your child is old enough for ChatGPT, Gemini, Copilot, Meta AI, My AI, Character.AI and Grok, but not for Claude. ChatGPT and Grok also need a parent’s permission. For Copilot and Grok, a parent has to agree to the company’s terms too. In the UK, Gemini Apps don’t work on an account you supervise with Family Link. Being allowed doesn’t mean it’s right for your child. Character.AI says it’s ending access for under-18s, so don’t set it up now.");
  });
  it("gives a parent of an under-13 one answer, with the apps behind a choice", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="under-13" />);
    expect(html).toContain("At this age, none of these apps allow your child to use a personal account in the UK.");
    expect(html.indexOf("What to do instead")).toBeLessThan(html.indexOf("Show the eight apps anyway"));
    expect(html.indexOf("Show the eight apps anyway")).toBeLessThan(html.indexOf("<h3>ChatGPT</h3>"));
    expect(html).not.toContain("Link a parent:");
  });
  it("never leaves a bare Yes beside ChatGPT's alerts", () => {
    const card = guides[0].html.slice(guides[0].html.indexOf("<h3>ChatGPT</h3>"));
    expect(card.slice(0, card.indexOf("</summary>"))).toContain("Sometimes, but don’t rely on it");
  });
  it("marks apps that aren't allowed at the chosen age", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="13-15" />);
    expect(html).toContain("Character.AI isn’t allowed at this age.");
    expect(html).not.toContain("ChatGPT isn’t allowed at this age.");
  });
  it("credits every rating to Common Sense Media with its date", () => {
    for (const { rating } of ai.apps) if (rating) {
      expect(rating.date <= ai.checkedOn).toBe(true);
      expect(guides[0].html).toContain(ai.ratingUrl(rating.slug));
    }
  });
});

describe("the family map", () => {
  const map = {
    version: 1, madeOn: "2026-12-01", shared: [], checkIns: [],
    people: [
      { id: "p1", role: "you", devices: ["windows"], apps: [], ai: ["claude"], account: "google", recovery: "self", checksWith: "unsure" },
      { id: "p2", role: "child", ageBand: "13-14", bandOn: "2026-12-01", devices: ["android-phone"], apps: [], ai: ["grok", "my-ai"], account: "google", recovery: "p1", checksWith: "p1" },
    ],
  };
  const state = (slice: unknown) => ({ ...emptyMember(getMemberSchema()), version: 2, slices: { "household-map": slice } }) as MemberState;
  it("uses only what the children have, and ignores a record it can't read", () => {
    expect(childrenUse(state(map))).toEqual({
      ai: ["my-ai", "grok"], devices: ["android-phone"],
    });
    expect(childrenUse(state({ ...map, people: map.people.slice(0, 1) }))).toBeNull();
    expect(childrenUse(state({ broken: true }))).toBeNull();
  });
  it("shows nothing from the map until a parent asks for it, and can hide it again", () => {
    for (const [closed, open] of [
      [<AiAppsCompared key="a" today={today} onMap={["grok"]} />, <AiAppsCompared key="b" today={today} onMap={["grok"]} initialShowMap />],
      [<MonitoringApps key="c" today={today} mapDevices={["iphone"]} />, <MonitoringApps key="d" today={today} mapDevices={["iphone"]} initialShowMap />],
    ].map((pair) => pair.map((guide) => renderToStaticMarkup(guide)))) {
      expect(closed).toContain("Use my household map");
      expect(closed).not.toMatch(/On your household map|apps listed for your children on your household map|We’ve put guides and tools|for a device on your household map|This age comes from/);
      expect(open).toContain("Hide my household details");
      expect(open.match(/We read the map saved in this browser/g)).toHaveLength(1);
    }
    // The page looks the same whether or not anything matches, until the button is pressed.
    expect(renderToStaticMarkup(<AiAppsCompared today={today} onMap={["grok"]} />)).toBe(renderToStaticMarkup(<AiAppsCompared today={today} />));
    expect(renderToStaticMarkup(<MonitoringApps today={today} mapDevices={["iphone"]} />)).toBe(renderToStaticMarkup(<MonitoringApps today={today} />));
    expect(renderToStaticMarkup(<AiAppsCompared today={today} initialShowMap />)).toContain("We didn’t find any matching apps for a child on a household map in this browser.");
    expect(renderToStaticMarkup(<MonitoringApps today={today} initialShowMap />)).toContain("We didn’t find any matching devices for a child on a household map in this browser.");
    // A map that can't be read isn't the same as no match, and it says so only once the button is pressed.
    for (const [closed, usual, open, what] of [
      [<AiAppsCompared key="a" today={today} mapUnread />, <AiAppsCompared key="b" today={today} />, <AiAppsCompared key="c" today={today} mapUnread initialShowMap />, "apps"],
      [<MonitoringApps key="d" today={today} mapUnread />, <MonitoringApps key="e" today={today} />, <MonitoringApps key="f" today={today} mapUnread initialShowMap />, "devices"],
    ] as const) {
      expect(renderToStaticMarkup(closed)).toBe(renderToStaticMarkup(usual));
      expect(renderToStaticMarkup(open)).toContain(`We couldn’t read your household map in this browser, so we couldn’t check for matching ${what}.`);
      expect(renderToStaticMarkup(open)).not.toContain("We didn’t find any matching");
    }
    const order = (html: string) => [...html.matchAll(/<h3>([^<]+)<\/h3>/g)].map(([, name]) => name);
    expect(order(renderToStaticMarkup(<AiAppsCompared today={today} onMap={["grok"]} />))).toEqual(order(renderToStaticMarkup(<AiAppsCompared today={today} />)));
  });
  it("hides the map's details when the page is hidden or left, and they stay hidden on return", () => {
    const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
    const tab = new EventTarget();
    vi.stubGlobal("document", page);
    vi.stubGlobal("window", tab);
    try {
      let shown = true;
      const stop = whenLeft(() => { shown = false; });
      const turn = (state: string) => { page.visibilityState = state; page.dispatchEvent(new Event("visibilitychange")); };
      turn("visible");
      expect(shown).toBe(true);
      turn("hidden");
      expect(shown).toBe(false);
      turn("visible");
      expect(shown).toBe(false);
      shown = true;
      tab.dispatchEvent(new Event("pagehide"));
      expect(shown).toBe(false);
      stop();
      shown = true;
      turn("hidden");
      tab.dispatchEvent(new Event("pagehide"));
      expect(shown).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  });
  it("prints the age only when a parent chose one, and offers a copy without it", () => {
    const chosen = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="under-13" />);
    expect(chosen).toContain("How old is your child? <strong>Under 13</strong>");
    expect(chosen).toContain("Print without an age</button>");
    const none = renderToStaticMarkup(<AiAppsCompared today={today} />);
    expect(none).not.toContain("How old is your child? <strong>");
    expect(none).not.toContain("Print without an age");
    expect(none).toContain("The apps: ChatGPT, Gemini, Copilot, Meta AI, My AI, Character.AI, Grok and Claude.");
  });
  it("puts the family's AI apps first", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} onMap={["my-ai", "grok"]} initialShowMap />);
    const at = (name: string) => html.indexOf(`<h3>${name}</h3>`);
    expect(at("My AI")).toBeLessThan(at("Grok"));
    expect(at("Grok")).toBeLessThan(at("ChatGPT"));
    expect(html.split("On your household map").length).toBe(3);
  });
  it("prints the apps and tools in the usual order, so paper doesn't show what the family has", () => {
    const css = readFileSync("features/_kit/fact-guide.module.css", "utf8");
    expect(css.slice(css.indexOf("@media print"))).toContain(".ordered > * { order: var(--usual); }");
    const order = (html: string) => [...html.matchAll(/<details[^>]*style="--usual:(\d+)"/g)].map(([, n]) => Number(n));
    expect(order(renderToStaticMarkup(<AiAppsCompared today={today} onMap={["grok"]} initialShowMap />))).toEqual([6, 0, 1, 2, 3, 4, 5, 7]);
    expect(order(renderToStaticMarkup(<MonitoringApps today={today} mapDevices={["android-phone"]} initialShowMap />))).toEqual([1, 2, 0, 3, 4, 5]);
  });
  it("puts the family's devices first in the monitoring guide", () => {
    const html = renderToStaticMarkup(<MonitoringApps today={today} mapDevices={["android-phone"]} initialShowMap />);
    expect(html.indexOf('href="/guides/first-android')).toBeLessThan(html.indexOf('href="/guides/first-iphone'));
    expect(html.indexOf("<h3>Google Family Link")).toBeLessThan(html.indexOf("<h3>Apple Screen Time"));
  });
  it("never loads a guide early or prints what the children use", () => {
    for (const file of ["ai-apps-compared/ui/compare.tsx", "monitoring-apps/ui/guide.tsx"]) {
      const source = readFileSync(`features/${file}`, "utf8");
      expect(source.match(/<Link /g)?.length, file).toBe(source.match(/prefetch=\{false\}/g)?.length);
    }
    for (const html of [
      renderToStaticMarkup(<AiAppsCompared today={today} onMap={["grok"]} initialShowMap />),
      renderToStaticMarkup(<MonitoringApps today={today} mapDevices={["android-phone"]} initialShowMap />),
    ]) {
      // Each mention sits inside an element that is left out of print.
      expect(html).toContain("household map");
      const drop = (text: string) => text.replace(/<(div|p|span)(?: id="[^"]*")? class="no-print">(?:(?!<\1[ >]).)*?<\/\1>/gs, "");
      expect(drop(drop(html))).not.toContain("household map");
    }
  });
  it("links only to set-up guides that exist", () => {
    for (const { href } of monitor.SETUP_GUIDES) expect(existsSync(`content${href}.mdx`), href).toBe(true);
  });
});

describe("monitoring apps", () => {
  it("answers each need for every tool", () => {
    for (const need of monitor.NEED_IDS) {
      const html = renderToStaticMarkup(<MonitoringApps today={today} initialNeed={need} />);
      for (const tool of monitor.tools) expect(html.split(tool.needs[need].text.replace(/&/g, "&amp;")).length).toBeGreaterThan(2);
    }
  });
  it("never suggests hiding it from a child", () => {
    expect(guides[1].html).toContain("We suggest you never hide it.");
    expect(guides[1].html).not.toMatch(/hidden on|Hiding |mSpy/i);
  });
  it("puts 999 before everything else, and each warning before the results it's about", () => {
    const html = guides[1].html;
    expect(html.indexOf("call 999 now")).toBeLessThan(html.indexOf("The controls already on the phone"));
    for (const [need, note] of [["location", "Before you share a location:"], ["messages", "Before you read their messages:"]] as const) {
      expect(html.split(note)).toHaveLength(2);
      const chosen = renderToStaticMarkup(<MonitoringApps today={today} initialNeed={need} />);
      expect(chosen.split(note)).toHaveLength(2);
      expect(chosen.indexOf(note)).toBeLessThan(chosen.indexOf("<strong>Apple Screen Time</strong>"));
    }
  });
});

describe("cleaning up", () => {
  const html = guides[2].html;
  it("works out one calendar month, including short months", () => {
    expect(clean.oneMonthAfter("2026-12-22")).toBe("2027-01-22");
    expect(clean.oneMonthAfter("2027-01-31")).toBe("2027-02-28");
    expect(clean.oneMonthAfter("2027-08-31")).toBe("2027-09-30");
    expect(clean.oneMonthAfter("2026-02-30")).toBeNull();
  });
  it("shows a chase date for a real date sent, and none for a future one", () => {
    expect(renderToStaticMarkup(<CleanUp today={today} initialSent="2026-12-01" />)).toContain("1 January 2027");
    expect(renderToStaticMarkup(<CleanUp today={today} initialSent="2027-01-01" />)).not.toContain("They should answer");
  });
  it("only shows steps for what was found", () => {
    expect(renderToStaticMarkup(<CleanUp today={today} />)).not.toContain(clean.LETTERS.school.title);
    for (const { title } of clean.routes) expect(html).toContain(title.replace(/'/g, "&#x27;"));
  });
  it("puts the image warning first, word for word from /first-hour", () => {
    const line = readFileSync("app/first-hour/page.tsx", "utf8").match(/IMAGE_WARNING = "(.+?)"/)![1];
    expect(html).toContain(line);
    expect(html.indexOf(line)).toBeLessThan(html.indexOf("1. Search for your family"));
  });
  it("warns anyone hiding from an abuser before the first search", () => {
    const warning = html.indexOf("someone who has hurt or frightened you");
    expect(warning).toBeGreaterThan(0);
    expect(warning).toBeLessThan(html.indexOf("1. Search for your family"));
    expect(html).toContain(clean.sources["pub-domestic-abuse"].href);
  });
  it("sends people in Wales to their own helpline page, because GOV.UK's number was wrong", () => {
    expect(html).toContain(`In Wales, use the <a href="${clean.sources["pub-live-fear-free"].href}"`);
  });
  it("gives the age rule for Scotland and for the other nations", () => {
    expect(html).toContain("In Scotland, a child aged 12 or over");
    expect(html).toContain("In England, Wales and Northern Ireland, there’s no set age.");
  });
  it("asks about risk before any steps for contacting someone", () => {
    expect(html.indexOf("Before you contact anyone:")).toBeLessThan(html.indexOf("Send the message below to the school office"));
    expect(renderToStaticMarkup(<CleanUp today={today} />)).not.toContain("Before you contact anyone:");
  });
  it("offers no calendar reminder for a date that has already come", () => {
    const late = renderToStaticMarkup(<CleanUp today="2027-01-01" initialSent="2026-12-01" />);
    expect(late).not.toContain("Add recheck date to calendar");
  });
  it("says that nothing is saved, and ends on the reminder", () => {
    expect(html).toContain("Your ticks and date aren’t sent or saved.");
    expect(html).toContain("These ticks aren’t saved.");
    const dated = renderToStaticMarkup(<CleanUp today={today} initialSent="2026-12-01" />);
    expect(dated.lastIndexOf("<button")).toBe(dated.lastIndexOf("<button", dated.indexOf("Add recheck date to calendar")));
  });
  it("sends and saves nothing", () => {
    for (const file of ["ui/steps.tsx", "ui/index.tsx", "routes.ts"]) {
      expect(readFileSync(`features/clean-up-whats-public/${file}`, "utf8")).not.toMatch(/fetch\(|localStorage|sessionStorage|indexedDB|useMember|mailto:/);
    }
  });
});

describe("calling the police", () => {
  for (const [name, html] of [["AI apps", guides[0].html], ["monitoring", guides[1].html]] as const) {
    it(`uses the shared 999 or 101 words, and gives the Northern Ireland number (${name})`, () => {
      expect(html).toContain("Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened. If it isn’t an emergency, call the police on 101 now.");
      expect(html).toContain('customers should call <a href="tel:02890650222">028 9065 0222</a> instead of 101.');
    });
  }
});

it("warns before an account is linked, whatever age is chosen", () => {
  for (const age of [null, ...ai.AGES.map(({ id }) => id)]) {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge={age} />);
    expect(html.split("Before you link or unlink an account")).toHaveLength(2);
    expect(html.indexOf("Before you link or unlink an account")).toBeLessThan(html.indexOf("<h3>ChatGPT</h3>"));
  }
});

it("asks whose choice it is before any step or message, and never says to chase on the check date", () => {
  const html = renderToStaticMarkup(<CleanUp today="2027-01-03" initialFound={["search"]} initialSent="2026-12-03" />);
  expect(html.indexOf("Whose choice is it?")).toBeLessThan(html.indexOf("Before you contact anyone:"));
  expect(html.indexOf("Whose choice is it?")).toBeLessThan(html.indexOf(clean.LETTERS.listing.title));
  expect(html).toContain("3 January 2027");
  expect(html).toContain("Only send the reminder above once the right date has passed.");
  expect(html).not.toContain("That date has come");
});
