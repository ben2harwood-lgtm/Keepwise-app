import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { capabilityId, parseCapabilityManifest } from "../../contracts/capability";
import { parseSourceRecord } from "../../contracts/source";
import { FRESH_DAYS, isStale, londonToday, type CheckedSource } from "../../features/_kit/checked";
import { childrenUse } from "../../features/_kit/family-map";
import { capabilityVisible } from "../../features/_shell/catalogue";
import * as ai from "../../features/ai-apps-compared/apps";
import { manifest as aiManifest } from "../../features/ai-apps-compared/manifest";
import { AiAppsCompared, ageFromMap, ageSummary } from "../../features/ai-apps-compared/ui/compare";
import { manifest as cleanManifest } from "../../features/clean-up-whats-public/manifest";
import * as clean from "../../features/clean-up-whats-public/routes";
import CleanUp from "../../features/clean-up-whats-public/ui/steps";
import { manifest as monitorManifest } from "../../features/monitoring-apps/manifest";
import * as monitor from "../../features/monitoring-apps/tools";
import { MonitoringApps } from "../../features/monitoring-apps/ui/guide";
import type { AgeBand } from "../../lib/household/catalogue";
import { getMemberSchema } from "../../lib/member/content";
import { emptyMember, type MemberState } from "../../lib/member/state";
import { collectSources } from "../../scripts/sources/watch.mjs";

const today = "2026-12-22";
const guides = [
  { manifest: aiManifest, sources: ai.sources as Record<string, CheckedSource>, checkedOn: ai.checkedOn, used: ["ai-common-sense", "ai-family-link-web", ...ai.apps.flatMap((app) => app.sources)], html: renderToStaticMarkup(<><AiAppsCompared today={today} /><AiAppsCompared today={today} initialAge="under-13" /></>) },
  { manifest: monitorManifest, sources: monitor.sources as Record<string, CheckedSource>, checkedOn: monitor.checkedOn, used: [], html: renderToStaticMarkup(<MonitoringApps today={today} />) },
  { manifest: cleanManifest, sources: clean.sources as Record<string, CheckedSource>, checkedOn: clean.checkedOn, used: clean.routes.flatMap((route) => route.sources), html: renderToStaticMarkup(<CleanUp today={today} initialFound={clean.routes.map(({ id }) => id)} />) },
];

