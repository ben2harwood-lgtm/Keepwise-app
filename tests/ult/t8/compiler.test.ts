import { describe, expect, it } from "vitest";
import { compilePhoto, selectionFits } from "../../../features/privacy-export/compiler";

const full = { x: 0, y: 0, width: 50, height: 30 };
const crop = { x: 5, y: 8, width: 20, height: 15 };
const cover = { x: 7, y: 10, width: 8, height: 8 };

describe("photo compilation boundaries", () => {
  it("only permits whole-pixel selections within the displayed crop", () => {
    expect(selectionFits(full, crop, [cover])).toBe(true);
    expect(selectionFits(full, crop, [{ ...cover, y: 7 }])).toBe(false);
    expect(selectionFits(full, crop, [{ ...cover, width: 2.5 }])).toBe(false);
    expect(selectionFits(full, { ...crop, x: 40 }, [])).toBe(false);
    expect(selectionFits(full, crop, Array(21).fill(cover))).toBe(false);
  });

  it("refuses invalid edits before creating or encoding a canvas", async () => {
    await expect(compilePhoto({ ...full, close() {} }, crop, [{ ...cover, y: 0 }])).rejects.toThrow("outside");
  });
});
