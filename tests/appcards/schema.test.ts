// KW-APPCARDS frozen tests: card schema, no card without a date and a source, no pricing or buy text,
// no claim of official endorsement. Do not loosen these to make a card pass: fix the card.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { appCards } from "../../lib/appcards/cards";
import { appCardsCopy } from "../../lib/appcards/copy";
import { ENDORSEMENT_TEXT, PRICING_TEXT, PROMISE_TEXT, validateCard, type AppCard } from "../../lib/appcards/schema";

const ROOT = join(__dirname, "..", "..");
const clone = (): AppCard => JSON.parse(JSON.stringify(appCards[0]));

describe("app cards: the shipped set", () => {
  it("ships at least the first ten cards and every one is valid", () => {
    expect(appCards.length).toBeGreaterThanOrEqual(10);
    for (const card of appCards) expect(validateCard(card)).toEqual([]);
  });

  it("has unique slugs and lists every card file (no orphans)", () => {
    const files = readdirSync(join(ROOT, "content/appcards/cards")).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, "")).sort();
    const slugs = appCards.map((c) => c.slug).sort();
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toEqual(files);
  });

  it("cites only sources recorded in the repository, at the same address", () => {
    for (const card of appCards) for (const s of card.sources) {
      expect(existsSync(join(ROOT, s.repoRef)), `${card.slug}: ${s.repoRef}`).toBe(true);
      expect(readFileSync(join(ROOT, s.repoRef), "utf8"), `${card.slug}: ${s.url}`).toContain(s.url);
    }
  });

  it("records an access date for each source that the repository also records", () => {
    // The 12 December guide audit records every page it opened that day.
    const audit = readFileSync(join(ROOT, "docs/content/guides-qa-2026-12.md"), "utf8");
    for (const card of appCards) for (const s of card.sources) {
      const text = readFileSync(join(ROOT, s.repoRef), "utf8");
      const at = text.indexOf(s.url);
      const near = text.slice(at, at + s.url.length + 80);
      // The repository keeps the latest consultation; a later re-check of the same page doesn't undo the card's read.
      const recorded = near.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      expect(at, `${card.slug}: ${s.url}`).toBeGreaterThanOrEqual(0);
      const audited = s.accessed === "2026-12-12" && audit.includes(`(${s.url})`);
      expect(near.includes(s.accessed) || (!!recorded && recorded >= s.accessed) || audited, `${card.slug}: ${s.url} recorded ${recorded}, card read ${s.accessed}`).toBe(true);
    }
  });

  it("states every setting as source-only, never as checked for the family's version", () => {
    for (const card of appCards) for (const s of card.settings) expect(s.basis).toBe("source-only");
  });

  it("keeps prices, buying, endorsement and promise words off every card and the page wording", () => {
    const lines = [...appCards.flatMap((c) => [c.name, c.whatItIs, c.whoUsesIt, ...c.askYourChild,
      ...c.settings.flatMap((s) => [s.name, s.where, s.what]), ...c.sources.flatMap((s) => [s.title, s.publisher])]),
    ...Object.values(appCardsCopy)];
    for (const line of lines) {
      expect(PRICING_TEXT.test(line), line).toBe(false);
      expect(ENDORSEMENT_TEXT.test(line), line).toBe(false);
      expect(PROMISE_TEXT.test(line), line).toBe(false);
    }
  });
});

describe("app cards: the validator", () => {
  it("rejects a card with no date", () => {
    const a = clone(); (a as Partial<AppCard>).lastChecked = undefined;
    expect(validateCard(a).join(" ")).toContain("lastChecked");
    const b = clone(); b.expiresOn = "soon";
    expect(validateCard(b).join(" ")).toContain("expiresOn");
  });

  it("rejects a card with no source, a source with no access date, and a setting with no source", () => {
    const a = clone(); a.sources = [];
    expect(validateCard(a).join(" ")).toContain("dated source");
    const b = clone(); (b.sources[0] as Partial<AppCard["sources"][0]>).accessed = undefined;
    expect(validateCard(b).join(" ")).toContain("accessed");
    const c = clone(); c.settings[0].sources = [];
    expect(validateCard(c).join(" ")).toContain("at least one source");
    const d = clone(); d.settings[0].sources = ["not-a-source"];
    expect(validateCard(d).join(" ")).toContain("unknown source");
    const e = clone(); e.sources[0].url = "http://example.com/";
    expect(validateCard(e).join(" ")).toContain("https");
  });

  it("rejects an expiry too far ahead or before the check date", () => {
    const a = clone(); a.expiresOn = "2028-01-01";
    expect(validateCard(a).join(" ")).toContain("within");
    const b = clone(); b.expiresOn = b.lastChecked;
    expect(validateCard(b).join(" ")).toContain("after lastChecked");
  });

  it("rejects any setting basis other than source-only", () => {
    const a = clone(); (a.settings[0] as { basis: string }).basis = "checked-in-app";
    expect(validateCard(a).join(" ")).toContain("source-only");
  });

  it.each(["£4.99 a month", "Buy Robux here", "Upgrade to Family Plus", "Go to checkout", "worth £50", "$10"])(
    "rejects pricing or buy text: %s", (line) => {
      const a = clone(); a.whatItIs = line;
      expect(validateCard(a).join(" ")).toContain("pricing");
    });

  it.each(["Endorsed by Roblox", "Approved by Google", "Our official partner", "Certified settings", "Settings verified for you", "Officially recommended"])(
    "rejects an endorsement or verification claim: %s", (line) => {
      const a = clone(); a.whoUsesIt = line;
      expect(validateCard(a).join(" ")).toContain("endorsement");
    });

  it("requires questions to ask your child", () => {
    const a = clone(); a.askYourChild = [];
    expect(validateCard(a).join(" ")).toContain("question");
    const b = clone(); b.askYourChild = ["Tell me about it."];
    expect(validateCard(b).join(" ")).toContain("must be a question");
  });
});
