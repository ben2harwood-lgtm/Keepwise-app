import { describe, expect, it } from "vitest";
import { explainClues, type Clue } from "../../../features/combined-clues/rehearsal";

describe("fictional combined clues", () => {
  const explain = (...clues: Clue[]) => explainClues(new Set(clues)).map(({ id }) => id);

  it("requires the author-specified distinct pair and allows a clue to be removed", () => {
    expect(explain("poster")).toEqual([]);
    expect(explain("poster", "return")).toEqual([]);
    expect(explain("poster", "caption")).toEqual(["routine"]);
    expect(explain("poster", "caption", "trip", "return")).toEqual(["routine", "absence"]);
    expect(explain("poster", "trip", "return")).toEqual(["absence"]);
  });

  it("does not treat repeated preferences or unrelated material as a routine", () => {
    expect(explain("favourite", "craft", "trip")).toEqual([]);
    expect(explain("return", "return")).toEqual([]);
  });
});
