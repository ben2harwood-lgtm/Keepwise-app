import { createHash } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { createRestoreSample, readRestoreReference, checkRestoreSample } from "../../../features/backup-restore-drill/logic";
import { manifest } from "../../../features/backup-restore-drill/manifest";
import BackupRestoreDrill from "../../../features/backup-restore-drill/ui";

const time = new Date("2026-11-27T12:04:03Z");

describe("backup restore drill", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("generates distinct harmless samples and records the local SHA-256 hash", async () => {
    const first = await createRestoreSample();
    const second = await createRestoreSample();
    expect(first.text).toContain("This file contains only generated sample text.");
    expect(first.reference.sampleId).not.toBe(second.reference.sampleId);
    expect(first.reference.sha256).toBe(createHash("sha256").update(first.text).digest("hex"));
    expect(first.reference.sha256).not.toBe(second.reference.sha256);
    expect(first.sampleFilename).toMatch(/^household-restore-sample-[\da-f]{8}\.txt$/);
    expect(first.referenceFilename).toMatch(/^household-restore-reference-[\da-f]{8}\.json$/);
  });

  it("can resume an earlier drill from its downloaded reference and match a renamed exact copy", async () => {
    const fetch = vi.fn();
    const setItem = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("localStorage", { setItem });
    const sample = await createRestoreSample();
    const refFile = new File([JSON.stringify(sample.reference)], sample.referenceFilename);
    const reference = await readRestoreReference(refFile);
    if (!reference) throw new Error("Could not reopen generated reference");
    expect(reference).toEqual(sample.reference);
    const file = new File([sample.text], "renamed-elsewhere.txt");
    const receipt = await checkRestoreSample(reference, file, "external-drive", time);
    expect(receipt).toEqual({
      version: 1,
      check: "sample-file-comparison",
      checkedAt: "2026-11-27T12:04:03.000Z",
      sampleId: sample.reference.sampleId,
      referenceSha256: sample.reference.sha256,
      adultReportedLocation: "external-drive",
      outcome: "match",
    });
    expect(JSON.stringify(receipt)).not.toMatch(/renamed-elsewhere|generated sample text/);
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  });

  it("distinguishes no selected copy, changed bytes, an unrelated sample and a wrong sample version", async () => {
    const sample = await createRestoreSample();
    const another = await createRestoreSample();
    const cases = [
      [null, "missing"],
      [new File([sample.text.replace("generated", "changed")], sample.sampleFilename), "different"],
      [new File([sample.text.replace(/\n/g, "\r\n")], sample.sampleFilename), "different"],
      [new File([another.text], sample.sampleFilename), "different"],
      [new File([sample.text.replace("DRILL v1", "DRILL v2")], sample.sampleFilename), "wrong-version"],
      [new File([""], sample.sampleFilename), "different"],
      [new File([new Uint8Array([0xff, 0x00])], sample.sampleFilename), "different"],
    ] as const;
    for (const [file, outcome] of cases) {
      await expect(checkRestoreSample(sample.reference, file, "not-provided", time))
        .resolves.toMatchObject({ outcome });
    }
  });

  it("requires the stored digest to match as well as the exact sample bytes", async () => {
    const sample = await createRestoreSample();
    const differentDigest = "0".repeat(64);
    await expect(checkRestoreSample(
      { ...sample.reference, sha256: differentDigest },
      new File([sample.text], sample.sampleFilename),
      "not-provided",
      time,
    )).resolves.toMatchObject({ outcome: "different" });
  });

  it("caps reads before processing and emits a scoped unavailable outcome", async () => {
    const sample = await createRestoreSample();
    const oversized = { size: 257, arrayBuffer: vi.fn() };
    const denied = { size: 50, arrayBuffer: vi.fn().mockRejectedValue(new Error("Access unavailable")) };
    await expect(checkRestoreSample(sample.reference, oversized, "cloud-backup", time))
      .resolves.toMatchObject({ outcome: "oversize" });
    expect(oversized.arrayBuffer).not.toHaveBeenCalled();
    await expect(checkRestoreSample(sample.reference, denied, "cloud-backup", time))
      .resolves.toMatchObject({ outcome: "unreadable" });
  });

  it("rejects oversized, unknown-version, extra-field and invalid-digest references", async () => {
    const sample = await createRestoreSample();
    const text = vi.fn();
    expect(await readRestoreReference({ size: 513, text })).toBeNull();
    expect(text).not.toHaveBeenCalled();

    const variants = [
      { ...sample.reference, version: 2 },
      { ...sample.reference, rawFile: "not expected" },
      { ...sample.reference, sampleId: "bad identifier" },
      { ...sample.reference, sha256: "bad digest" },
    ];
    for (const variant of variants) {
      expect(await readRestoreReference(new File([JSON.stringify(variant)], "reference.json"))).toBeNull();
    }
  });

  it("renders the local preparation and compare entry points behind a draft manifest", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW108", slug: "backup-restore-drill", reviewStatus: "draft", release: "dark",
    });
    const markup = renderToStaticMarkup(createElement(BackupRestoreDrill));
    expect(markup).toContain("Prepare a sample");
    expect(markup).toContain("Reference file from an earlier drill");
    expect(markup).toContain("Restore only the sample to a separate location");
    expect(markup).toContain('role="status"');
    expect(markup).not.toMatch(/method="post"|enctype=/);
  });
});
