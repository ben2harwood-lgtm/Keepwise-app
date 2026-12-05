import { describe, expect, it } from "vitest";
import { keepCardInHome } from "../../../features/first-session/action-card";
import { buildProgramme } from "../../../features/household-home/programme";
import { emptyHome, readSlice, toggleConfirmation } from "../../../features/household-home/state";
import { publicFacts } from "../../../lib/first-phone/plan";
import { EMPTY_PROGRESS } from "../../../lib/first-phone/progress";

// Private synthetic choices dated 2026-12-05.
const phone = { facts: publicFacts, consultations: [], choices: null, progress: EMPTY_PROGRESS };

describe("KW135 first session ends in the household plan, not only on paper", () => {
  it("keeps the situation, who starts and the review date on the first action", () => {
    const home = keepCardInHome(null, "travel", "together", "2027-01-05")!;
    expect(readSlice(JSON.parse(JSON.stringify(home)))).toEqual(home);
    const programme = buildProgramme(home, phone, "2026-12-05");
    expect(programme.next?.task).toMatchObject({ id: "screen-routine", ownerRole: "together", reviewDate: "2027-01-05" });
  });

  it("keeps earlier confirmations and changes nothing for invalid choices", () => {
    const earlier = toggleConfirmation({ ...emptyHome(), event: "new-device" }, "app-decision", "2026-12-01");
    const kept = keepCardInHome(earlier, "travel", "adult", "2027-01-05")!;
    expect(kept.confirmations).toEqual(earlier.confirmations);
    expect(kept.event).toBe("travel");
    for (const [event, role, date] of [["school-name", "adult", "2027-01-05"], ["travel", "Alex", "2027-01-05"], ["travel", "adult", "2027-02-30"]]) {
      expect(keepCardInHome(earlier, event, role, date)).toBeNull();
    }
  });
});
