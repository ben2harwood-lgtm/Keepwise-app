import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { checkRestoreSample, createRestoreSample, readRestoreReference } from "../../../features/backup-restore-drill/logic";
import BackupRestoreDrill from "../../../features/backup-restore-drill/ui";

// Private synthetic fixtures only. No real backup or provider route is exercised.
const checkedAt = new Date("2026-12-03T21:00:00.000Z");

describe("FIN-T4 sample-only boundary", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("explains the sample-only action and data boundary before file selection", () => {
    const text = renderToStaticMarkup(createElement(BackupRestoreDrill));
    expect(text).toContain("never personal files");
    expect(text).toContain("without uploading them or connecting to a backup provider");
    expect(text).toContain("Do not delete the original or restore a whole device");
    expect(text).toContain("does not prove that it came from a backup or that other files can be recovered");
    expect(text).toContain("Downloaded samples, references and receipts stay where you saved them");
  });

  it("cannot turn an unavailable digest into a matching receipt", async () => {
    const sample = await createRestoreSample();
    vi.stubGlobal("crypto", {});
    const receipt = await checkRestoreSample(
      sample.reference, new File([sample.text], "synthetic-restored-2026-12-03.txt"), "cloud-backup", checkedAt,
    );
    expect(receipt.outcome).toBe("unreadable");
    expect(receipt.check).toBe("sample-file-comparison");
    expect(receipt.adultReportedLocation).toBe("cloud-backup");
    expect(receipt.checkedAt).toBe(checkedAt.toISOString());
  });

  it("bounds actual bytes even when a selected file understates its size", async () => {
    const sample = await createRestoreSample();
    const arrayBuffer = vi.fn().mockResolvedValue(new ArrayBuffer(257));
    await expect(checkRestoreSample(sample.reference, { size: 1, arrayBuffer }, "not-provided", checkedAt))
      .resolves.toMatchObject({ outcome: "oversize" });
    const text = vi.fn().mockResolvedValue(" ".repeat(513));
    expect(await readRestoreReference({ size: 1, text })).toBeNull();
  });

  it("rejects a denied reference without inventing comparison evidence", async () => {
    const text = vi.fn().mockRejectedValue(new Error("Synthetic access denial"));
    expect(await readRestoreReference({ size: 100, text })).toBeNull();
  });
});
