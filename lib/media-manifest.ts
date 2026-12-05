import { createHash } from "node:crypto";
import { contentHash } from "./blocks/publish";
import { assetCurrentness, type DerivedAsset, type VersionEvidence } from "./derived-assets";
import { SOURCE_LOCALE } from "./locales";

/** Trusted local catalogue inputs only. Evidence is recorded independently of delivery. */
export interface MediaRecord {
  audience: string;
  locale: string;
  contentType: string;
  audio: Uint8Array;
  transcript: string;
  source: { raw: string; date: string; evidence: VersionEvidence };
  reviewedOn: string;
  evidence: DerivedAsset;
}

export type GuidanceMedia =
  | { state: "unavailable" }
  | {
      state: "available";
      locale: typeof SOURCE_LOCALE;
      audioUrl: string;
      transcript: string;
      transcriptUrl: string;
      filename: string;
      sourceVersion: number;
      sourceDate: string;
      reviewedOn: string;
    };

function validDate(date: string): boolean {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date &&
    date <= new Date().toISOString().slice(0, 10);
}

/** Server-side projection. No lookup, network, approval creation or arbitrary URLs. */
export function projectMedia(row?: MediaRecord): GuidanceMedia {
  const unavailable = { state: "unavailable" } as const;
  try {
    if (!row || row.audience !== "generic" || row.locale !== SOURCE_LOCALE ||
      row.contentType !== "audio/wav" || !(row.audio instanceof Uint8Array) ||
      row.audio.byteLength <= 44 || row.audio.byteLength > 256 * 1024 ||
      typeof row.transcript !== "string" || row.transcript.length > 16 * 1024 ||
      !row.transcript.trim() || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(row.transcript.replace(/[\r\n\t]/g, "")) ||
      !validDate(row.reviewedOn) || !validDate(row.source.date) || row.reviewedOn < row.source.date) return unavailable;

    const { evidence: asset, source } = row;
    const current = source.evidence;
    const [dependency] = asset.dependencies;
    const pin = dependency?.pin;
    if (asset.id === current.id || asset.dependencies.length !== 1 || dependency.sourceId !== current.id ||
      !pin || !pin.fileHash || pin.version == null || current.version == null || asset.version == null ||
      typeof source.raw !== "string" || !source.raw.trim() || Buffer.from(source.raw).toString("utf8") !== source.raw ||
      contentHash(source.raw) !== current.fileHash) return unavailable;

    const audio = Buffer.from(row.audio);
    const transcript = Buffer.from(row.transcript, "utf8");
    if (transcript.length > 16 * 1024 || transcript.toString("utf8") !== row.transcript ||
      audio.toString("latin1", 0, 4) !== "RIFF" || audio.toString("latin1", 8, 12) !== "WAVE" ||
      audio.readUInt32LE(4) !== audio.length - 8) return unavailable;

    // Exact reviewed artifact: UTF-8 JSON tuple, no trailing newline.
    // The audio digest commits to the exact recording; the transcript is its paired UTF-8 text.
    const artifact = JSON.stringify([
      asset.id, asset.version, row.audience, row.locale, row.contentType,
      dependency.sourceId, pin.fileHash, pin.version, source.date, row.reviewedOn,
      createHash("sha256").update(audio).digest("hex"), row.transcript,
    ]);
    if (contentHash(artifact) !== asset.fileHash ||
      assetCurrentness(asset, [current]).state !== "current") return unavailable;

    return {
      state: "available", locale: SOURCE_LOCALE, transcript: row.transcript,
      audioUrl: `data:audio/wav;base64,${audio.toString("base64")}`,
      transcriptUrl: `data:text/plain;charset=utf-8;base64,${transcript.toString("base64")}`,
      filename: `guidance-v${current.version}-${source.date}-${asset.fileHash.slice(0, 12)}`,
      sourceVersion: current.version, sourceDate: source.date, reviewedOn: row.reviewedOn,
    };
  } catch {
    // Invalid or incomplete evidence never yields media or download bytes.
    return unavailable;
  }
}

export function libraryMedia(): GuidanceMedia[] {
  // KW-046 has not supplied any approved recordings or matching transcripts.
  const catalogue: readonly MediaRecord[] = [];
  return catalogue.map(projectMedia);
}
