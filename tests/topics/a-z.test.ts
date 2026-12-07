import { describe, expect, it } from "vitest";
import { AREAS } from "../../lib/topics/areas";
import { getPlatformEntries } from "../../lib/topics/platforms";
import { compareKeys, getAZEntries, groupByLetter, letterFor, sortKey } from "../../lib/topics/a-z";

describe("A to Z index (KW-AG-103)", () => {
  const entries = getAZEntries();
  const platforms = getPlatformEntries();
  const areaSlugs = new Set(AREAS.map((a) => a.slug));
  const platformSlugs = new Set(platforms.map((p) => p.slug));

  it("lists every area and every platform", () => {
    for (const a of AREAS) expect(entries, a.slug).toContainEqual({ label: a.name, href: `/topics/${a.slug}`, area: a.name });
    for (const p of platforms) expect(entries.some((e) => e.href === `/apps/${p.slug}` && e.label === p.name), p.slug).toBe(true);
  });

  it("lists the items of every area except apps, which come from the guides", () => {
    for (const a of AREAS.filter((x) => x.slug !== "apps-games-and-social")) {
      for (const item of a.items) expect(entries.some((e) => e.label === item), `${a.slug}: ${item}`).toBe(true);
    }
  });

  it("has no duplicate labels and keeps the /apps/ page for a shared one", () => {
    const labels = entries.map((e) => e.label);
    expect(new Set(labels).size).toBe(labels.length);
    const screenTime = entries.find((e) => e.label === "Apple Screen Time");
    expect(screenTime?.href).toBe("/apps/apple-screen-time");
    expect(screenTime?.area).toBe("Devices and home network");
  });

  it("links only to real area and platform pages", () => {
    for (const e of entries) {
      const m = /^\/(topics|apps)\/([a-z0-9-]+)$/.exec(e.href);
      expect(m, e.href).not.toBeNull();
      expect((m![1] === "topics" ? areaSlugs : platformSlugs).has(m![2]), e.href).toBe(true);
    }
  });

  it("is sorted, ignoring case, quote marks and a leading A or The", () => {
    const keys = entries.map((e) => sortKey(e.label));
    expect(keys).toEqual([...keys].sort(compareKeys));
    const ages = entries.filter((e) => e.label.startsWith("Ages")).map((e) => e.label);
    expect(ages).toEqual(["Ages 5 to 10", "Ages 11 to 12", "Ages 13 to 14", "Ages 15 to 16", "Ages 17 to 18"]);
    expect(sortKey("A first phone")).toBe("first phone");
    expect(sortKey("The callback routine")).toBe("callback routine");
    expect(sortKey("“Hi mum” and parcel texts")).toBe("hi mum” and parcel texts");
  });

  it("groups each entry under the right letter, with # first", () => {
    const groups = groupByLetter(entries);
    expect(groups.flatMap((g) => g.entries)).toHaveLength(entries.length);
    for (const g of groups) for (const e of g.entries) expect(letterFor(e.label), e.label).toBe(g.letter);
    expect(letterFor("A first phone")).toBe("F");
    expect(letterFor("12 steps")).toBe("#");
    const mixed = groupByLetter([{ label: "Zoo", href: "/x", area: "" }, { label: "9 things", href: "/y", area: "" }]);
    expect(mixed.map((g) => g.letter)).toEqual(["#", "Z"]);
  });

  it("makes no safety, protection, guarantee or detection claims outside guide names", () => {
    const names = new Set(platforms.map((p) => p.name));
    for (const e of entries.filter((x) => !names.has(x.label))) {
      expect(e.label).not.toMatch(/\b(safe|safer|protected|guarantee|guaranteed|detects)\b/i);
    }
  });
});
