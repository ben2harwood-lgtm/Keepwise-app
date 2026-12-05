/** Synthetic mechanism fixture. Never import this into a product route. */
import React from "react";
import { createRoot } from "react-dom/client";
import { GuidanceAudio } from "../../components/GuidanceAudio";
import type { GuidanceMedia, MediaRecord } from "../../lib/media-manifest";

export function syntheticMedia(sha: (input: string | Uint8Array) => string): MediaRecord {
  // Three seconds of low-volume 440 Hz tone, mono 8 kHz signed 16-bit PCM.
  const samples = 24_000;
  const audio = new Uint8Array(44 + 2 * samples);
  const view = new DataView(audio.buffer);
  for (const [offset, tag] of [[0, "RIFF"], [8, "WAVEfmt "], [36, "data"]] as const) {
    audio.set(Array.from(tag, c => c.charCodeAt(0)), offset);
  }
  view.setUint32(4, audio.length - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 16000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, samples * 2, true);
  for (let i = 0; i < samples; i++) {
    view.setInt16(44 + 2 * i, Math.round(1600 * Math.sin(2 * Math.PI * 440 * i / 8000)), true);
  }

  const raw = "Synthetic source: generate three seconds of test tone.";
  const sourceId = "fixtures/test-tone-source";
  const sourceHash = sha(raw);
  const transcript = "Synthetic test fixture <tone>.\n[Three seconds of steady tone. No speech.]";
  const id = "fixtures/test-tone";
  const sourceDate = "2026-01-02";
  const reviewedOn = "2026-01-03";
  // Simulated evidence for testing the projector, not an actual approval.
  const artifactHash = sha(JSON.stringify([
    id, 1, "generic", "en", "audio/wav", sourceId, sourceHash, 2,
    sourceDate, reviewedOn, sha(audio), transcript,
  ]));
  return {
    audience: "generic", locale: "en", contentType: "audio/wav", audio, transcript, reviewedOn,
    source: { raw, date: sourceDate, evidence: {
      id: sourceId, fileHash: sourceHash, version: 2, reviewedHash: sourceHash,
      review: "reviewed", publication: "published", eligible: true,
    } },
    evidence: {
      id, version: 1, fileHash: artifactHash, reviewedHash: artifactHash,
      review: "reviewed", publication: "published", eligible: true, downloaded: false,
      dependencies: [{ sourceId, pin: { fileHash: sourceHash, version: 2 } }],
    },
  };
}

export function mountGuidancePreview() {
  const media: GuidanceMedia = JSON.parse(document.getElementById("media")!.textContent!);
  createRoot(document.getElementById("preview")!).render(
    <main>
      <h1>Synthetic audio fixture — internal verification only</h1>
      <p>The recording is a test tone. The dates and review evidence are simulated.</p>
      <GuidanceAudio media={media} />
    </main>,
  );
}
