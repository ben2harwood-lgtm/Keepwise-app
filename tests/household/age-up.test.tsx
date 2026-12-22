import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgeUpCards, BandReview } from "../../components/household/AgeUp";
import { Glance } from "../../components/household/HouseholdGlance";
import { MapHome } from "../../components/household/MapHome";
import { AGE_UP, AGE_UP_GUIDE, DRAFT_AGE_RULES, INDEPENDENCE_TOOL, ageUpMoments, cardLines, draftRulesShown, bandCheckOn, nextStepFor, nextThreshold } from "../../lib/household/age-up";
import { AGE_BANDS } from "../../lib/household/catalogue";
import { allActions, buildPlan } from "../../lib/household/plan";
import { addPerson, markDone, personLabel, setFamilyTime, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { DESIGN_CHANGES } from "../../lib/household/design-changes";

const day = "2026-12-11";
const yearOn = "2027-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const family = (band: "5-10" | "11-12" | "13-14" | "15-16" | "17-18" = "11-12") =>
  updatePerson(startMap({ adults: ["partner"], children: [band], older: [] }, day), "p3", { devices: ["iphone"], apps: ["tiktok"] });
const child = (map: HouseholdMap) => map.people.find((p) => p.role === "child")!;
const label = (map: HouseholdMap) => (p: HouseholdMap["people"][number]) => personLabel(map, p, null);

beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("LAUNCH_ALL", "1");
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-birthday");
});
afterEach(() => { vi.unstubAllEnvs(); });

describe("age-up moments (pure)", () => {
  it("points each band at the next platform threshold: 13, 16, then 18", () => {
    expect(AGE_BANDS.map(nextThreshold)).toEqual([null, 13, 16, 18, 18]);
    expect(nextThreshold(undefined)).toBeNull();
    expect(Object.values(AGE_UP).map((c) => c.band)).toEqual(["13-14", "15-16", "17-18"]);
  });

  it("gives one card per child with a next threshold, and none to adults or under-11s", () => {
    let map = addPerson(family("11-12"), "child", day, "5-10");
    map = addPerson(map, "child", day, "15-16");
    const moments = ageUpMoments(map, day);
    expect(moments.map((m) => [m.person.ageBand, m.card.threshold])).toEqual([["11-12", 13], ["15-16", 18]]);
    expect(moments.every((m) => !m.checkDue)).toBe(true);
  });

  it("falls due on the anniversary of the last band confirmation, never a birthday", () => {
    const map = family();
    expect(child(map).bandOn).toBe(day);
    expect(bandCheckOn(child(map))).toBe(yearOn);
    expect(ageUpMoments(map, "2027-12-10")[0].checkDue).toBe(false);
    expect(ageUpMoments(map, yearOn)[0].checkDue).toBe(true);
    // Nothing about a date of birth is read or stored.
    expect(readFileSync("lib/household/age-up.ts", "utf8")).not.toMatch(/dateOfBirth|\bdob\b|birthDate/i);
  });

  it("finds the child's next open step, this week's first, and skips done steps", () => {
    let map = family();
    const plan = buildPlan(map, day, allActions(map));
    const next = nextStepFor(plan, child(map))!;
    expect(next.key.split(":")[1]).toBe("p3"); // their own step before a household-wide one
    map = markDone(map, next.key, next.v, day);
    const after = nextStepFor(buildPlan(map, day, allActions(map)), child(map));
    expect(after?.key).not.toBe(next.key);
  });

  it("keeps clear of words and topics the dashboard never uses", () => {
    const copy = Object.values(AGE_UP).flatMap((c) => [c.title, ...c.lines]).join(" ") + readFileSync("components/household/AgeUp.tsx", "utf8");
    expect(copy).not.toMatch(/\b(safe|safer|protected|guarantee\w*|expert reviewed|accredited)\b/i);
    expect(copy).not.toMatch(/sext|nude|groom|porn|self-harm|999|Childline|police/i);
  });
});

