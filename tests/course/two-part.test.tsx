import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import PaperPage from "../../app/course/[session]/paper/draft";
import SessionPage from "../../app/course/[session]/draft";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { PAUSE_TITLE, RECAP_TITLE, twoPartRoutes } from "../../components/course/two-part";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { COURSE_SESSIONS } from "../../lib/course/sessions";

afterEach(() => vi.unstubAllEnvs());

describe("two-sitting split for the Together route", () => {
  const { id } = COURSE_SESSIONS[3];
  const { routes, routine } = SESSION_ROUTES[id];

  it("changes nothing by default", async () => {
    vi.stubEnv("COURSE_TWO_PART", undefined);
    expect(twoPartRoutes(routes, routine)).toBe(routes);
    const html = renderToStaticMarkup(await SessionPage({ params: Promise.resolve({ session: id }) }));
    const paper = renderToStaticMarkup(await PaperPage({ params: Promise.resolve({ session: id }) }));
    expect(html + paper).not.toMatch(/Good place to stop|Break here|Welcome back/);
  });

  it("adds a pause and a one-question recap to Together only, keeping each decision with its contact check", () => {
    vi.stubEnv("COURSE_TWO_PART", "1");
    const split = twoPartRoutes(routes, routine);
    split.forEach((route, i) => {
      if (route.id !== "together") return expect(route).toBe(routes[i]);
      const at = route.steps.findIndex((s) => s.title === PAUSE_TITLE);
      expect(at).toBeGreaterThan(1);
      expect(route.steps[at + 1].title).toBe(RECAP_TITLE);
      expect(route.steps[at + 1].kind).toBe("say");
      expect(route.steps.filter((s) => s.title === PAUSE_TITLE)).toHaveLength(1);
      expect(route.steps[at + 2].kind).not.toBe("contacts");
      expect(route.steps).toHaveLength(routes[i].steps.length + 2);
      expect(JSON.stringify(route)).not.toMatch(/localStorage|sessionStorage|cookie/i);
    });
  });

  it("shows 'Break here' on paper and the pause on screen", async () => {
    vi.stubEnv("COURSE_TWO_PART", "1");
    const params = Promise.resolve({ session: id });
    const paper = renderToStaticMarkup(await PaperPage({ params }));
    expect(paper).toContain("Break here");
    const html = renderToStaticMarkup(await SessionPage({ params }));
    expect(html).toContain(PAUSE_TITLE);
    expect(html).toContain("Start part two</button>");
    const pause = twoPartRoutes(routes, routine)[0].steps.find((s) => s.title === PAUSE_TITLE)!;
    expect(stepSpeech(pause, false)).toContain("We don’t save your practice answers");
  });
});
