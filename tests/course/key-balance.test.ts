import { afterEach, expect, it, vi } from "vitest";
import type { Route } from "../../components/course/types";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

// Astra advice review round 5, finding 16: one model answer per choice, contacts or phrase step, grouped by session,
// route and option count. Positions differ by at most one, and the model answer is the single longest option no more
// than ceil(items ÷ options) times. Retries, sorts, orders, the sample and optional cards are outside this count.
// Round 6 addendum 16: count the routes as both pages assemble them, with the worked examples added.
it.each(["0", "1"])("balances model answer positions and lengths with full=%s", async (full) => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL", full);
  const { SESSION_ROUTES } = await import("../../components/course/sessions");
  const { ROUTES } = await import("../../components/course/session-01");
  const { courseRoutes } = await import("../../components/course/worked-examples");
  const { COURSE_SESSIONS } = await import("../../lib/course/sessions");
  const number = (slug: string) => COURSE_SESSIONS.find((s) => s.id === slug)!.number;
  const all: [string, readonly Route[]][] = [["the-voice-and-the-ask", courseRoutes(1, ROUTES)],
    ...Object.entries(SESSION_ROUTES).map(([k, v]): [string, readonly Route[]] => [k, courseRoutes(number(k), v.routes)])];
  const groups = new Map<string, { pos: number[]; longest: number; n: number }>();
  for (const [slug, routes] of all) for (const route of routes) for (const step of route.steps) {
    const options = step.kind === "contacts" ? step.contacts : step.kind === "choice" || step.kind === "phrase" ? step.options : undefined;
    if (!options) continue;
    const key = options.findIndex((o) => o.outcome === "next");
    if (key < 0) continue;
    const id = `${slug}|${route.id}|${options.length}`;
    const g = groups.get(id) ?? { pos: Array(options.length).fill(0), longest: 0, n: 0 };
    g.pos[key]++; g.n++;
    const lengths = options.map((o) => o.label.length);
    const max = Math.max(...lengths);
    if (lengths[key] === max && lengths.filter((l) => l === max).length === 1) g.longest++;
    groups.set(id, g);
  }
  expect(groups.size).toBe(37);
  const fails: string[] = [];
  for (const [id, g] of groups) {
    if (g.n < 2) continue;
    if (Math.max(...g.pos) - Math.min(...g.pos) > 1 || g.longest > Math.ceil(g.n / g.pos.length)) fails.push(`${id} ${g.pos.join("/")} longest ${g.longest}`);
  }
  expect(fails).toEqual([]);
  for (const [id, g] of groups) {
    if (g.n < 2) continue;
    expect(Math.max(...g.pos) - Math.min(...g.pos), id).toBeLessThanOrEqual(1);
    expect(g.longest, id).toBeLessThanOrEqual(Math.ceil(g.n / g.pos.length));
  }
});
