import { describe, expect, it } from "vitest";
import { LIMITS, startMs, uploadMib, verdict } from "../../scripts/cloudflare/worker-limits.mjs";

const node = (id: number, functionName: string) => ({ id, callFrame: { functionName } });

describe("Cloudflare's limits for the Worker", () => {
  it("reads the uncompressed size, not the compressed one", () => {
    expect(uploadMib("Total Upload: 16933.26 KiB / gzip: 3052.16 KiB")).toBeCloseTo(16.54, 2);
    expect(uploadMib("Total Upload: 65.5 MiB / gzip: 9 MiB")).toBe(65.5);
    expect(() => uploadMib("Upload failed")).toThrow("upload size");
  });
  it("counts the time spent working, and refuses an empty profile", () => {
    expect(startMs({ nodes: [node(1, "(idle)"), node(2, "(program)"), node(3, "")], samples: [1, 2, 3, 1], timeDeltas: [900_000, 80_000, 20_000, 5_000] })).toBe(100);
    for (const empty of [undefined, {}, { nodes: [], samples: [], timeDeltas: [] }, { nodes: [], samples: [1], timeDeltas: [] }]) expect(() => startMs(empty as never)).toThrow("no samples");
  });
  it("fails over the real limit and warns from half of it", () => {
    expect(LIMITS).toEqual({ mib: 64, startMs: 1000 });
    expect([31.9, 32, 64, 64.1, NaN].map((mib) => verdict(mib, LIMITS.mib))).toEqual(["ok", "warn", "warn", "over", "over"]);
  });
});
