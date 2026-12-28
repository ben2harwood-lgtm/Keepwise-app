import { describe, expect, it } from "vitest";
import log from "../../content/changes/log.json";
import register from "../../content/claims/register.json";
import { entryProblems } from "../../lib/changes/check";
import { changeLines, COPY } from "../../lib/changes/copy";
import { reasons, sortForHousehold } from "../../lib/changes/match";
import { publishedChanges, screenApproved } from "../../lib/changes/published";
import { answerTo, readFamilyUpdates, toggleAnswer } from "../../lib/changes/state";
import type { Affects, ChangeEntry } from "../../lib/changes/types";
import { getGuide } from "../../lib/guides";
import { startMap, type HouseholdMap } from "../../lib/household/state";

const entries = log.entries as ChangeEntry[];
const day = "2026-12-22";
const entry: ChangeEntry = {
  id: "CHG-900", kind: "app", state: "changed", date: "2026-12-01", title: "Test change", changed: "Something changed.",
  means: "It matters a little.", todo: "Look at it together.", affects: { who: "children", uses: ["app:roblox"] },
  sources: [{ title: "Official page", url: "https://example.org/a", checkedOn: day }],
  publishedOn: day, reviewBy: "2027-02-01", checkedBy: "Writer", reviewedBy: "Reviewer",
};
const yes = () => true;

/** You, an 11 to 12 year old who plays Roblox and a 15 to 16 year old on Instagram with an iPhone. */
function family(): HouseholdMap {
  const map = startMap({ adults: [], children: ["11-12", "15-16"], older: [] }, day);
  map.people[0].apps = ["instagram", "roblox"];
  map.people[1].apps = ["roblox"];
  map.people[2].apps = ["instagram"];
  map.people[2].devices = ["iphone"];
  map.shared = ["router"];
  return map;
}

describe("the change log", () => {
  it("holds only complete entries with unique ids and pages that exist", () => {
    for (const e of entries) {
      expect(entryProblems(e), e.id).toEqual([]);
      const slug = /^\/guides\/([a-z0-9-]+)$/.exec(e.link?.href ?? "")?.[1];
      if (e.link?.href.startsWith("/")) expect(slug && getGuide(slug), e.id).toBeTruthy();
    }
    expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length);
  });

  it("registers every line members would read, word for word", () => {
    const { heading, ...rest } = COPY;
    const wanted = [["screen", heading, Object.values(rest)] as const, ...entries.map((e) => [e.id, e.title, changeLines(e)] as const)];
    for (const [id, wording, lines] of wanted) {
      const rows = register.claims.filter((c) => c.owner === `KW-CHANGES/${id}`);
      expect(rows.map((c) => ({ wording: c.wording, lines: (c as { lines?: string[] }).lines })), id).toEqual([{ wording, lines }]);
    }
  });

  it.each<[string, Partial<ChangeEntry>]>([
    ["a source that isn't https", { sources: [{ title: "x", url: "http://example.org", checkedOn: day }] }],
    ["no source", { sources: [] }],
    ["an app that isn't on the map", { affects: { who: "children", uses: ["app:myspace" as never] } }],
    ["an inherited name as an app", { affects: { who: "children", uses: ["app:toString" as never] } }],
    ["ages for adults", { affects: { who: "anyone", ages: ["11-12"] } }],
    ["a review date too far away", { reviewBy: "2027-06-01" }],
    ["a future change that isn't marked as planned", { date: "2027-01-10" }],
    ["a plan still showing on its own day", { state: "planned", date: "2027-01-10", reviewBy: "2027-01-10" }],
    ["no place for a second reader's name", { reviewedBy: undefined }],
    ["a hold with no reason", { hold: "" }],
    ["an outside link written like a page of ours", { link: { href: "//example-org", label: "Go" } }],
    ["an outside link that isn't one of its sources", { link: { href: "https://example.org", label: "Go" } }],
  ])("refuses %s", (_, change) => {
    expect(entryProblems({ ...entry, ...change })).not.toEqual([]);
    expect(publishedChanges(day, { entries: [{ ...entry, ...change }], rechecks: [], approved: yes })).toEqual([]);
  });
});

