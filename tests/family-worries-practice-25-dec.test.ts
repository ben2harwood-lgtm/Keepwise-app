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
const CLOSED_LOST = "Find the device maker’s official locate or lock guidance through the existing navigator. Identify the account owner before taking an action. This page cannot locate, lock or recover a device.";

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

