import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { libraryMedia, projectMedia, type MediaRecord } from "../lib/media-manifest";
import { syntheticMedia } from "./fixtures/guidance-audio-preview";

const hash = (input: string | Uint8Array) => createHash("sha256").update(input).digest("hex");

describe("reviewed generic media projection", () => {
  it("delivers the same exact bytes in the local audio and transcript pair", () => {
    const row = syntheticMedia(hash);
    const result = projectMedia(row);
    expect(result).toMatchObject({
      state: "available", sourceVersion: 2, sourceDate: row.source.date, reviewedOn: row.reviewedOn,
      locale: "en", transcript: row.transcript,
    });
    if (result.state !== "available") throw new Error("Expected playable fixture");
    expect(result.audioUrl).toMatch(/^data:audio\/wav;base64,/);
    expect(result.transcriptUrl).toMatch(/^data:text\/plain;charset=utf-8;base64,/);
    expect(Buffer.from(result.audioUrl.split(",")[1], "base64")).toEqual(Buffer.from(row.audio));
    expect(Buffer.from(result.transcriptUrl.split(",")[1], "base64").toString("utf8")).toBe(row.transcript);
  });

  it("keeps the actual catalogue empty and treats a missing record as unavailable", () => {
    expect(libraryMedia()).toEqual([]);
    expect(projectMedia()).toEqual({ state: "unavailable" });
  });

  it.each([
    ["a private audience", "school-account", "en"],
    ["another locale", "generic", "fr"],
  ])("cannot relabel a review for %s as generic English", (_label, audience, locale) => {
    const row = syntheticMedia(hash);
    const { sourceId, pin } = row.evidence.dependencies[0];
    const otherReview = hash(JSON.stringify([
      row.evidence.id, row.evidence.version, audience, locale, row.contentType,
      sourceId, pin!.fileHash, pin!.version, row.source.date, row.reviewedOn,
      hash(row.audio), row.transcript,
    ]));
    row.evidence.fileHash = row.evidence.reviewedHash = otherReview;
    expect(projectMedia(row)).toEqual({ state: "unavailable" });
  });

  const cases: [string, (row: MediaRecord) => void][] = [
    ["substituted audio", r => { r.audio[100] ^= 1; }],
    ["substituted transcript", r => { r.transcript += " Edited."; }],
    ["wrong locale", r => { r.locale = "en-GB"; }],
    ["private audience", r => { r.audience = "household"; }],
    ["unknown audience", r => { r.audience = ""; }],
    ["source identity retargeted with identical bytes", r => {
      r.source.evidence.id = "fixtures/other-source";
      r.evidence.dependencies = [{ ...r.evidence.dependencies[0], sourceId: r.source.evidence.id }];
    }],
    ["changed source bytes with old observation", r => { r.source.raw += " Edited."; }],
    ["stale source hash with updated observation", r => {
      r.source.raw += " Edited.";
      r.source.evidence.fileHash = r.source.evidence.reviewedHash = hash(r.source.raw);
    }],
    ["stale source version", r => { r.source.evidence.version = 3; }],
    ["source pin retargeted to the new version", r => {
      r.source.evidence.version = 3;
      r.evidence.dependencies[0].pin!.version = 3;
    }],
    ["missing source pin", r => { r.evidence.dependencies[0].pin = null; }],
    ["source withdrawn", r => { r.source.evidence.publication = "withdrawn"; }],
    ["source review unknown", r => { r.source.evidence.review = "unknown"; }],
    ["unknown approval", r => { r.evidence.review = "unknown"; }],
    ["missing approval hash", r => { r.evidence.reviewedHash = null; }],
    ["malformed approval hash", r => { r.evidence.reviewedHash = "bogus"; }],
    ["ineligible publication", r => { r.evidence.eligible = false; }],
    ["withdrawn media", r => { r.evidence.publication = "withdrawn"; }],
    ["missing audio", r => { r.audio = new Uint8Array(); }],
    ["missing transcript", r => { r.transcript = ""; }],
    ["non-finite version", r => { r.evidence.version = Infinity; }],
    ["missing version", r => { r.evidence.version = null; }],
    ["invalid date", r => { r.reviewedOn = "2026-02-30"; }],
    ["future date", r => { r.reviewedOn = "9999-01-01"; }],
    ["valid date substituted after review", r => { r.reviewedOn = "2026-01-04"; }],
    ["unknown content type", r => { r.contentType = "text/html"; }],
    ["oversized audio", r => { r.audio = new Uint8Array(256 * 1024 + 1); }],
    ["oversized transcript", r => { r.transcript = "é".repeat(10 * 1024); }],
  ];
  it.each(cases)("withholds all delivery data for %s", (_name, alter) => {
    const row = syntheticMedia(hash);
    alter(row);
    expect(projectMedia(row)).toEqual({ state: "unavailable" });
  });
});
