import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

// What is worrying your family? (/library/tools/family-worries): practice check faults, 25 Dec (A18 F8, F9, F12; A19 F2).
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

async function load(groups: string) {
  vi.resetModules();
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
  return (await import("../app/library/tools/family-worries/journeys")).journeys;
}
const choice = (journeys: Awaited<ReturnType<typeof load>>, id: number, label: string) =>
  journeys.find((j) => j.id === id)!.choices.find((c) => c.label === label)!;

const CLOSED_BULLYING = "Report it to the platform first, using its block and report controls. If that does not resolve it, Report Harmful Content is an optional UK route for ages 13 and over for non-criminal harmful content; it operates on a limited basis and does not take sexual-image reports involving under-18s. Find it through the general official-help link below. If under 13, use platform reporting and Childline (under-19s); outside the UK, use platform reporting and local official support. Harassment, threats or hate: UK police 101. Immediate danger in the UK: 999.";
// The joined build has the newer lost-phone steps (dfc654d0); closed, the page reads exactly as they do.
const CLOSED_LOST = "Was someone hurt or threatened, is it happening now, or is a child missing? Call 999.\nUse another phone or computer you trust. Open Find My for an iPhone or iPad, or Find Hub for Android, and mark the device as lost.\nIf it has a SIM, call your mobile network to block it, even if you couldn’t lock the device.\nIf it was stolen, report it to the police on 101. If you see it on the map, tell the police where it is. Don’t go there yourself.\nKeepWise can’t find or lock a device for you.";

describe("Someone threatens to share an intimate image (A18 F12)", () => {
  it("helping someone else leads to the emergency page's blackmail help, not CEOP alone, with words already on the page", async () => {
    const journeys = await load("");
    const other = choice(journeys, 19, "I want help for someone else");
    expect(other.href).toBe("/emergency#child-threatened");
    expect(other.next).toBe("Something has happened? Free official help, without an account");
    // The blackmail card carries the anchor, and still lists CEOP.
    const card = readFileSync("app/emergency/page.tsx", "utf8").split('id="child-threatened"')[1].split("</article>")[0];
    expect(card).toContain("https://www.ceop.police.uk/ceop-reporting/");
    expect(card).toContain("101");
  });
});

describe("Threats of violence (A18 F8)", () => {
  it("closed: reads as before", async () => {
    expect(choice(await load("dashboard"), 20, "I passed on a bullying post").action).toBe(CLOSED_BULLYING);
  });
  it("open: 999 for threats of violence comes before the 101 line", async () => {
    const action = choice(await load("worries-999"), 20, "I passed on a bullying post").action;
    expect(action).toContain("If someone is threatening violence, call 999 now. Harassment, threats or hate: UK police 101.");
  });
});

describe("Lost phone or tablet (A18 F9)", () => {
  it("closed: reads as before", async () => {
    expect(choice(await load(""), 17, "Lost phone or tablet").action).toBe(CLOSED_LOST);
  });
  it("open: ask the bank to freeze the cards on the phone", async () => {
    expect(choice(await load("worries-bank"), 17, "Lost phone or tablet").action).toBe(CLOSED_LOST
      + " If it was stolen, or someone could get into it, call your bank on the number on your card or statement and ask it to freeze the cards on the phone.");
  });
});

describe("Report Harmful Content for a child under 13 (A19 F2)", () => {
  it("closed: reads as before", async () => {
    expect(choice(await load("worries-999,worries-bank"), 20, "I passed on a bullying post").action)
      .toBe(CLOSED_BULLYING.replace("Harassment, threats", "If someone is threatening violence, call 999 now. Harassment, threats"));
  });
  it("open: says a parent can fill in the form for a child under 13", async () => {
    const action = choice(await load("worries-rhc"), 20, "I passed on a bullying post").action;
    expect(action).not.toContain("If under 13, use platform reporting");
    expect(action).toContain("If your child is under 13, you can fill in the form for them, or use platform reporting and Childline (under-19s); outside the UK");
  });
});
