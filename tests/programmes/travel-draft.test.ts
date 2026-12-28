import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { claims } from "../../content/claims/register.json";
import { travelDraft } from "../../content/programmes/travel.draft";
import { PHASES, PROGRAMMES } from "../../lib/programmes/catalogue";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

const { programme } = travelDraft;
const steps = programme.steps();

it("keeps the travel draft out of the member catalogue and existing completion marks", () => {
  expect(travelDraft).toMatchObject({
    status: "DRAFT", wording: "pending-ben", educator: "pending", safeguarding: "pending",
  });
  // The lead line waits for Ben with no approval recorded, or is approved by name and date; either way the draft stays out.
  const lead = claims.filter((c) => c.wording === programme.lead && c.sources.includes("content/programmes/travel.draft.ts"));
  expect(lead).toHaveLength(1);
  expect(lead[0].sources).toEqual(["content/programmes/travel.draft.ts"]);
  expect(waitingUntouchedOrApproved(lead[0] as never)).toBe(true);
  expect(existsSync("app/library/programmes/travel")).toBe(false);
  for (const entry of Object.values(PROGRAMMES)) {
    expect(entry.title).not.toBe(programme.title);
    expect(entry.lead).not.toBe(programme.lead);
  }
  for (const id of programme.stepIds) expect(PROGRAMMES.travel.stepIds).not.toContain(id);
});

it("covers the trip in programme order with a local source or explicit gap for every step", () => {
  expect([...new Set(steps.map(s => s.phase))]).toEqual(Object.keys(PHASES));
  expect([...new Set(steps.map(s => s.id))]).toEqual(programme.stepIds);
  const copy = JSON.stringify(steps);
  for (const topic of ["new country", "roaming", "hotel Wi-Fi", "lost phone abroad"]) {
    expect(copy.toLowerCase()).toContain(topic.toLowerCase());
  }
  for (const step of steps) {
    expect(step.minutes).toBeGreaterThan(0);
    expect(step.steps.length).toBeGreaterThan(0);
    if (step.source === "source needed") continue;
    expect(step.source).toMatch(/^content\/sources\/[\w-]+\/[\w-]+\.json$/);
    const record = JSON.parse(readFileSync(step.source, "utf8"));
    expect(step.source.endsWith(`/${record.id}.json`)).toBe(true);
    expect(record.status).not.toBe("withdrawn");
  }
});

it("keeps both UK emergency references available to editors outside the timed steps", () => {
  expect(travelDraft.references).toEqual({
    lostPhone: "content/guides/hacked-account-or-lost-phone.mdx",
    firstHour: "app/first-hour/page.tsx",
  });
  for (const path of Object.values(travelDraft.references)) expect(existsSync(path)).toBe(true);
  for (const step of steps) expect(step).not.toHaveProperty("link");
});