describe.each(guides)("$manifest.slug", ({ manifest, sources, checkedOn, html }) => {
  it("is one strict entry that ordinary builds leave out", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(capabilityVisible(parseCapabilityManifest(manifest)!, false)).toBe(false);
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
        id, url: source.href, supportingSection: source.supports, consulted: checkedOn, status: "draft",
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
    expect(ageSummary("16-17")).toBe("The companies’ rules allow ChatGPT, Gemini, Copilot, Meta AI, My AI, Character.AI and Grok at this age, but not Claude. Being allowed doesn’t mean it’s right for your child.");
  });
  it("gives a parent of an under-13 one answer, with the apps behind a choice", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="under-13" />);
    expect(html).toContain("At this age, none of these apps allow your child to have an account.");
    expect(html.indexOf("What to do instead")).toBeLessThan(html.indexOf("Show the eight apps anyway"));
    expect(html.indexOf("Show the eight apps anyway")).toBeLessThan(html.indexOf("<h3>ChatGPT</h3>"));
    expect(html).not.toContain("Link a parent:");
  });
  it("never leaves a bare Yes beside ChatGPT's alerts", () => {
    const card = guides[0].html.slice(guides[0].html.indexOf("<h3>ChatGPT</h3>"));
    expect(card.slice(0, card.indexOf("</summary>"))).toContain("Yes, but don’t rely on it");
  });
  it("marks apps that aren't allowed at the chosen age", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="13-15" />);
    expect(html).toContain("Character.AI isn’t allowed at the age you chose.");
    expect(html).not.toContain("ChatGPT isn’t allowed at the age you chose.");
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
      ai: ["my-ai", "grok"], devices: ["android-phone"], bands: [{ band: "13-14", checkOn: "2027-12-01" }],
    });
    expect(childrenUse(state({ ...map, people: map.people.slice(0, 1) }))).toBeNull();
    expect(childrenUse(state({ broken: true }))).toBeNull();
  });
  it("starts from the children's age only when the map gives one clear, current answer", () => {
    const age = (...bands: [AgeBand, string?][]) =>
      ageFromMap({ bands: bands.map(([band, checkOn = "2027-06-01"]) => ({ band, checkOn })) }, "2026-12-22");
    expect(age(["5-10"])).toBe("under-13");
    expect(age(["5-10"], ["11-12"])).toBe("under-13");
    expect(age(["13-14"])).toBe("13-15");
    expect(age(["15-16"])).toBeNull();
    expect(age(["17-18"])).toBeNull();
    expect(age(["11-12"], ["13-14"])).toBeNull();
    expect(age(["11-12"], ["15-16"])).toBeNull();
    expect(age(["11-12", "2026-12-22"])).toBeNull();
  });
  it("says once that the map was read", () => {
    const note = /We read the map saved in this browser/g;
    const count = (initialAge: "13-15" | null, used: string[]) =>
      renderToStaticMarkup(<AiAppsCompared today={today} initialAge={initialAge} used={used} />).match(note)?.length ?? 0;
    expect([count("13-15", ["grok"]), count("13-15", []), count(null, ["grok"]), count(null, [])]).toEqual([1, 1, 1, 0]);
  });
  it("names the age and the apps on paper", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} initialAge="under-13" />);
    expect(html).toContain("How old is your child? <strong>Under 13</strong>");
    expect(html).toContain("The apps: ChatGPT, Gemini, Copilot, Meta AI, My AI, Character.AI, Grok and Claude.");
  });
  it("puts the family's AI apps first", () => {
    const html = renderToStaticMarkup(<AiAppsCompared today={today} used={["my-ai", "grok"]} />);
    const at = (name: string) => html.indexOf(`<h3>${name}</h3>`);
    expect(at("My AI")).toBeLessThan(at("Grok"));
    expect(at("Grok")).toBeLessThan(at("ChatGPT"));
    expect(html.split("On your household map").length).toBe(3);
  });
  it("puts the family's devices first in the monitoring guide", () => {
    const html = renderToStaticMarkup(<MonitoringApps today={today} devices={["android-phone"]} />);
    expect(html.indexOf('href="/guides/first-android')).toBeLessThan(html.indexOf('href="/guides/first-iphone'));
    expect(html.indexOf("<h3>Google Family Link")).toBeLessThan(html.indexOf("<h3>Apple Screen Time"));
  });
  it("never loads a guide early or prints what the children use", () => {
    for (const file of ["ai-apps-compared/ui/compare.tsx", "monitoring-apps/ui/guide.tsx"]) {
      const source = readFileSync(`features/${file}`, "utf8");
      expect(source.match(/<Link /g)?.length, file).toBe(source.match(/prefetch=\{false\}/g)?.length);
    }
    for (const html of [
      renderToStaticMarkup(<AiAppsCompared today={today} used={["grok"]} />),
      renderToStaticMarkup(<MonitoringApps today={today} devices={["android-phone"]} />),
    ]) {
      // Each mention sits inside an element that is left out of print.
      for (const part of html.split("household map").slice(0, -1)) {
        expect(part.slice(-400)).toContain('class="no-print"');
      }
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
  it("repeats that ticks clear, and ends on the reminder", () => {
    expect(html.match(/clear when you leave this page/g)).toHaveLength(2);
    const dated = renderToStaticMarkup(<CleanUp today={today} initialSent="2026-12-01" />);
    expect(dated.lastIndexOf("<button")).toBe(dated.lastIndexOf("<button", dated.indexOf("Add recheck date to calendar")));
  });
  it("sends and saves nothing", () => {
    for (const file of ["ui/steps.tsx", "ui/index.tsx", "routes.ts"]) {
      expect(readFileSync(`features/clean-up-whats-public/${file}`, "utf8")).not.toMatch(/fetch\(|localStorage|sessionStorage|indexedDB|useMember|mailto:/);
    }
  });
});
