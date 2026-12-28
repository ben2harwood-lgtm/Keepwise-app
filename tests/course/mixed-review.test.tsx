import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import SessionPage from "../../app/course/[session]/draft";
import PaperPage from "../../app/course/[session]/paper/draft";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { mixedReview } from "../../components/course/mixed-review";
import { claims } from "../../content/claims/register.json";
import { isLaunchPath } from "../../lib/launch";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { COURSE_OPEN, courseLineState } from "../helpers/switch-state";

const title = "Try five mixed cases";
const pages = async (number: number) => {
  const params = Promise.resolve({ session: COURSE_SESSIONS[number - 1].id });
  return [renderToStaticMarkup(await SessionPage({ params })), renderToStaticMarkup(await PaperPage({ params }))];
};

afterEach(() => vi.unstubAllEnvs());

describe("mixed review", () => {
  it.each([3, 6, 9])("keeps session %i and its paper copy unchanged by default", async (number) => {
    vi.stubEnv("COURSE_MIXED_REVIEW", undefined);
    expect(mixedReview(number)).toBeUndefined();
    for (const page of await pages(number)) expect(page).not.toContain(title);
  });

  it("offers the extra paper round only after sessions 3, 6 and 9", async () => {
    vi.stubEnv("COURSE_MIXED_REVIEW", "1");
    // Waiting while the course is closed; approved, named and dated once it is open (courseLineState).
    expect(claims.find((claim) => claim.wording === title)?.status).toBe(COURSE_OPEN ? "approved" : "pending-ben");
    expect(courseLineState(claims.find((claim) => claim.wording === title))).toBe(true);
    for (let number = 2; number <= 10; number++) {
      const href = COURSE_SESSIONS[number - 1].href!;
      // The session pages open only with the course (COURSE_OPEN).
      expect(isLaunchPath(href)).toBe(COURSE_OPEN);
      expect(isLaunchPath(href + "/paper")).toBe(COURSE_OPEN);
      const [intro, paper] = await pages(number);
      expect(intro).not.toContain(title);
      expect(paper.includes(title), `session ${number}`).toBe([3, 6, 9].includes(number));
    }
  });
});

describe("practice cases", () => {
  // The ordinary update and the genuine request both need a way through.
  const rounds = [
    { number: 3, answers: ["Say thanks", "Write about the blue pot only", "Ask Mum to call", "Tell Gran when I can help", "Keep it private and tell a trusted adult"] },
    { number: 6, answers: ["Skip those boxes", "Keep Friday", "Keep my login private", "Ask a question", "Wait and call Noor"] },
    { number: 9, answers: ["Leave the link", "Reply about the milk", "Leave the post unshared", "Keep my address private", "Take note"] },
  ];

  it.each(rounds)("session $number has five decisions with separate spoken and paper feedback", async ({ number, answers }) => {
    vi.stubEnv("COURSE_MIXED_REVIEW", "1");
    const round = mixedReview(number)!;
    expect(round.title).toBe(title);
    expect(round.cases).toHaveLength(5);
    const [intro, paper] = await pages(number);
    const [questions, key] = paper.split('id="mixed-review"')[1].split("<details");
    expect(key).toContain("Answers for the adult");
    expect(JSON.stringify(round)).not.toMatch(/%|\b(score|streak|badge|timer|safe|protected|guarantee)\b/i);
    for (const [i, step] of round.cases.entries()) {
      const spoken = stepSpeech(step, false);
      expect(step.kind).toBe("choice");
      expect(spoken).toContain(step.message!.text);
      expect(intro).not.toContain(step.message!.text);
      expect(questions).toContain(step.message!.text);
      const right = step.options.filter((option) => option.outcome === "next");
      expect(right).toHaveLength(1);
      expect(right[0].label).toContain(answers[i]);
      expect(step.options.length).toBeGreaterThan(1);
      for (const { label, feedback } of step.options) {
        expect(spoken).toContain(label);
        expect(questions).toContain(label);
        expect(spoken).not.toContain(feedback);
        expect(questions).not.toContain(feedback);
        expect(stepSpeech(step, false, feedback)).toContain(feedback);
        expect(key).toContain(feedback);
      }
    }
  });
});
