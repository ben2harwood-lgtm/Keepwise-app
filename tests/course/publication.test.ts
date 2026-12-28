import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { claims } from "../../content/claims/register.json";
import First from "../../app/course/the-voice-and-the-ask/page";
import FirstPaper from "../../app/course/the-voice-and-the-ask/paper/page";
import Session from "../../app/course/[session]/page";
import Paper from "../../app/course/[session]/paper/page";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CoursePage from "../../app/course/page";
import { COURSE_SESSIONS, COURSE_TITLE } from "../../lib/course/sessions";
import { COURSE_OPEN, waitingOrApproved } from "../helpers/switch-state";
import { claimEntries, courseClaims, heldTexts, holder, liveCourseCopy, shownLines } from "./live-copy";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

type Claim = { id: string; status: string; owner?: string; sources: string[]; wording: string; lines?: string[]; fixedParts?: string[]; scenes?: string[] };
const register = claims as unknown as (Claim & Record<string, unknown>)[];

// The course and session titles are the open /course page's own wording. They are held there, not by a pending claim:
// the rendered-claims gate fails any pending claim shown on that page, and the age-group review test checks the page.
const INDEX = "/course page";
const TITLES = [COURSE_TITLE, ...COURSE_SESSIONS.map(session => session.title)];

// The live render with every learning feature off and on, and the claims that hold each line it shows.
let copy: Awaited<ReturnType<typeof liveCourseCopy>>["copy"];
let holders: Map<string, string[] | null>;
let find: ReturnType<typeof holder>;
beforeAll(async () => {
  ({ copy } = await liveCourseCopy());
  find = holder(heldTexts([
    ...claimEntries(courseClaims(register)),
    ...TITLES.map(title => [title, INDEX] as [string, string]),
  ]));
  holders = new Map(copy.flatMap(shownLines).map(line => [line, find(line)]));
}, 120000);

