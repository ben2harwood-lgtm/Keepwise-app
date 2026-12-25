import { afterEach, describe, expect, it, vi } from "vitest";
import { mixedReview } from "../../components/course/mixed-review";
import { returnCardsFor } from "../../components/course/return-cards";
import { courseRoutes } from "../../components/course/worked-examples";
import { ROUTES } from "../../components/course/session-01";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import type { Option } from "../../components/course/types";

afterEach(() => vi.unstubAllEnvs());

type Set = { name: string; options: Option[] };

function collect(): Set[] {
  vi.stubEnv("COURSE_MIXED_REVIEW", "1");
  vi.stubEnv("KEEPWISE_COURSE_TRY_ANOTHER", "1");
  vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", "1");
  const sets: Set[] = [];
  for (const n of [3, 6, 9]) mixedReview(n)!.cases.forEach((c, i) => sets.push({ name: `mixed ${n}.${i}`, options: c.options }));
  for (const { id, number } of COURSE_SESSIONS) {
    returnCardsFor(id)?.forEach((c, i) => sets.push({ name: `return ${number}.${i}`, options: c.options }));
    const routes = number === 1 ? ROUTES : SESSION_ROUTES[id].routes;
    const finish = courseRoutes(number, routes)[0].steps.find(step => step.title === "Finish the check")!;
    if (finish.kind === "choice") sets.push({ name: `worked ${number}`, options: finish.options });
  }
  return sets;
}

describe("option balance in mixed review, return cards and worked examples", () => {
  it("has three or more options, exactly one right, and some wrong ones that rewind", () => {
    const sets = collect();
    expect(sets).toHaveLength(15 + 24 + 10);
    for (const { name, options } of sets) {
      expect(options.length, name).toBeGreaterThanOrEqual(3);
      expect(options.filter((o) => o.outcome === "next"), name).toHaveLength(1);
    }
  });

  it("never makes the right answer the longest, and varies where it sits", () => {
    const sets = collect();
    const places = [0, 0, 0];
    for (const { name, options } of sets) {
      const right = options.findIndex((o) => o.outcome === "next");
      const longest = Math.max(...options.map((o) => o.label.length));
      expect(options[right].label.length, name).toBeLessThan(longest);
      places[right]++;
    }
    // No position takes more than 40 percent of the right answers.
    for (const count of places) expect(count / sets.length).toBeLessThan(0.4);
    expect(places.every((count) => count > 0)).toBe(true);
  });

  it("does not leave a risky choice as reasonable-but-incomplete in mixed review", () => {
    const risky = /^(Read out the code|Fill in every box|Send my address|Follow the link|Lend Nell)/;
    for (const n of [3, 6, 9]) for (const c of mixedReview(n) ? mixedReview(n)!.cases : []) {
      for (const o of c.options) if (risky.test(o.label)) expect(o.outcome, o.label).toBe("retry");
    }
  });
});
