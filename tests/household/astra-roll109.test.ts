// Astra roll-109 Q02 J01-5 and the round-2 dashboard words (29 Dec): each test names its finding.
import { describe, expect, it } from "vitest";
import { PROGRAMMES } from "../../lib/programmes/catalogue";
import { REMINDER_WORDS } from "../../lib/household/reminder-words";

describe("Q02 J01-5 and CLM-424-651: the trip's location step", () => {
  it("puts the warning about alerting someone you fear before anything that starts or stops sharing", () => {
    const steps = (PROGRAMMES.travel.steps as unknown as () => { id: string; steps: string[] }[])();
    const location = steps.find((s) => s.id === "location")!.steps;
    const warning = location.findIndex((line) => line.startsWith("Could a call or change alert someone you fear? Stop here."));
    const share = location.findIndex((line) => line.startsWith("Share only if everyone freely agrees."));
    expect(warning).toBe(0);
    expect(share).toBeGreaterThan(warning);
    // The same order as the step for getting home.
    const after = steps.find((s) => s.id === "after")!.steps;
    expect(after[0]).toMatch(/^Could a call or change alert someone you fear\?/);
  });
});

describe("CLM-422-987: the reminders cookie", () => {
  it("never says how long the cookie and marker stay: storage is independent of the cookie's expiry", () => {
    expect(REMINDER_WORDS.offWays).toContain("If the cookie can’t be removed, it and the marker may remain in this browser.");
    expect(REMINDER_WORDS.offWays).not.toContain("until the cookie is removed or expires");
  });
});
