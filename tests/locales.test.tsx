import { createHash } from "node:crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageChoice } from "../components/LanguageChoice";
import { FIXTURE_LOCALE, resolveLocale, SOURCE_LOCALE, type LocaleInput } from "../lib/locales";

const sha = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");
const original = "Original fixture wording.";
const synthetic = "Fixture token <example>.";
const raw = `---\ntitle: Fixture source\n---\n${original}`;
const sourceHash = sha(raw);
const sourceId = "fixtures/source.mdx";
const assetId = "fixtures/synthetic-locale.json";
const artifactHash = sha(JSON.stringify([assetId, 1, FIXTURE_LOCALE, sourceId, sourceHash, 2, synthetic]));
const fixture: Required<LocaleInput> = {
  source: {
    raw,
    evidence: { id: sourceId, fileHash: sourceHash, version: 2, review: "reviewed",
      reviewedHash: sourceHash, publication: "published", eligible: true },
  },
  candidate: {
    text: synthetic,
    evidence: { id: assetId, fileHash: artifactHash, version: 1, review: "reviewed",
      reviewedHash: artifactHash, publication: "published", eligible: true, downloaded: false,
      dependencies: [{ sourceId, pin: { fileHash: sourceHash, version: 2 } }] },
  },
};

const fallback = (text = original) => ({
  lang: SOURCE_LOCALE, text, notice: "That language version is unavailable. Showing the original English text.",
});

describe("source-linked fixture locale", () => {
  it("resolves exact reviewed text only when the fixture locale is requested", () => {
    expect(resolveLocale(fixture, FIXTURE_LOCALE)).toEqual({
      lang: FIXTURE_LOCALE, text: synthetic, notice: "Synthetic fixture text. This is not an approved translation.",
    });
    expect(resolveLocale(fixture, SOURCE_LOCALE)).toEqual({ lang: SOURCE_LOCALE, text: original, notice: "" });
    expect(resolveLocale(fixture, "en-x-unsupported")).toEqual(fallback());
  });

  it.each([
    ["changed rendered bytes", (input: typeof fixture) => { input.candidate.text += " "; }],
    ["missing text", (input: typeof fixture) => { input.candidate.text = ""; }],
    ["changed asset identity", (input: typeof fixture) => { input.candidate.evidence.id = "fixtures/other.json"; }],
    ["unreviewed", (input: typeof fixture) => { input.candidate.evidence.review = "unreviewed"; }],
    ["withdrawn", (input: typeof fixture) => { input.candidate.evidence.publication = "withdrawn"; }],
    ["ineligible", (input: typeof fixture) => { input.candidate.evidence.eligible = false; }],
    ["wrong review hash", (input: typeof fixture) => { input.candidate.evidence.reviewedHash = sourceHash; }],
    ["wrong asserted file hash", (input: typeof fixture) => { input.candidate.evidence.fileHash = sourceHash; }],
    ["changed current source version", (input: typeof fixture) => { input.source.evidence.version = 3; }],
    ["source withdrawn", (input: typeof fixture) => { input.source.evidence.publication = "withdrawn"; }],
    ["missing source observation", (input: typeof fixture) => { input.source.evidence.fileHash = null; }],
    ["missing historical pin", (input: typeof fixture) => { input.candidate.evidence.dependencies = [{ sourceId, pin: null }]; }],
  ] as const)("falls back for %s", (_label, change) => {
    const input = structuredClone(fixture);
    change(input);
    expect(resolveLocale(input, FIXTURE_LOCALE)).toEqual(fallback());
  });

  it("rejects a candidate reviewed for another locale or another source, even with identical wording", () => {
    const otherSource = "fixtures/other-source.mdx";
    for (const [locale, id] of [[FIXTURE_LOCALE, otherSource], ["en-x-unsupported", sourceId]]) {
      const input = structuredClone(fixture);
      const hash = sha(JSON.stringify([assetId, 1, locale, id, sourceHash, 2, synthetic]));
      Object.assign(input.candidate.evidence, {
        fileHash: hash, reviewedHash: hash, dependencies: [{ sourceId: id, pin: { fileHash: sourceHash, version: 2 } }],
      });
      expect(resolveLocale(input, FIXTURE_LOCALE)).toEqual(fallback());
      if (id === otherSource) {
        // Relabelling both the evidence and the historical pin cannot retarget the reviewed bytes.
        input.candidate.evidence.dependencies = fixture.candidate.evidence.dependencies;
        expect(resolveLocale(input, FIXTURE_LOCALE)).toEqual(fallback());
      }
    }
  });

  it("falls back to edited source content whether the observation is stale or has been updated", () => {
    const edited = "Edited fixture wording.";
    const input = structuredClone(fixture);
    input.source.raw = raw.replace(original, edited);
    expect(resolveLocale(input, FIXTURE_LOCALE)).toEqual(fallback(edited));
    const hash = sha(input.source.raw);
    Object.assign(input.source.evidence, { fileHash: hash, reviewedHash: hash, version: 3 });
    expect(resolveLocale(input, FIXTURE_LOCALE)).toEqual(fallback(edited));
  });

  it("handles missing candidates and missing or empty source content", () => {
    expect(resolveLocale({ source: fixture.source }, FIXTURE_LOCALE)).toEqual(fallback());
    for (const source of [undefined, { ...fixture.source, raw: raw.replace(original, "") }]) {
      expect(resolveLocale({ source, candidate: fixture.candidate }, FIXTURE_LOCALE)).toEqual({
        lang: SOURCE_LOCALE, text: "", notice: "Source content is unavailable.",
      });
    }
  });
});

describe("fixture chooser composition", () => {
  it("renders labeled native choices and their resolved, language-tagged panels", () => {
    const html = renderToStaticMarkup(<LanguageChoice {...fixture} />);
    expect(html).toContain("<legend>Language choice (fixture only)</legend>");
    expect(html).toMatch(/<input type="radio" id="([^"]+)-source" name="\1" class="peer\/source" checked=""\/><label for="\1-source">Original English<\/label>/);
    expect(html).toMatch(/<input type="radio" id="([^"]+)-fixture" name="\1" class="peer\/fixture"\/><label for="\1-fixture">Synthetic test locale<\/label>/);
    expect(html).toContain('<div class="hidden peer-checked/source:block"><p lang="en" class="whitespace-pre-wrap">Original fixture wording.</p></div>');
    expect(html).toContain(`<div class="hidden peer-checked/fixture:block"><p lang="en">Synthetic fixture text. This is not an approved translation.</p><p lang="${FIXTURE_LOCALE}" class="whitespace-pre-wrap">Fixture token &lt;example&gt;.</p></div>`);
  });

  it("renders the resolver's fallback within the selected fixture panel, with no stale text in the markup", () => {
    const source = { ...fixture.source, raw: raw.replace(original, "Edited fixture wording.") };
    const html = renderToStaticMarkup(<LanguageChoice source={source} candidate={fixture.candidate} />);
    expect(html).toContain('<div class="hidden peer-checked/fixture:block"><p lang="en">That language version is unavailable. Showing the original English text.</p><p lang="en" class="whitespace-pre-wrap">Edited fixture wording.</p></div>');
    expect(html).not.toContain("Fixture token");
    expect(html).not.toContain(`lang="${FIXTURE_LOCALE}"`);
    const missing = renderToStaticMarkup(<LanguageChoice candidate={fixture.candidate} />);
    expect(missing).toContain("Source content is unavailable.");
    expect(missing).not.toContain("Fixture token");
  });
});
