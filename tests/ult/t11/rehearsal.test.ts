import { describe, expect, it } from "vitest";
import { remainingSurfaces, surfaceIds } from "../../../features/shared-device-hand-back/rehearsal";

describe("fictional device hand-back", () => {
  it("starts with all visible and keeps unrelated surfaces when switching profiles", () => {
    expect(remainingSurfaces("personal", new Set())).toEqual(surfaceIds);
    expect(remainingSurfaces("personal", new Set(["account"]))).toEqual(["tabs", "notification", "download"]);
    expect(remainingSurfaces("shared", new Set(["account"]))).toEqual(["tabs", "notification", "download"]);
  });

  it("closes the fictional guest tab with its window but retains previews and downloads", () => {
    expect(remainingSurfaces("guest", new Set(["account"]))).toEqual(["notification", "download"]);
    expect(remainingSurfaces("guest", new Set(["account", "notification", "download"]))).toEqual([]);
  });
});
