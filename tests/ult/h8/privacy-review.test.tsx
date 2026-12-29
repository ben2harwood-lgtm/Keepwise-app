import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { areaOrder, checks, findCheck } from "../../../features/privacy-review/guidance";
import { manifest } from "../../../features/privacy-review/manifest";
import {
  allSteps, byImportance, checklistFromChoices, checklistFromMap, markStep, nextStep, toggleChoice,
} from "../../../features/privacy-review/plan";
import PrivacyReviewScreen from "../../../features/privacy-review/ui";
import { ChecklistView, readMapFrom } from "../../../features/privacy-review/ui/checklist";
import { readHouseholdMap, splitHousehold, startMap, type HouseholdMap } from "../../../lib/household/state";
import { emptyMember } from "../../../lib/member/state";
import { readFileSync, existsSync } from "node:fs";

/** A household with two children, a partner and shared devices, saved the way the household map saves it. */
function household(): HouseholdMap {
  const map = startMap({ adults: ["partner"], children: ["13-14", "5-10"], older: [] }, "2026-12-01");
  const [you, partner, teen, young] = map.people;
  you.apps = ["facebook", "whatsapp"]; you.devices = ["iphone"];
  partner.apps = ["instagram"]; partner.devices = ["android-phone"];
  teen.apps = ["whatsapp", "snapchat", "roblox", "tiktok"]; teen.devices = ["iphone", "xbox"];
  young.apps = []; young.devices = [];
  map.shared = ["smart-speaker", "router"];
  return map;
}
const saved = () => {
  const [stored] = splitHousehold(household());
  const state = emptyMember({ tools: [], lessons: [], sliceReaders: {} } as never);
  return state.version === 2 ? { ...state, slices: { "household-map": JSON.parse(JSON.stringify(stored)) } } : state;
};

describe("privacy checklist catalogue", () => {
  it("declares a dark, self-reported tool with unique checks in the family order of importance", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest.release).toBe("dark");
    expect(areaOrder).toEqual(["social", "gaming", "messaging", "location", "device", "footprint"]);
    expect(new Set(checks.map(({ id }) => id)).size).toBe(checks.length);
    // The catalogue itself is written in that order, so ties keep it.
    const ranks = checks.map(({ area }) => areaOrder.indexOf(area));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it("links every check to a guide that exists in the repo, or to the maker's page the repo's facts cite", () => {
    const facts = readFileSync("lib/first-phone/facts.ts", "utf8");
    for (const check of checks) {
      if (check.guide.startsWith("https://")) expect(facts, check.id).toContain(check.guide.split("?")[0]);
      else {
        // /library/<kind>/<slug>, or a public guide at /guides/<slug>.
        const [kind, slug] = check.guide.startsWith("/guides/") ? ["guides", check.guide.split("/")[2]] : check.guide.split("/").slice(2);
        expect(existsSync(`content/${kind}/${slug}.mdx`), check.guide).toBe(true);
      }
    }
  });

  it("names a menu only where its guide names it (spot checks against the source text)", () => {
    const guide = (slug: string) => readFileSync(`content/platforms/${slug}.mdx`, "utf8");
    expect(guide("snapchat")).toContain("Ghost Mode");
    expect(guide("snapchat")).toContain("**Contact Me**");
    expect(guide("whatsapp")).toContain("**Groups, set to My Contacts**");
    expect(guide("twitch")).toContain("Block Whispers from Strangers");
    const facts = readFileSync("lib/first-phone/facts.ts", "utf8");
    expect(facts).toContain("Settings > Family > Location Sharing");
    expect(facts).toContain("Settings > Privacy & Security > Location Services");
    expect(facts).toContain("Settings > Location > App location permissions");
    // Smart speakers and TVs have no menu guide: their steps stay general.
    for (const id of ["smart-speaker", "smart-tv"]) {
      for (const step of findCheck(id)!.steps) expect(step.instruction).not.toMatch(/\bthen\b/);
    }
  });
});

describe("reading the household map", () => {
  it("reads the saved map slice and rejects a damaged one", () => {
    const state = saved();
    expect(readMapFrom(state)?.people).toHaveLength(4);
    expect(readMapFrom(emptyMember({ tools: [], lessons: [], sliceReaders: {} } as never))).toBeNull();
    if (state.version === 2) expect(readMapFrom({ ...state, slices: { "household-map": { version: 1 } } })).toBeNull();
  });

  it("leads with each child, then the adults, then connected devices", () => {
    const map = readHouseholdMap(splitHousehold(household())[0])!;
    const sections = checklistFromMap(map);
    expect(sections.map(({ kind, heading }) => [kind, heading])).toEqual([
      ["child", "Child 1, 13 to 14"], ["child", "Child 2, 10 or under"],
      ["adult", "You"], ["adult", "Partner"], ["home", "Connected devices at home"],
    ]);
  });

  it("orders a child's checks: social and gaming apps, then messaging, then location sharing, then devices", () => {
    const [teen] = checklistFromMap(household());
    expect(teen.items.map(({ check }) => check.id)).toEqual([
      "tiktok", "snapchat", "roblox", "xbox", "whatsapp", "snap-map", "iphone-location",
    ]);
    expect(teen.items.find(({ check }) => check.id === "iphone-location")!.steps.map(({ id }) => id)).toEqual(["family", "apps", "lock"]);
  });

  it("gives adults their own apps and phones, without the child-only steps, then their public footprint", () => {
    const [, , you, partner, home] = checklistFromMap(household());
    expect(you.items.map(({ check }) => check.id)).toEqual(["app-facebook", "whatsapp", "iphone-location", "own-page", "search-result"]);
    expect(you.items.find(({ check }) => check.id === "iphone-location")!.steps.map(({ id }) => id)).toEqual(["apps"]);
    // Instagram's guide is written for a teen account, so an adult gets the general app steps.
    expect(partner.items.map(({ check }) => check.id)).toEqual(["app-instagram", "android-location"]);
    expect(partner.items[0].steps[0].instruction).toContain("Open the app’s privacy settings");
    expect(home.items.map(({ check }) => check.id)).toEqual(["smart-speaker", "router", "other-device"]);
  });

  it("says so when a child has nothing recorded, and offers the map", () => {
    const html = renderToStaticMarkup(<ChecklistView ready map={household()} />);
    expect(html).toContain("There are no checklist steps here for this person’s recorded apps or devices yet.");
    expect(html).toContain('href="/library/household"');
    expect(html.indexOf("Child 1, 13 to 14")).toBeLessThan(html.indexOf(">You<"));
    expect(html.indexOf(">TikTok<")).toBeLessThan(html.indexOf(">WhatsApp<"));
    expect(html).not.toContain("Which apps and devices does your family use?");
  });
});

