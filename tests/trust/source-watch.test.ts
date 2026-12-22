import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MATERIAL_BITS, clearRecheck, collectSources, distance, figuresHash, formatReport, pageDocuments, pageFigures, isPrivateAddress, isWatchableUrl, pageText, runWatch, simhash } from "../../scripts/sources/watch.mjs";
import { recheckFor } from "../../lib/trust/rechecks";

type Fp = { fingerprint?: string; pendingFingerprint?: string; figures?: string; pendingFigures?: string; documents?: string; pendingDocuments?: string };
const src = (out: { state: unknown }) => (out.state as { sources: Record<string, Fp> }).sources["https://example.gov.uk/scam-texts"];

/** KW167 source watcher (Team 10): a planted source change raises a recheck; noise doesn't; it never edits advice. */

const words = (n: number, seed: string) => Array.from({ length: n }, (_, i) => `${seed}${(i * 7919) % 997}`).join(" ");
const PAGE = `<html><head><script>var t=1</script><style>p{}</style></head><body><h1>Scam texts</h1><p>Updated 3 December 2026</p><p>${words(400, "w")}</p><p>Forward suspicious texts to the short number and delete them.</p></body></html>`;

function sandbox(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "kw-watch-"));
  fs.mkdirSync(path.join(root, "content", "guides"), { recursive: true });
  fs.mkdirSync(path.join(root, "content", "watch"), { recursive: true });
  fs.writeFileSync(path.join(root, "content", "guides", "parcel-texts.mdx"), `---\ntitle: "Parcel"\nslug: parcel-texts\nsourceLinks:\n  - title: "NCSC"\n    url: "https://example.gov.uk/scam-texts"\n---\nBody mentions url: "https://not-a-source.example".\n`);
  return root;
}

function save(root: string, out: { state: unknown; rechecks: unknown }) {
  fs.writeFileSync(path.join(root, "content/watch/state.json"), JSON.stringify(out.state));
  fs.writeFileSync(path.join(root, "content/watch/rechecks.json"), JSON.stringify(out.rechecks));
}

