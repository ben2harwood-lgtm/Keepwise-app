import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FirstPhoneStart } from "../../components/household/FirstPhoneStart";
import { buildFirstPhonePlan } from "../../lib/first-phone/plan";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup } from "../../lib/member/state";

// Render the bridge with its saved choices already read (the effect runs at once here).
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  let value: unknown;
  return { ...real, useState: (initial: unknown) => [value ?? initial, (next: unknown) => { value = next; }], useEffect: (effect: () => void) => { effect(); } };
});
const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: [] }, "2026-12-01");
vi.mock("../../lib/member/browser", () => ({ MEMBER_CHANGE_EVENT: "x", readBackup: () => ({ ...emptyBackup(), choices: plan.choices }) }));
vi.stubGlobal("window", { addEventListener() {}, removeEventListener() {} });

describe("the bridge from a first-phone plan into the household (testers, 23 Dec)", () => {
  it("shows only the member's own choices, never the fictional example household", () => {
    const tree = () => FirstPhoneStart({ schema: getMemberSchema(), today: "2026-12-11", onDone: () => {} });
    tree();
    const html = renderToStaticMarkup(tree()!).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(html).toContain("Child aged 11 to 12 · iPhone · Your phone: Android phone");
    expect(html).toContain("Add these choices to my plan");
    expect(html).not.toMatch(/Fictional member example|Partner checked|1 December|charges in the kitchen/);
  });
});