describe("what members are shown", () => {
  const show = (change: Partial<ChangeEntry> = {}, today = day, approved: () => boolean = yes) =>
    publishedChanges(today, { entries: [{ ...entry, ...change }], rechecks: [], approved }).map(({ id }) => id);

  it("shows a checked, reviewed and approved change until its review day", () => {
    expect(entryProblems(entry)).toEqual([]);
    expect(show()).toEqual(["CHG-900"]);
    expect(show({}, "2027-02-01")).toEqual(["CHG-900"]);
    expect(show({}, "2027-02-02")).toEqual([]);
    expect(show({}, "2026-12-21")).toEqual([]);
  });

  it("hides one that is unapproved, unreviewed, reviewed by its writer or withdrawn", () => {
    expect(show({}, day, () => false)).toEqual([]);
    expect(show({ reviewedBy: "" })).toEqual([]);
    expect(show({ reviewedBy: "Writer" })).toEqual([]);
    expect(show({ withdrawnOn: day })).toEqual([]);
  });

  it("doesn't count a source check that hasn't happened yet", () => {
    expect(show({ sources: [...entry.sources, { title: "Another", url: "https://example.org/b", checkedOn: "2026-12-23" }] })).toEqual([]);
  });

  it("keeps the under-16 rules hidden while launch rule 4 stands, even with every wording approved", () => {
    const ids = publishedChanges("2026-12-27", { rechecks: [], approved: yes }).map(({ id }) => id);
    expect(ids).toEqual(["CHG-002", "CHG-003", "CHG-004"]);
    expect(show({ hold: "A rule says so." })).toEqual([]);
    // Any other entry about the same rules needs the same hold.
    for (const e of entries) if (e.kind === "law" && /under.16|social media/i.test(changeLines(e).join(" "))) expect(e.hold, e.id).toMatch(/Launch rule 4/);
  });

  it("says when an official page behind it has changed since", () => {
    const [change] = publishedChanges(day, { entries: [entry], rechecks: [{ url: "https://example.org/a" }], approved: yes });
    expect(change.rechecking).toBe(true);
  });

  it("sends the browser no editorial notes", () => {
    const [change] = publishedChanges(day, { entries: [entry], rechecks: [], approved: yes });
    expect(Object.keys(change)).not.toEqual(expect.arrayContaining(["checkedBy"]));
    expect(JSON.stringify(change)).not.toMatch(/Writer|Reviewer/);
  });

  it("shows nothing that Ben hasn't approved", () => {
    const approved = (owner: string) => register.claims.some((c) => c.owner === owner && c.status === "approved");
    expect(screenApproved()).toBe(approved("KW-CHANGES/screen"));
    for (const { id } of publishedChanges(day)) expect(approved(`KW-CHANGES/${id}`), id).toBe(true);
  });
});

describe("matching a change to a household", () => {
  const who = (affects: Affects, map = family()) => reasons(affects, map);

  it("finds the child who uses the app, not the adult", () => {
    expect(who({ who: "children", uses: ["app:roblox"] })).toEqual([{ person: "p2", because: ["Roblox"] }]);
    expect(who({ who: "anyone", uses: ["app:roblox"] }).map(({ person }) => person)).toEqual(["p1", "p2"]);
  });

  it("needs both the age and the app when both are given", () => {
    expect(who({ who: "children", ages: ["15-16"], uses: ["app:roblox"] })).toEqual([]);
    expect(who({ who: "children", ages: ["15-16"], uses: ["app:instagram", "device:iphone"] })).toEqual([{ person: "p3", because: ["Instagram", "iPhone"] }]);
  });

  it("matches a law by age alone, and shared things to the home", () => {
    expect(who({ who: "children", ages: ["5-10", "11-12"] })).toEqual([{ person: "p2", because: ["age 11 to 12"] }]);
    expect(who({ who: "anyone", uses: ["shared:router"] })).toEqual([{ person: null, because: ["Home broadband router"] }]);
  });

  it("matches nobody in a home without children when a change is about children", () => {
    const adults = startMap({ adults: ["partner"], children: [], older: [] }, day);
    adults.shared = ["router"];
    expect(who({ who: "children", uses: ["shared:router", "app:roblox"] }, adults)).toEqual([]);
  });

  it("never drops a change that doesn't match", () => {
    const changes = publishedChanges(day, { entries: [entry, { ...entry, id: "CHG-901", affects: { who: "children", uses: ["app:twitch"] } }], rechecks: [], approved: yes });
    const { yours, others } = sortForHousehold(changes, family());
    expect(yours.map(({ change }) => change.id)).toEqual(["CHG-900"]);
    expect(others.map(({ id }) => id)).toEqual(["CHG-901"]);
  });
});