describe("age-up cards on the Today dashboard and household page", () => {
  it("shows the next-band card with its guide, pack and independence links (Today: as Ben approved, until he says otherwise)", () => {
    const map = family("13-14");
    // Ben's approved design (20 Dec) shows the card on Today. Showing it only while the yearly age check is due waits
    // for him behind its own closed switch (lib/household/design-changes.ts).
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).toContain("What changes at the next age band");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} design={{ ...DESIGN_CHANGES, ageUpDueOnly: true }} />)))
      .not.toContain("What changes at the next age band");
    const page = renderToStaticMarkup(<AgeUpCards map={map} today={day} label={label(map)} onPage />);
    const words = text(page);
    expect(words).toContain("What changes at the next age band");
    expect(words).toContain("Your child · Age 13 to 14");
    expect(words).toContain(AGE_UP[16].title);
    for (const href of [AGE_UP_GUIDE, "/library/age/15-16", INDEPENDENCE_TOOL]) expect(page).toContain(`href="${href}"`);
    expect(words).not.toContain("yearly age check is due");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={yearOn} design={{ ...DESIGN_CHANGES, ageUpDueOnly: true }} />))).toContain(AGE_UP[16].title);
  });

  it("never mentions draft rules in a launch build (launch rule 4), and keeps the sentence only where no release is set", () => {
    const map = family("11-12");
    const launch = text(renderToStaticMarkup(<AgeUpCards map={map} today={day} label={label(map)} onPage />));
    expect(launch).toContain("Many mainstream social apps set 13 as their minimum age today. Check each app's own current age rules first.");
    expect(launch).not.toMatch(/draft|Parliament|May 2027/i);
    expect(cardLines(AGE_UP[13], draftRulesShown(""))[0]).toContain(DRAFT_AGE_RULES);
    expect(draftRulesShown("r0")).toBe(false);
    expect(AGE_UP[13].lines[0]).toContain(DRAFT_AGE_RULES);
  });

  it("asks for the yearly age check first when it is due, linking to the household check-in", () => {
    const map = family();
    const dash = renderToStaticMarkup(<Glance map={map} viewer={null} today={yearOn} />);
    expect(text(dash)).toContain("Their yearly age check is due, so confirm the band before you plan ahead.");
    expect(dash).toContain('href="/library/household#check-in"');
    const onPage = renderToStaticMarkup(<AgeUpCards map={map} today={yearOn} label={label(map)} onPage />);
    expect(onPage).toContain('href="#check-in"');
  });

  it("renders nothing until the w3-birthday wording is approved", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const map = family();
    expect(renderToStaticMarkup(<AgeUpCards map={map} today={day} label={label(map)} />)).toBe("");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).not.toContain("next age band");
    expect(text(renderToStaticMarkup(<MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} />)))
      .not.toContain("next age band");
  });

  it("hides the card for a child under 11", () => {
    const map = family("5-10");
    expect(renderToStaticMarkup(<AgeUpCards map={map} today={day} label={label(map)} />)).toBe("");
  });

  it("sits on the household page, and the yearly check still offers to confirm the band", () => {
    const map = family();
    const page = text(renderToStaticMarkup(<MapHome map={map} today={yearOn} justMade={false} save={() => true} clear={() => {}} />));
    expect(page).toContain("What changes at the next age band");
    expect(page).toContain("Is Your child still age 11 to 12?");
    expect(page).toContain("Yes, still right");
  });
});

describe("rules review after the age band is confirmed", () => {
  const review = (map: HouseholdMap) => {
    const plan = buildPlan(map, day, allActions(map));
    return text(renderToStaticMarkup(<BandReview map={map} plan={plan} person={child(map)} label="Your child" onEdit={() => {}} onClose={() => {}} />));
  };

  it("walks through phone times, apps, devices and the next step", () => {
    const map = setFamilyTime(setFamilyTime(family(), "school", "20:30"), "weekend", "21:30");
    const page = review(map);
    expect(page).toContain("Age band confirmed · Your child · Age 11 to 12");
    expect(page).toContain("Now a short rules review");
    expect(page).toContain("School nights: 8.30 pm · Weekends: 9.30 pm");
    expect(page).toContain("Change phone times");
    expect(page).toContain("TikTok");
    expect(page).toContain("iPhone ·");
    expect(page).toContain("Update apps and devices on the map");
    const next = nextStepFor(buildPlan(map, day, allActions(map)), child(map))!;
    expect(page).toContain(`${next.title.replace(/’/g, "'")} · About ${next.minutes} min`);
    expect(page).toContain("We've reviewed the rules");
  });

  it("says plainly when no times or apps are recorded, and offers the next band when nothing is open", () => {
    let map = updatePerson(family(), "p3", { apps: [], devices: [] });
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    const page = review(map);
    expect(page).toContain("School nights: No time agreed yet");
    expect(page).toContain("None on the map yet");
    expect(page).toContain("Nothing is open for them in the plan right now. See what changes at the next age band");
  });

  it("shows nothing unapproved, and never for an adult", () => {
    const map = family();
    const plan = buildPlan(map, day, allActions(map));
    const adult = map.people[0];
    expect(renderToStaticMarkup(<BandReview map={map} plan={plan} person={adult} label="You" onEdit={() => {}} onClose={() => {}} />)).toBe("");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(review(map)).toBe("");
  });
});

describe("w3-birthday claims", () => {
  const claims = JSON.parse(readFileSync("content/claims/register.json", "utf8")).claims as { id: string; owner: string; wording: string; sources: string[]; fixedParts?: string[] }[];
  const rows = claims.filter((c) => c.owner === "KW-352/w3-birthday");

  it("registers a contiguous run from CLM-7000, after CLM-6985, with every part in its source", () => {
    expect(rows.map((c) => c.id)).toEqual(Array.from({ length: rows.length }, (_, i) => `CLM-${7000 + i}`));
    const at = claims.findIndex((c) => c.id === "CLM-6985");
    const first = claims.findIndex((c) => c.id === "CLM-7000");
    expect(first).toBeGreaterThan(at);
    expect(claims.slice(first, first + rows.length).map((c) => c.id)).toEqual(rows.map((c) => c.id));
    for (const c of rows) for (const part of [c.wording, ...(c.fixedParts ?? [])]) {
      for (const file of c.sources) expect(readFileSync(file, "utf8"), `${c.id}: ${part}`).toContain(part);
    }
  });

  it("covers every card line", () => {
    const wording = rows.map((c) => c.wording);
    for (const card of Object.values(AGE_UP)) for (const sentence of [card.title, ...card.lines.flatMap((l) => l.split(/(?<=\.) /))]) {
      expect(wording).toContain(sentence);
    }
  });
});
