import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { claims } from "../../content/claims/register.json";
import First from "../../app/course/the-voice-and-the-ask/page";
import FirstPaper from "../../app/course/the-voice-and-the-ask/paper/page";
import Session from "../../app/course/[session]/page";
import Paper from "../../app/course/[session]/paper/page";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

it.each(["0","1"])("holds the entire route graph even on preview and study builds with full=%s", full => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL",full);
  vi.stubEnv("KEEPWISE_PREVIEW","1");
  vi.stubEnv("KEEPWISE_STUDY","1");
  for (const page of [First,FirstPaper,Session,Paper]) expect(page).toThrow(/404/);
});

it("matches registered core and full drafts in both directions and keeps all pending", async () => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL","0");
  vi.resetModules();
  const base = await import("./draft-copy");
  const core = await base.courseCopy();
  const record = claims.find(c => c.id === "CLM-232")!;
  expect(record.status).toBe("pending-ben");
  expect(base.baseScenes()).toEqual(record.scenes);
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL","1");
  vi.resetModules();
  const {courseCopy,bundleCopy} = await import("./draft-copy");
  const full = await courseCopy();
  const actual = bundleCopy(core,full);
  expect(record.courseCopyFile).toBe("content/claims/course-copy.json");
  const stored = JSON.parse(readFileSync(record.courseCopyFile!, "utf8"));
  expect(stored.claim).toBe("CLM-232");
  expect(stored.courseCopy?.length).toBe(10);
  for (const [i,session] of actual.entries()) {
    expect(session).toEqual(stored.courseCopy[i]);
    expect(session.byRoute).toHaveLength(3);
    const words = session.byRoute[0].json;
    expect(words).toContain("Adult, read this example");
    expect(words).toContain("Welcome back");
    expect(words).toContain("Finish the check");
    expect(session.paper).toContain("Answers for the adult: Together");
    expect(session.player).not.toContain("Try another message");
    if ([3,6,9].includes(i+1)) expect(session.paper).toContain("Try five mixed cases");
  }
  // The 20 exemplar claims. This PR's per-age course claims (CLM-349-NNN) can also cite the file for one of their lines.
  expect(claims.filter(c => c.sources.includes("components/course/exemplar-steps.ts") && !c.id.startsWith("CLM-349-"))).toHaveLength(20);
  // Withdrawn claims never show (claims replaced after the 26 Dec outside check); everything else stays held.
  for (const c of claims.filter(c => c.owner === "KW-EDU-Course")) expect(c.status, c.id).toMatch(/^(pending-ben|withdrawn)$/);
  expect(readFileSync("scripts/study/study.env","utf8")).toMatch(/^NEXT_PUBLIC_COURSE_FULL=1$/m);
},30000);