describe("fingerprints", () => {
  it("ignore scripts, styles, tags and numbers", () => {
    expect(pageText(PAGE)).not.toMatch(/var t|p\{|<|\d/);
    expect(simhash(pageText(PAGE))).toBe(simhash(pageText(PAGE.replace("3 December", "9 December"))));
  });

  it("move a little for a small edit and a lot for a rewrite", () => {
    const base = simhash(pageText(PAGE));
    const small = simhash(pageText(PAGE.replace("</body>", "<p>Accept cookies</p></body>")));
    const rewrite = simhash(pageText(PAGE.replace(words(400, "w"), words(400, "z"))));
    expect(distance(base, small)).toBeLessThan(MATERIAL_BITS);
    expect(distance(base, rewrite)).toBeGreaterThanOrEqual(MATERIAL_BITS);
  });
});

describe("fetch safety (Neon review)", () => {
  it("strips unclosed blocks in linear time", () => {
    const evil = "<!--<script".repeat(200_000);
    const t = Date.now();
    pageText(evil);
    pageText("<script>".repeat(200_000));
    expect(Date.now() - t).toBeLessThan(2000);
    expect(pageText("<p>kept</p><script>dropped")).toBe("kept");
  });

  it("watches only plain public https URLs", () => {
    expect(isWatchableUrl("https://www.ncsc.gov.uk/guidance/x")).toBe(true);
    for (const bad of ["http://www.ncsc.gov.uk/", "https://user:pw@example.gov.uk/", "https://127.0.0.1/", "https://[::1]/", "https://localhost/", "https://printer.local/", "https://example.gov.uk/a b", "https://example.gov.uk/`x`", "not a url"]) {
      expect(isWatchableUrl(bad), bad).toBe(false);
    }
  });

  it("refuses private and local addresses", () => {
    for (const ip of ["10.1.2.3", "127.0.0.1", "169.254.169.254", "172.20.0.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1"]) {
      expect(isPrivateAddress(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "151.101.1.1", "2a00:1450:4009::1"]) expect(isPrivateAddress(ip), ip).toBe(false);
  });
});

describe("watch run", () => {
  it("distinguishes first records from comparisons and retains the last full fetch across failures", async () => {
    const root = sandbox();
    const fetchPage = async () => ({ status: 200, html: PAGE });
    const first = await runWatch({ root, fetchPage, today: "2026-12-07" });
    expect(first.state.lastRun).toMatchObject({
      on: "2026-12-07", total: 1, firstRecorded: 1, compared: 0, failures: [], lastSuccessOn: "2026-12-07",
    });
    save(root, first);

    fs.writeFileSync(path.join(root, "content/guides/other.mdx"), '---\nslug: other\nsourceLinks:\n  - title: "Other"\n    url: "https://example.org/other"\n---\n');
    const partial = await runWatch({ root, today: "2026-12-08", fetchPage: async (url: string) =>
      url.endsWith("/other") ? fetchPage() : { status: 503, html: PAGE } });
    expect(partial.state.lastRun).toMatchObject({
      on: "2026-12-08", total: 2, firstRecorded: 1, compared: 0, lastSuccessOn: "2026-12-07",
      failures: [{ url: "https://example.gov.uk/scam-texts", status: 503, pages: ["/guides/parcel-texts"] }],
    });
    expect(src(partial)).toEqual(src(first));
    const report = formatReport(partial.report, partial.rechecks);
    expect(report).toContain("1 of 2 fetched");
    expect(report).toContain("0 compared");
    expect(report).toContain("1 failed");
    expect(report).toContain("2026-12-07");
    expect(report).toContain("HTTP 503) → /guides/parcel-texts");
    save(root, partial);
    const recovered = await runWatch({ root, fetchPage, today: "2026-12-09" });
    expect(recovered.state.lastRun).toMatchObject({ compared: 2, firstRecorded: 0, failures: [], lastSuccessOn: "2026-12-09" });
  });

  it("never counts an empty inventory or failed first fetch as a success", async () => {
    const root = sandbox();
    const fetchPage = async () => { throw new Error("offline"); };
    const failed = await runWatch({ root, fetchPage });
    expect(failed.state.lastRun).toMatchObject({ total: 1, compared: 0, firstRecorded: 0, lastSuccessOn: null });
    expect(formatReport(failed.report, failed.rechecks)).toContain("0 of 1 fetched");
    fs.writeFileSync(path.join(root, "content/guides/parcel-texts.mdx"), "---\nslug: parcel-texts\n---\n");
    const empty = await runWatch({ root, fetchPage });
    expect(empty.state.lastRun).toMatchObject({ total: 0, lastSuccessOn: null });
  });

  it("keeps the pages awaiting review and adds new dependencies even when the next fetch fails", async () => {
    const root = sandbox();
    const url = "https://example.gov.uk/scam-texts";
    save(root, {
      state: { sources: {} },
      rechecks: { rechecks: [{ url, raisedOn: "2026-12-07", pages: ["/guides/previous"] }] },
    });
    const out = await runWatch({ root, fetchPage: async () => ({ status: 200, html: " " }), today: "2026-12-08" });
    expect(out.report.unreachable).toHaveLength(1);
    expect(out.rechecks.rechecks[0].pages).toEqual(["/guides/parcel-texts", "/guides/previous"]);
    expect(formatReport(out.report, out.rechecks)).toContain(`Still open since 2026-12-07: ${url} → /guides/parcel-texts, /guides/previous`);
  });

  it("collects frontmatter source links only, with the pages that rely on them", () => {
    const s = collectSources(sandbox());
    expect([...s.keys()]).toEqual(["https://example.gov.uk/scam-texts"]);
    expect(s.get("https://example.gov.uk/scam-texts")).toEqual(["/guides/parcel-texts"]);
  });

  it("includes research library sources, skipping withdrawn ones and unsafe ids", () => {
    const root = sandbox();
    fs.mkdirSync(path.join(root, "content", "research"), { recursive: true });
    fs.writeFileSync(path.join(root, "content/research/sources.json"), JSON.stringify({ sources: [
      { id: "ofcom-2026", url: "https://example.gov.uk/scam-texts" },
      { id: "old", url: "https://example.org/old", status: "withdrawn" },
      { id: "bad id\"", url: "https://example.org/x" },
      { id: "local", url: "http://127.0.0.1/" },
    ] }));
    const s = collectSources(root);
    expect([...s.keys()]).toEqual(["https://example.gov.uk/scam-texts"]);
    expect(s.get("https://example.gov.uk/scam-texts")).toEqual(["/guides/parcel-texts", "/research#src-ofcom-2026"]);
  });

  it("includes family update sources, skipping withdrawn ones and unsafe ids", () => {
    const root = sandbox();
    fs.mkdirSync(path.join(root, "content", "changes"), { recursive: true });
    const sources = (url: string) => [{ title: "Official page", url }];
    fs.writeFileSync(path.join(root, "content/changes/log.json"), JSON.stringify({ entries: [
      { id: "CHG-001", sources: sources("https://example.org/rules") },
      { id: "CHG-002", sources: sources("https://example.org/old"), withdrawnOn: "2026-12-08" },
      { id: "bad id\"", sources: sources("https://example.org/x") },
      { id: "CHG-003", sources: sources("http://127.0.0.1/") },
    ] }));
    const s = collectSources(root);
    expect(s.get("https://example.org/rules")).toEqual(["/library/whats-changing#chg-001"]);
    expect([...s.keys()].filter((url) => url.includes("example.org") || url.includes("127"))).toEqual(["https://example.org/rules"]);
  });

  it("covers every real guide, evidence card and source record link", () => {
    const s = collectSources();
    expect(s.size).toBeGreaterThan(200);
    expect(s.get("https://www.ic3.gov/PSA/2024/PSA241203")).toContain("/trust/evidence/call-back-on-a-number-you-know");
  });

  it("raises a recheck for a planted change, keeps the old baseline, and clears only by a person", async () => {
    const root = sandbox();
    const guide = fs.readFileSync(path.join(root, "content/guides/parcel-texts.mdx"), "utf8");
    let html = PAGE;
    const fetchPage = async () => ({ status: 200, html });

    const first = await runWatch({ root, fetchPage, today: "2026-12-07" });
    expect(first.report.baseline).toHaveLength(1);
    save(root, first);

    html = PAGE.replace("3 December", "8 December");
    const quiet = await runWatch({ root, fetchPage, today: "2026-12-08" });
    expect(quiet.report.unchanged).toBe(1);
    expect(quiet.rechecks.rechecks).toEqual([]);
    save(root, quiet);

    html = PAGE.replace(words(400, "w"), words(400, "planted"));
    const changed = await runWatch({ root, fetchPage, today: "2026-12-09" });
    expect(changed.report.changed).toHaveLength(1);
    expect(changed.rechecks.rechecks[0]).toMatchObject({ url: "https://example.gov.uk/scam-texts", raisedOn: "2026-12-09", pages: ["/guides/parcel-texts"] });
    const st = src(changed);
    expect(st.fingerprint).toBe(src(first).fingerprint);
    expect(recheckFor("/guides/parcel-texts", changed.rechecks.rechecks)?.raisedOn).toBe("2026-12-09");
    save(root, changed);

    html = PAGE.replace(words(400, "w"), words(400, "planted")).replace("3 December", "5 December").replace("</body>", "<p>Accept cookies</p></body>");
    const again = await runWatch({ root, fetchPage, today: "2026-12-10" });
    expect(src(again).pendingFingerprint).toBe(st.pendingFingerprint);
    expect(again.rechecks.rechecks).toHaveLength(1);
    expect(again.rechecks.rechecks[0].raisedOn).toBe("2026-12-09");

    const cleared = clearRecheck({ state: again.state, rechecks: again.rechecks }, "https://example.gov.uk/scam-texts", "2026-12-10");
    expect(cleared.rechecks.rechecks).toEqual([]);
    expect(src(cleared).fingerprint).toBe(st.pendingFingerprint);

    expect(fs.readFileSync(path.join(root, "content/guides/parcel-texts.mdx"), "utf8")).toBe(guide);
  });

  it("raises a recheck when only the figures change, but not for dates or plain numbers", async () => {
    const root = sandbox();
    const stat = (pct: string, cost: string) => PAGE.replace("</body>", `<p>${pct} of adults got a scam text, losing &pound;${cost} on average; 1 in 4 replied.</p></body>`);
    let html = stat("43%", "1,250");
    const fetchPage = async () => ({ status: 200, html });
    expect(pageFigures(html)).toEqual(["1in4", "43%", "£1,250"]);
    save(root, await runWatch({ root, fetchPage, today: "2026-12-07" }));

    html = stat("43%", "1,250").replace("3 December", "9 December").replace("</body>", "<p>Step 2 of 5</p></body>");
    const quiet = await runWatch({ root, fetchPage, today: "2026-12-08" });
    expect(quiet.rechecks.rechecks).toEqual([]);
    save(root, quiet);

    html = stat("47 per cent", "1,250");
    const changed = await runWatch({ root, fetchPage, today: "2026-12-09" });
    expect(changed.report.changed[0]).toMatchObject({ figuresChanged: true });
    expect((changed.report.changed[0] as { bits: number }).bits).toBeLessThan(MATERIAL_BITS);
    expect(changed.rechecks.rechecks[0].reason).toMatch(/figures/);
    expect(changed.rechecks.rechecks[0].reason).not.toMatch(/wording|documents/);
    expect(src(changed).figures).toBe(src(quiet).figures);
    expect(src(changed).pendingFigures).toBe(figuresHash(pageFigures(html)));

    const cleared = clearRecheck({ state: changed.state, rechecks: changed.rechecks }, "https://example.gov.uk/scam-texts", "2026-12-09");
    expect(src(cleared).figures).toBe(figuresHash(pageFigures(html)));
    expect(src(cleared).pendingFigures).toBeUndefined();
  });

  it("raises a recheck when only a linked document's address changes", async () => {
    const root = sandbox();
    const withDoc = (href: string) => PAGE.replace("</body>", `<p><a href="/guidance/next">Next</a> <a href="${href}">Read the report (PDF)</a></p></body>`);
    let html = withDoc("https://assets.publishing.service.gov.uk/media/abc/report.pdf?v=1");
    const fetchPage = async () => ({ status: 200, html });
    expect(pageDocuments(html, "https://example.gov.uk/scam-texts")).toEqual(["assets.publishing.service.gov.uk/media/abc/report.pdf"]);
    expect(pageDocuments('<a href="files/a.PDF#p2">x</a><a href=\'/b.xlsx\'>y</a><a href="/about">z</a><a href="javascript:x.pdf">j</a>', "https://example.gov.uk/x/y")).toEqual(["example.gov.uk/b.xlsx", "example.gov.uk/x/files/a.PDF"]);
    save(root, await runWatch({ root, fetchPage, today: "2026-12-07" }));

    html = withDoc("https://assets.publishing.service.gov.uk/media/abc/report.pdf?v=2").replace("/guidance/next", "/guidance/other");
    const quiet = await runWatch({ root, fetchPage, today: "2026-12-08" });
    expect(quiet.rechecks.rechecks).toEqual([]);
    save(root, quiet);

    html = withDoc("https://assets.publishing.service.gov.uk/media/def/report-2026.pdf");
    const changed = await runWatch({ root, fetchPage, today: "2026-12-09" });
    expect(changed.report.changed[0]).toMatchObject({ documentsChanged: true, figuresChanged: false });
    expect(changed.rechecks.rechecks[0].reason).toMatch(/linked documents/);
    expect(src(changed).documents).toBe(src(quiet).documents);
    const pending = src(changed).pendingDocuments;
    expect(pending).toBe(figuresHash(pageDocuments(html, "https://example.gov.uk/scam-texts")));
    const cleared = clearRecheck({ state: changed.state, rechecks: changed.rechecks }, "https://example.gov.uk/scam-texts", "2026-12-09");
    expect(src(cleared).documents).toBe(pending);
    expect(src(cleared).pendingDocuments).toBeUndefined();
  });

  it("counts one page sent for two addresses as a failed fetch, not a change or a baseline", async () => {
    const root = sandbox();
    const url = "https://example.gov.uk/scam-texts";
    const other = "https://example.gov.uk/other";
    fs.writeFileSync(path.join(root, "content/guides/other.mdx"), `---\nslug: other\nsourceLinks:\n  - title: "Other"\n    url: "${other}"\n---\n`);
    const OTHER = PAGE.replace(words(400, "w"), words(400, "other"));
    const real = async (at: string) => ({ status: 200, html: at === other ? OTHER : PAGE });
    const blocked = async () => ({ status: 200, html: "<p>Checking that you are human</p>" });
    save(root, await runWatch({ root, fetchPage: real, today: "2026-12-07" }));
    const before = fs.readFileSync(path.join(root, "content/watch/state.json"), "utf8");

    const out = await runWatch({ root, fetchPage: blocked, today: "2026-12-08" });
    expect(out.report.unreachable).toMatchObject([{ url: other }, { url }]);
    expect(out.rechecks.rechecks).toEqual([]);
    expect(out.state.sources).toEqual(JSON.parse(before).sources);

    // An earlier run took the stand-in for the source. It is dropped, so the real page is a first record, not a change.
    const { fingerprint, ...rest } = src({ state: JSON.parse(before) });
    save(root, { state: { sources: { [url]: { ...rest, fingerprint: simhash(pageText("<p>Checking that you are human</p>")) } } }, rechecks: { rechecks: [] } });
    const dropped = await runWatch({ root, fetchPage: blocked, today: "2026-12-09" });
    expect(dropped.state.sources).toEqual({});
    save(root, dropped);
    const back = await runWatch({ root, fetchPage: real, today: "2026-12-10" });
    expect(back.report.baseline).toEqual([other, url]);
    expect(src(back).fingerprint).toBe(fingerprint);

    // It took the stand-in for a change. Clearing that recheck keeps the real page as the baseline.
    const mistaken = JSON.parse(before);
    mistaken.sources[url].pendingFingerprint = simhash(pageText("<p>Checking that you are human</p>"));
    save(root, { state: mistaken, rechecks: { rechecks: [{ url, raisedOn: "2026-12-08", pages: [] }] } });
    const still = await runWatch({ root, fetchPage: blocked, today: "2026-12-09" });
    expect(still.rechecks.rechecks).toHaveLength(1);
    expect(src(clearRecheck({ state: still.state, rechecks: still.rechecks }, url, "2026-12-09"))).toEqual(JSON.parse(before).sources[url]);

    // One real page at two addresses is still compared, and so is one address with two queries.
    const twice = await runWatch({ root, fetchPage: async () => ({ status: 200, html: PAGE }) });
    expect(twice.report.unreachable).toEqual([]);
    fs.writeFileSync(path.join(root, "content/guides/other.mdx"), `---\nslug: other\nsourceLinks:\n  - title: "Other"\n    url: "${url}?hl=en"\n---\n`);
    expect((await runWatch({ root, fetchPage: blocked })).report.unreachable).toEqual([]);
  });

  it("counts a page with no readable words as a failed fetch, even at one address", async () => {
    const root = sandbox();
    const url = "https://example.gov.uk/scam-texts";
    const blank = async () => ({ status: 200, html: "<html><head><script>check()</script></head><body></body></html>" });
    const first = await runWatch({ root, fetchPage: async () => ({ status: 200, html: PAGE }), today: "2026-12-07" });
    save(root, first);
    const out = await runWatch({ root, fetchPage: blank, today: "2026-12-08" });
    expect(out.report.unreachable).toMatchObject([{ url }]);
    expect(out.rechecks.rechecks).toEqual([]);
    expect(out.state.sources).toEqual(first.state.sources);

    // An earlier run took the empty page for a change, or for the source itself.
    save(root, { state: { sources: { [url]: { ...src(first), pendingFingerprint: simhash("") } } }, rechecks: { rechecks: [] } });
    expect((await runWatch({ root, fetchPage: blank })).state.sources).toEqual(first.state.sources);
    save(root, { state: { sources: { [url]: { ...src(first), fingerprint: simhash("") } } }, rechecks: { rechecks: [] } });
    expect((await runWatch({ root, fetchPage: blank })).state.sources).toEqual({});
  });

  it("keeps the recorded page when a changed page goes back before anyone clears the recheck", async () => {
    const root = sandbox();
    const url = "https://example.gov.uk/scam-texts";
    const first = await runWatch({ root, fetchPage: async () => ({ status: 200, html: PAGE }), today: "2026-12-07" });
    save(root, first);
    save(root, await runWatch({ root, fetchPage: async () => ({ status: 200, html: "<p>Down for repairs</p>" }), today: "2026-12-08" }));
    const back = await runWatch({ root, fetchPage: async () => ({ status: 200, html: PAGE }), today: "2026-12-09" });
    expect(back.rechecks.rechecks).toHaveLength(1);
    const cleared = clearRecheck({ state: back.state, rechecks: back.rechecks }, url, "2026-12-09");
    expect(cleared.rechecks.rechecks).toEqual([]);
    expect(src(cleared).fingerprint).toBe(src(first).fingerprint);
    expect(() => clearRecheck({ state: cleared.state, rechecks: cleared.rechecks }, url, "2026-12-09")).toThrow("No open recheck");
  });

  it("records figures for older state without raising a recheck", async () => {
    const root = sandbox();
    const first = await runWatch({ root, fetchPage: async () => ({ status: 200, html: PAGE }), today: "2026-12-07" });
    const old = src(first);
    delete old.figures;
    delete old.documents;
    save(root, first);
    const html = PAGE.replace("</body>", "<p>12.5% now</p></body>");
    const out = await runWatch({ root, fetchPage: async () => ({ status: 200, html }), today: "2026-12-08" });
    expect(out.rechecks.rechecks).toEqual([]);
    expect(src(out).figures).toBe(figuresHash(["12.5%"]));
  });

  it("reports an unreachable source without raising a recheck", async () => {
    const root = sandbox();
    const out = await runWatch({ root, fetchPage: async () => { throw new Error("blocked"); }, today: "2026-12-07" });
    expect(out.report.unreachable).toHaveLength(1);
    expect(out.rechecks.rechecks).toEqual([]);
  });
});