describe("without a household map", () => {
  it("offers a short choice of common apps and builds the same order from it", () => {
    const html = renderToStaticMarkup(<ChecklistView ready map={null} />);
    expect(html).toContain("No household map is saved in this browser.");
    expect(html).toContain("Which apps and devices does your family use?");
    const chosen = ["smart-tv", "whatsapp", "iphone", "roblox", "instagram"].reduce<string[]>(toggleChoice, []);
    const sections = checklistFromChoices(chosen);
    expect(sections.map(({ id }) => id)).toEqual(["family", "home"]);
    expect(sections[0].items.map(({ check }) => check.id)).toEqual(["instagram", "roblox", "whatsapp", "iphone-location"]);
    expect(sections[1].items.map(({ check }) => check.id)).toEqual(["smart-tv", "other-device"]);
    expect(checklistFromChoices([])).toEqual([]);
    expect(toggleChoice(["roblox"], "__proto__")).toEqual(["roblox"]);
    expect(toggleChoice(["roblox"], "roblox")).toEqual([]);
  });

  it("sorts any mix of checks by importance", () => {
    const ids = ["smart-speaker", "iphone-location", "whatsapp", "minecraft", "tiktok"];
    const sorted = byImportance(ids.map((id) => ({ check: findCheck(id)! })));
    expect(sorted.map(({ check }) => check.id)).toEqual(["tiktok", "minecraft", "whatsapp", "iphone-location", "smart-speaker"]);
  });
});

describe("Done and Not now marks, and the next step", () => {
  it("marks only steps on this checklist, and always names what to do next", () => {
    const sections = checklistFromChoices(["snapchat"]);
    const steps = allSteps(sections);
    expect(steps[0].key).toBe("family/snapchat/see");
    let marks = markStep({}, sections, steps[0].key, "done");
    expect(nextStep(marks, sections).next?.key).toBe("family/snapchat/contact");
    marks = markStep(marks, sections, "family/snapchat/contact", "later");
    expect(nextStep(marks, sections).later.map(({ key }) => key)).toEqual(["family/snapchat/contact"]);
    expect(markStep(marks, sections, "family/tiktok/see", "done")).toBe(marks);
    expect(markStep(marks, sections, steps[0].key, "removed")).toBe(marks);
    // Choosing the same mark again clears it, so a step can return to unmarked.
    expect(markStep(marks, sections, steps[0].key, "done")[steps[0].key]).toBeUndefined();
    for (const step of steps) if (!marks[step.key]) marks = markStep(marks, sections, step.key, "done");
    expect(nextStep(marks, sections).next).toBeNull();
  });
});

it("renders labelled fixed choices and no input for credentials, identifiers or free text", () => {
  const markup = renderToStaticMarkup(<PrivacyReviewScreen />);
  expect(markup).toContain("Your family’s privacy checklist.");
  expect(markup).not.toMatch(/Draft adult practice|fictional choices only/);
  expect(markup).not.toMatch(/<(?:textarea|form)\b/);
  expect(markup.match(/<input\b[^>]*>/g)?.every((input) => /type="(?:radio|checkbox)"/.test(input)) ?? true).toBe(true);
  const withMap = renderToStaticMarkup(<ChecklistView ready map={household()} />);
  expect(withMap.match(/<input\b[^>]*>/g)?.every((input) => input.includes('type="radio"'))).toBe(true);
  expect(withMap).toContain(" Done</label>");
  expect(withMap).toContain(" Not now</label>");
});

describe("folded sharing practice (formerly who-can-see-this, KW131)", () => {
  it("renders the fictional audience practice under its own heading after the checklist", () => {
    const html = renderToStaticMarkup(<ChecklistView ready map={household()} />);
    expect(html.indexOf("Connected devices at home")).toBeLessThan(html.indexOf("Who can see this?"));
    expect(html).toMatch(/<h2 id="[^"]+">Who can see this\?<\/h2>/);
    expect(html.indexOf("An adult runs this practice")).toBeLessThan(html.indexOf("How should people get access?"));
    expect(html).toContain("Real services can apply other rules, including access inherited from a folder.");
    expect(html).toContain('role="group" aria-label="Pretend sharing controls"');
    expect(html).toContain("Preview who can open it");
  });

  it("lists the sharing source and search terms that send people here", () => {
    expect(manifest.sourceIds).toContain("household-sharing-google-drive");
    expect(manifest.searchTerms).toContain("who can see this");
  });
});