describe("answers", () => {
  it("switch, undo, and keep the answers to changes that are hidden for now", () => {
    const done = toggleAnswer(null, "CHG-001", "done");
    expect(done).toEqual({ version: 1, done: ["CHG-001"], notForUs: [] });
    expect(toggleAnswer(done, "CHG-001", "notForUs")).toEqual({ version: 1, done: [], notForUs: ["CHG-001"] });
    expect(answerTo(toggleAnswer(done, "CHG-001", "done"), "CHG-001")).toBeNull();
    expect(toggleAnswer(done, "CHG-002", "done").done).toEqual(["CHG-001", "CHG-002"]);
  });
  it("keep the newest hundred", () => {
    let stored = toggleAnswer(null, "CHG-001", "done");
    for (let n = 2; n <= 101; n++) stored = toggleAnswer(stored, `CHG-${String(n).padStart(3, "0")}`, "done");
    expect(stored.done).toHaveLength(100);
    expect(answerTo(stored, "CHG-101")).toBe("done");
    expect(readFamilyUpdates(stored)).toEqual(stored);
  });
  it("accept change ids only", () => {
    const good = { version: 1, done: ["CHG-001"], notForUs: [] };
    expect(readFamilyUpdates(good)).toEqual(good);
    for (const bad of [{ ...good, done: ["Sam"] }, { ...good, done: ["CHG-001", "CHG-001"] }, { ...good, extra: 1 }, { version: 1, done: [] }, null]) expect(readFamilyUpdates(bad)).toBeNull();
  });
});

describe("the notices report", () => {
  const claims = [{ owner: "KW-CHANGES/CHG-900", status: "approved", wording: entry.title, lines: changeLines(entry) }];
  it("says where each change stands", async () => {
    const { status } = await import("../../scripts/changes/notices.mjs");
    const at = (change: Partial<ChangeEntry>, today = day, more = {}) => status({ ...entry, ...change }, { claims, rechecks: [], today, published: yes, screens: true, ...more }).state;
    expect(at({})).toBe("live");
    expect(at({}, "2027-02-02")).toBe("hidden");
    expect(at({ reviewedBy: "" })).toBe("waiting");
    expect(at({}, day, { claims: [] })).toBe("waiting");
    expect(at({}, day, { screens: false })).toBe("waiting");
    // The page's own rules have the last word, whatever this report thinks.
    expect(at({}, day, { published: () => false })).toBe("waiting");
    expect(at({ withdrawnOn: day })).toBe("withdrawn");
    expect(at({ hold: "A rule says so." })).toBe("held");
    // A page nobody has read is named even when something else is due too.
    const { needs } = status(entry, { claims, rechecks: [], today: "2027-01-30", published: yes, screens: true, watched: () => false });
    expect(needs).toMatch(/a check by 2027-02-01; .*example\.org\/a/);
    expect(status(entry, { claims: [], rechecks: [], today: day, published: yes, screens: true, watched: () => false }).needs).toContain("https://example.org/a");
  });
  it("only guesses things that are on the household map", async () => {
    const { usesFor } = await import("../../scripts/changes/notices.mjs");
    const { getGuides } = await import("../../lib/guides");
    const uses = usesFor(getGuides().flatMap((g) => g.platforms ?? []));
    expect(uses.length).toBeGreaterThan(5);
    expect(entryProblems({ ...entry, affects: { who: "children", uses } })).toEqual([]);
  });
});
