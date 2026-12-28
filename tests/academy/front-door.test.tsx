import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AcademyPage from "../../app/library/academy/page";
import TrackPage from "../../app/library/academy/[track]/page";
import ActivityPage from "../../app/library/academy/[track]/[activity]/page";
import CoursePage from "../../app/course/page";
import AiTopicPage from "../../app/topics/ai/page";
import { TRACKS } from "../../lib/academy/tracks";
import { ACADEMY_SLICE } from "../../lib/academy/progress";
import { requireLibraryAccess } from "../../lib/guard";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { isLaunchPath } from "../../lib/launch";
import { COURSE_OPEN } from "../helpers/switch-state";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
// Every lesson is open here; tests/academy/open.test.tsx covers opening a few at a time.
vi.mock("../../lib/academy/open-tracks", async () => {
  const { TRACKS } = await import("../../lib/academy/tracks");
  return { openTracks: () => TRACKS };
});
const done: Record<string, string> = {};
vi.mock("../../lib/member/browser", () => ({
  useMember: () => ({
    ready: true,
    state: { version: 2, slices: { [ACADEMY_SLICE]: { version: 1, done } } },
    update: () => { throw new Error("Suggestions must not write progress"); },
  }),
}));

beforeEach(() => {
  for (const flag of ["KEEPWISE_RELEASE", "KEEPWISE_STUDY", "KEEPWISE_PREVIEW", "LAUNCH_ALL"]) vi.stubEnv(flag, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  for (const key of Object.keys(done)) delete done[key];
});

const trackPage = (track: string) => TrackPage({ params: Promise.resolve({ track }) });
const activityPage = (track: string, activity: string) => ActivityPage({ params: Promise.resolve({ track, activity }) });

it.each(["r0", "r1", ""])("keeps closed course links out of the front doors (%s)", async release => {
  vi.stubEnv("KEEPWISE_RELEASE", release);
  if (release === "r0") vi.stubEnv("KEEPWISE_STUDY", "1");
  // r0 never serves the course. In r1 and the ordinary build it opens with its LAUNCH_PENDING line (COURSE_OPEN).
  if (release === "r0" || !COURSE_OPEN) {
    expect(() => CoursePage()).toThrow(/404/);
    expect(renderToStaticMarkup(AiTopicPage())).not.toContain('href="/course');
    for (const page of [await AcademyPage(), await trackPage("8-10")]) {
      expect(renderToStaticMarkup(page)).not.toMatch(/href="\/course|AI, Fakes/);
    }
    return;
  }
  // Open: the course page links every session and the record, each on the launch list; the AI topic and both Academy
  // front doors link the course once, at its front page only.
  const course = renderToStaticMarkup(CoursePage());
  const sessionLinks = [...new Set([...course.matchAll(/href="(\/course[^"]*)"/g)].map(([, href]) => href))];
  expect(sessionLinks.sort()).toEqual([...COURSE_SESSIONS.flatMap(({ href }) => href ? [href] : []), "/course/record"].sort());
  for (const href of sessionLinks) expect(isLaunchPath(href), href).toBe(true);
  expect(renderToStaticMarkup(AiTopicPage()).match(/href="\/course[^"]*"/g)).toEqual(['href="/course"']);
  for (const page of [await AcademyPage(), await trackPage("8-10")]) {
    const html = renderToStaticMarkup(page);
    expect(html.match(/href="\/course[^"]*"/g)).toEqual(['href="/course"']);
    expect(html.match(/AI, Fakes/g)).toHaveLength(1);
  }
});

it("offers the course in the study without advertising it through Academy", async () => {
  vi.stubEnv("KEEPWISE_STUDY", "1");
  const html = renderToStaticMarkup(CoursePage());
  expect(html).toContain("Family study");
  expect(html).toContain('href="/course/the-voice-and-the-ask"');
  expect(html).not.toMatch(/February|Free sample|Ready to play|\/library\/academy/);
  for (const page of [await AcademyPage(), await trackPage("8-10")]) {
    expect(renderToStaticMarkup(page)).not.toContain('href="/course');
  }
});

/** The help box comes first on every page on purpose; what follows it is the page's own first step. */
const afterHelp = (html: string) => {
  const [before, box] = html.split('<section id="help-now"');
  expect(before).not.toContain("href=");
  expect(box).toContain("call 999 now");
  return html.slice(html.indexOf("</section>", before.length));
};

it("puts a ten-year-old’s age link first, then one mission ahead of the activity list and course", async () => {
  vi.stubEnv("LAUNCH_ALL", "1");
  const hub = afterHelp(renderToStaticMarkup(await AcademyPage()).split("</h1>")[1]);
  expect(hub.match(/href="([^"]+)"/)?.[1]).toBe("/library/academy/8-10");
  expect(hub.indexOf("Check which purchases need a grown-up’s OK")).toBeGreaterThan(0);
  expect(hub).toContain('href="/course"');
  const track = renderToStaticMarkup(await trackPage("8-10"));
  const first = afterHelp(track.split("</h1>")[1]).split("<ol")[0];
  expect(first.match(/href="[^"]+"/g)).toEqual(['href="/library/academy/8-10/ask-before-you-tap#mission"']);
  expect(first).toContain("Check which purchases need a grown-up’s OK");
  expect(track).toContain('href="/course"');
  const activity = renderToStaticMarkup(await activityPage("8-10", "ask-before-you-tap"));
  const intro = activity.split('id="activity-data"')[0];
  expect(intro).toContain('href="#mission"');
  expect(intro).toContain("Check which purchases need a grown-up’s OK");
  expect(activity).toContain('id="mission"');
  expect(activity).toContain('href="#practice"');
  expect(activity).toContain('id="practice"');
  expect(intro).toContain("Changing tracks starts a new round");
  expect(activity).toContain('href="/library/academy"');
});

it.each(TRACKS)("suggests just the next unfinished mission in $name, then a replay", async track => {
  for (const activity of track.activities) {
    const top = renderToStaticMarkup(await trackPage(track.id)).split("</h1>")[1].split("<ol")[0];
    const key = track.id + "/" + activity.id;
    expect(top.match(/href="[^"]+#mission"/g)).toEqual(['href="/library/academy/' + key + '#mission"']);
    expect(top).toContain(activity.mission.title);
    done[key] = "2026-12-14";
  }
  const complete = renderToStaticMarkup(await trackPage(track.id));
  expect(complete).toContain("Try again");
  expect(complete).toContain('href="/library/academy/' + track.id + "/" + track.activities[0].id + '#mission"');
});

it("still requires library access before showing any Academy entry", async () => {
  for (const page of [AcademyPage, () => trackPage("8-10"), () => activityPage("8-10", "ask-before-you-tap")]) {
    vi.mocked(requireLibraryAccess).mockRejectedValueOnce(new Error("Denied"));
    await expect(page()).rejects.toThrow("Denied");
  }
});
