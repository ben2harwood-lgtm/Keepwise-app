import { expect, it } from "vitest";
import { needsOfficialHelp } from "../../components/research/HubSearch";

// Astra Q12 J01-3: a worry typed into research search must put official help first, even with matches or none.
it("puts official help first for a worry or a disclosure, even when research matches", () => {
  for (const q of ["some guy keeps messaging my daughter", "she is being blackmailed", "my son wants to kill himself", "scared he will hurt me"]) {
    expect(needsOfficialHelp(q, 3), q).toBe(true);
  }
});

it("puts official help first when nothing matches", () => {
  expect(needsOfficialHelp("zzzz", 0)).toBe(true);
});

it("leaves an ordinary research search alone", () => {
  for (const q of ["sleep", "AI homework", "loot boxes", "screen time"]) expect(needsOfficialHelp(q, 2), q).toBe(false);
});
