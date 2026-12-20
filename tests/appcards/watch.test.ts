// KW-APPCARDS source watcher, offline only. The fixtures under tests/appcards/fixtures are synthetic pages written
// for these tests, not copies of any app maker's page. --live is never run here or in CI.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { confirmSource, fixtureFetcher, loadCards, recordFetch, runWatch, sourceUrls, textHash } from "../../scripts/appcards-watch.mjs";
import { appCards } from "../../lib/appcards/cards";
import { cardStatus, sourceNote, type WatchState } from "../../lib/appcards/trust";

const ROOT = join(__dirname, "..", "..");
const FIX = join(__dirname, "fixtures");
const page = (name: string) => readFileSync(join(FIX, name), "utf8");

function fixtureDir(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), "appcards-"));
  const manifest: Record<string, string> = {};
  Object.entries(files).forEach(([url, name], i) => { writeFileSync(join(dir, `${i}.html`), page(name)); manifest[url] = `${i}.html`; });
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  return dir;
}

describe("app cards watcher", () => {
  it("ignores scripts, dates and view counters but not wording", () => {
    expect(textHash(page("a.html"))).toBe(textHash(page("a-redated.html")));
    expect(textHash("Updated 2026-12-12 · 999 views")).toBe(textHash("Updated 2027-01-03 · 1,234 views"));
    expect(textHash("December 12, 2026 · Views: 500")).toBe(textHash("January 3, 2027 · Views: 510"));
    expect(textHash(page("a.html"))).not.toBe(textHash(page("a-changed.html")));
  });

  it.each([
    ["Direct messages are disabled for children under 16", "Direct messages are disabled for children under 13"],
    ["A 60-minute daily limit", "A 30-minute daily limit"],
    ["For ages 5 to 8", "For ages 5 to 9"],
    ["Quiet after 10pm", "Quiet after 9pm"],
    ["<p>Under 16</p><p>Views: 500</p>", "<p>Under 13</p><p>Views: 500</p>"],
    ["Under &#49;&#54;", "Under &#49;&#51;"],
  ])("withdraws the card when only a policy number changes in %s", (before, after) => {
    const card = appCards[0];
    const source = card.sources[0];
    const first = recordFetch({ sources: {} }, source.url, before, "2026-12-18");
    const next = recordFetch(first.state, source.url, after, "2026-12-19");
    expect(next.changed).toBe(true);
    expect(cardStatus(card, next.state, "2026-12-19")).toEqual({ state: "withdrawn", reasons: ["source-changed"] });
    expect(sourceNote(source, next.state)).toEqual({ kind: "read", date: source.accessed });
  });

  it("keeps the source-read date until a matching fetch or a human confirmation", () => {
    const source = appCards[0].sources[0];
    const first = recordFetch({ sources: {} }, source.url, page("a.html"), "2026-12-18").state;
    expect(sourceNote(source, first)).toEqual({ kind: "read", date: source.accessed });

    const next = recordFetch(first, source.url, page("a-redated.html"), "2026-12-19").state;
    expect(sourceNote(source, next)).toEqual({ kind: "fetched", date: "2026-12-19" });
    const confirmed = confirmSource(first, source.url, "2026-12-19");
    expect(sourceNote(source, confirmed)).toEqual({ kind: "fetched", date: "2026-12-18" });
  });

  it("records a baseline, flags a change, and clears it only on confirm", () => {
    const url = "https://example.org/a";
    let state = recordFetch({ sources: {} }, url, page("a.html"), "2026-12-18").state;
    expect(state.sources[url].baseline).toBe(state.sources[url].current);
    const changed = recordFetch(state, url, page("a-changed.html"), "2026-12-25");
    expect(changed.changed).toBe(true);
    expect(changed.state.sources[url].baseline).toBe(state.sources[url].baseline);
    state = confirmSource(changed.state, url, "2026-12-26");
    expect(state.sources[url]).toMatchObject({ baseline: changed.state.sources[url].current, confirmedOn: "2026-12-26" });
    expect(recordFetch(state, url, page("a-changed.html"), "2026-12-27").changed).toBe(false);
  });

  it("withdraws every card that uses a changed source, and only those", async () => {
    const cards = loadCards(ROOT);
    const urls = [...sourceUrls(cards).keys()] as string[];
    const target = appCards[0].sources[0].url;
    const first = await runWatch({ cards, state: { sources: {} }, today: "2026-12-18",
      fetchPage: fixtureFetcher(fixtureDir(Object.fromEntries(urls.map((u) => [u, "a.html"])))) });
    expect(first.report.changed).toEqual([]);
    expect(first.report.unchanged).toHaveLength(urls.length);
    const second = await runWatch({ cards, state: first.state, today: "2026-12-19",
      fetchPage: fixtureFetcher(fixtureDir(Object.fromEntries(urls.map((u) => [u, u === target ? "a-changed.html" : "a-redated.html"])))) });
    expect(second.report.changed.map((c: { url: string }) => c.url)).toEqual([target]);
    const watch = second.state as WatchState;
    const withdrawn = appCards.filter((c) => cardStatus(c, watch, "2026-12-19").state === "withdrawn").map((c) => c.slug);
    expect(withdrawn).toEqual(appCards.filter((c) => c.sources.some((s) => s.url === target)).map((c) => c.slug));
  });

  it("reports a failed fetch and changes nothing", async () => {
    const cards = loadCards(ROOT);
    const out = await runWatch({ cards, state: { sources: {} }, today: "2026-12-18", fetchPage: async () => { throw new Error("offline"); } });
    expect(out.state).toEqual({ sources: {} });
    expect(out.report.failed.length).toBe(sourceUrls(cards).size);
  });

  it("runs offline from the command line with --fixtures --dry and writes nothing", () => {
    const urls = [...sourceUrls(loadCards(ROOT)).keys()] as string[];
    const dir = fixtureDir(Object.fromEntries(urls.map((u) => [u, "a.html"])));
    const before = readFileSync(join(ROOT, "content/appcards/watch-state.json"), "utf8");
    const out = execFileSync(process.execPath, [join(ROOT, "scripts/appcards-watch.mjs"), "--fixtures", dir, "--dry"], { encoding: "utf8" });
    expect(out).toContain(`${urls.length} unchanged, 0 changed, 0 failed.`);
    expect(readFileSync(join(ROOT, "content/appcards/watch-state.json"), "utf8")).toBe(before);
  });

  it("previews --confirm without writing, then confirms only without --dry", () => {
    // The CLI resolves state relative to its script, so use an isolated copy.
    const root = mkdtempSync(join(tmpdir(), "appcards-confirm-"));
    try {
      mkdirSync(join(root, "scripts/sources"), { recursive: true });
      mkdirSync(join(root, "content/appcards"), { recursive: true });
      for (const file of ["scripts/appcards-watch.mjs", "scripts/sources/watch.mjs"]) {
        copyFileSync(join(ROOT, file), join(root, file));
      }
      const url = "https://example.org/a";
      const path = join(root, "content/appcards/watch-state.json");
      const before = JSON.stringify({ sources: { [url]: { baseline: "old", current: "new", fetchedOn: "2026-12-18" } } });
      writeFileSync(path, before);
      const args = [join(root, "scripts/appcards-watch.mjs"), "--confirm", url];
      const preview = execFileSync(process.execPath, [...args, "--dry"], { encoding: "utf8" });
      expect(readFileSync(path, "utf8")).toBe(before);
      expect(preview).toContain(`Would confirm ${url}`);
      execFileSync(process.execPath, args);
      expect(JSON.parse(readFileSync(path, "utf8")).sources[url]).toMatchObject({
        baseline: "new", current: "new", confirmedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("is never run live by CI", () => {
    const dir = join(ROOT, ".github/workflows");
    for (const file of readdirSync(dir)) expect(readFileSync(join(dir, file), "utf8")).not.toMatch(/appcards-watch[^\n]*--live/);
    const pkg = readFileSync(join(ROOT, "package.json"), "utf8");
    expect(pkg).not.toMatch(/appcards-watch[^\n]*--live/);
  });
});