it.each(["0","1"])("holds the entire route graph even on preview and study builds with full=%s", async full => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL",full);
  vi.stubEnv("KEEPWISE_PREVIEW","1");
  vi.stubEnv("KEEPWISE_STUDY","1");
  if (!COURSE_OPEN) for (const page of [First,FirstPaper,Session,Paper]) expect(page).toThrow(/404/);
  else {
    // Open (/course on the launch list): each session page and its paper render whole, and an unknown session is still a 404.
    const params = (session: string) => ({ params: Promise.resolve({ session }) });
    for (const html of [renderToStaticMarkup(React.createElement(First as never)), renderToStaticMarkup(React.createElement(FirstPaper as never))])
      expect(html).toContain(COURSE_SESSIONS[0].title.replace(/'/g, "&#x27;"));
    for (const { id, title, number } of COURSE_SESSIONS.slice(1)) {
      for (const Page of [Session, Paper]) {
        const html = renderToStaticMarkup(await (Page as unknown as (p: unknown) => Promise<React.ReactElement>)(params(id)));
        expect(html, `${number} ${id}`).toContain(title.replace(/'/g, "&#x27;"));
      }
    }
    await expect((Session as unknown as (p: unknown) => Promise<unknown>)(params("no-such-session"))).rejects.toThrow(/404/);
  }
});

it("renders all ten sessions in every build, with the wording each part must keep", () => {
  expect(copy).toHaveLength(10);
  for (const [i,session] of copy.entries()) {
    expect(session.byRoute).toHaveLength(3);
    const words = session.byRoute[0].json;
    expect(words).toContain("Adult, read this example");
    expect(words).toContain("Welcome back");
    expect(words).toContain("Finish the check");
    expect(session.paper).toContain("Answers for the adult: Together");
    expect(session.player).not.toContain("Try another message");
    if ([3,6,9].includes(i+1)) expect(session.paper).toContain("Try five mixed cases");
    // Wording shown only in the core build is part of what the course can show, so it is checked with the rest.
    expect(shownLines(session).length).toBeGreaterThan(shownLines({ ...session, coreOnly: [], corePlayer: [], corePaper: [], coreOther: [] }).length);
  }
});

it("holds every string the course can show in a register claim, in the core and the full build", () => {
  expect([...holders].filter(([, by]) => !by?.length).map(([line]) => line)).toEqual([]);
  // The check can fail. Changed or made-up advice is not held, though every word of it is somewhere in the course.
  for (const line of ["Pay while you check.", "Send the code now.", "Tell them your password.", "Share the code with the caller.",
    "You can send the code."]) expect(find(line), line).toBeNull();
  // Held texts and their parts join only where words start and end: "You" and "a young person" do not hold "Young person".
  const words = holder(heldTexts([["You", "CLM-1"], ["Ask a young person.", "CLM-2"], ["Don’t pay while you check.", "CLM-3"]]));
  expect(words("You")).toEqual(["CLM-1"]);
  expect(words("Young person")).toBeNull();
  expect(words("Pay while you check.")).toBeNull();
  expect(words("You · Ask a young person. Don't pay while you check.")).toEqual(["CLM-1", "CLM-2", "CLM-3"]);
});

it("holds by the /course page only the titles that page shows", () => {
  vi.stubEnv("KEEPWISE_PREVIEW", "1");
  const page = renderToStaticMarkup(React.createElement(CoursePage)).replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
  for (const title of TITLES) expect(page, title).toContain(title);
  expect(TITLES).toHaveLength(11);
  // Everything else is held by a claim: a line that needs the page's titles also needs a claim for the rest.
  const byPageOnly = [...holders].filter(([, by]) => by?.length && by.every(key => key === INDEX)).map(([line]) => line);
  expect(byPageOnly.every(line => TITLES.some(title => line.replace(/’/g, "'") === title))).toBe(true);
});

it("keeps CLM-232 an ordinary claim for its own line, with no course wording kept outside the register", () => {
  const record = register.find(c => c.id === "CLM-232")!;
  expect(record.wording).toBe("What happens next in this story?");
  // Waiting for Ben while the course is closed; approved by a named person on a date once it opens.
  expect(record.status).toBe(COURSE_OPEN ? "approved" : "pending-ben");
  expect(waitingOrApproved(record as never)).toBe(true);
  for (const key of ["courseCopyFile", "courseCopy", "scenes", "copy"]) expect(record, key).not.toHaveProperty(key);
  for (const c of register) expect(c, c.id).not.toHaveProperty("courseCopyFile");
  expect(existsSync("content/claims/course-copy.json")).toBe(false);
  expect(readFileSync("components/course/types.ts", "utf8")).toContain(`"${record.wording}"`);
  for (const session of copy) expect(shownLines(session).some(line => line.includes(record.wording)), session.surfaces[0]).toBe(true);
});

it("keeps each session closed until every claim for its strings is approved", () => {
  for (const session of copy) {
    const ids = new Set(shownLines(session).flatMap(line => holders.get(line) ?? []).filter(key => key !== INDEX));
    expect(ids.size, session.surfaces[0]).toBeGreaterThan(0);
    const waiting = [...ids].filter(id => register.find(c => c.id === id)!.status !== "approved");
    if (!waiting.length) continue;
    const pages = session.surfaces[0] === "/course/the-voice-and-the-ask" ? [First, FirstPaper] : [Session, Paper];
    for (const page of pages) expect(page, `${session.surfaces[0]} waits for ${waiting.length} claims`).toThrow(/404/);
  }
});

it("keeps the course's own claims held", () => {
  // The 20 exemplar claims. This PR's per-age course claims (CLM-349-NNN) can also cite the file for one of their lines.
  expect(claims.filter(c => c.sources.includes("components/course/exemplar-steps.ts") && !c.id.startsWith("CLM-349-"))).toHaveLength(20);
  // Withdrawn claims never show (claims replaced after the 26 Dec outside check); everything else stays held.
  // Once the course is open they are approved (named, dated) or withdrawn instead.
  for (const c of claims.filter(c => c.owner === "KW-EDU-Course")) {
    expect(c.status, c.id).toMatch(COURSE_OPEN ? /^(approved|withdrawn)$/ : /^(pending-ben|withdrawn)$/);
    if (c.status !== "withdrawn") expect(waitingOrApproved(c as never), c.id).toBe(true);
  }
  expect(readFileSync("scripts/study/study.env","utf8")).toMatch(/^NEXT_PUBLIC_COURSE_FULL=1$/m);
});
