import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionPage from "../../app/course/[session]/draft";
import PaperPage from "../../app/course/[session]/paper/draft";
import FirstPage from "../../app/course/the-voice-and-the-ask/draft";
import FirstPaper from "../../app/course/the-voice-and-the-ask/paper/draft";
import { stepSpeech } from "../../components/course/SessionPlayer";
import type { Route } from "../../components/course/types";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { isLaunchPath } from "../../lib/launch";
import { claims } from "../../content/claims/register.json";
import { COURSE_OPEN, waitingOrApproved } from "../helpers/switch-state";

// These compare the worked example with the unsplit route; the two-sitting split has its own tests.
beforeEach(() => vi.stubEnv("COURSE_TWO_PART", "0"));
afterEach(() => vi.unstubAllEnvs());

for (const { id, number } of COURSE_SESSIONS) {
  describe(`session ${number} worked example`, () => {
    async function pages(flag?: string) {
      vi.stubEnv("KEEPWISE_COURSE_WORKED_EXAMPLES", flag);
      const params = Promise.resolve({ session: id });
      const html = renderToStaticMarkup(number === 1 ? FirstPage() : await SessionPage({ params }));
      const paper = renderToStaticMarkup(number === 1 ? FirstPaper() : await PaperPage({ params }));
      const routes: Route[] = JSON.parse(html.split('id="session-data" type="application/json">')[1].split("</script>")[0]);
      return { routes, paper, html };
    }

    it("keeps both surfaces closed and the draft out of the default page data", async () => {
      const { routes, html, paper } = await pages();
      expect(routes[0].steps.find(step => step.kind !== "say")!.kind).toBe("choice");
      expect(html + paper).not.toMatch(/Adult, read this example|Finish the check|Adult, ask once/);
      // The session and its paper are served exactly when the course is open; the example stays out either way.
      expect(isLaunchPath(`/course/${id}`)).toBe(COURSE_OPEN);
      expect(isLaunchPath(`/course/${id}/paper`)).toBe(COURSE_OPEN);
      expect((await pages("true")).routes).toEqual(routes);
    });

    it("lets the child decide first, then models, hands over a partial check and keeps the original case", async () => {
      const original = await pages();
      const { routes, paper } = await pages("1");
      // Decide first (PR 349 repair): the example comes straight after the child's first case, never before it.
      const steps = routes[0].steps;
      const at = steps.findIndex(step => step.title === "Adult, read this example");
      expect(at).toBeGreaterThan(steps.findIndex(step => step.kind === "choice"));
      const [model, finish] = steps.slice(at, at + 2);
      expect(model.kind).toBe("read");
      if (model.kind !== "read" || finish.kind !== "choice") throw new Error("Missing handover");
      expect(finish.title).toBe("Finish the check");
      expect([...steps.slice(0, at), ...steps.slice(at + 2)]).toEqual(original.routes[0].steps);
      expect(finish.options.filter(o => o.outcome === "next")).toHaveLength(1);
      expect(finish.options.some(o => o.outcome === "retry")).toBe(true);
      const [sheet, key] = paper.split('id="route-together"')[1].split("Answers for the adult: Together");
      expect(sheet).toMatch(/<details class="[^"]+"><summary/);
      expect(sheet).toContain(model.body[0]);
      expect(stepSpeech(model, false)).toContain(model.body[0]);
      expect(sheet).toContain(finish.lead);
      for (const { label, feedback } of finish.options) {
        expect(stepSpeech(finish, false)).toContain(label);
        expect(sheet).toContain(label);
        expect(sheet).not.toContain(feedback);
        expect(stepSpeech(finish, false)).not.toContain(feedback);
        expect(stepSpeech(finish, false, feedback)).toContain(feedback);
        expect(key).toContain(feedback);
      }
    });

    it("lets older players finish the first case before a single adult question, including mixed practice", async () => {
      const original = await pages();
      const { routes, paper } = await pages("1");
      for (const [i, route] of routes.entries()) {
        if (!i) continue;
        // Sessions 2 and later may open with a spoken recall step before the first case.
        const first = route.steps.findIndex(step => step.kind === "choice");
        const at = number === 10 ? first : first + 1;
        const questionStep = route.steps[at];
        expect(questionStep.kind).toBe(number === 10 ? "choice" : "contacts");
        expect(route.steps.slice(0, at)).toEqual(original.routes[i].steps.slice(0, at));
        expect(route.steps.slice(at + 1)).toEqual(original.routes[i].steps.slice(at + 1));
        const section = paper.split(`id="route-${route.id}"`)[1].split('id="route-')[0];
        const [sheet, key] = section.split("Answers for the adult:");
        expect(sheet).not.toContain("Adult, ask once");
        expect(key.match(/Adult, ask once/g)).toHaveLength(1);
        expect(stepSpeech(questionStep, false)).not.toContain("Adult, ask once");
        expect(JSON.stringify(route.steps).match(/Adult, ask once/g)).toHaveLength(1);
      }
    });

    it("keeps the script and pending wording aligned with both routes and the adult key", async () => {
      const { routes } = await pages("1");
      const script = readFileSync(`docs/content/course/session-${String(number).padStart(2, "0")}-${id}.md`, "utf8");
      const at = routes[0].steps.findIndex(step => step.title === "Adult, read this example");
      expect(at).toBeGreaterThan(routes[0].steps.findIndex(step => step.kind === "choice"));
      const [model, finish] = routes[0].steps.slice(at);
      if (model.kind !== "read" || finish.kind !== "choice") throw new Error("Missing example");
      for (const line of [model.body[0], finish.lead, ...finish.options.flatMap(o => [o.label, o.feedback]),
        ...routes.slice(1).map(r => r.steps.find(s => "followUp" in s && s.followUp)).map(s => s && "followUp" in s ? s.followUp : undefined)]) {
        expect(script).toContain(line);
        // Pending for Ben while the course is closed; approved, by a named approver on a real date, once it opens.
        expect(claims.some(c => c.wording === line && c.status === (COURSE_OPEN ? "approved" : "pending-ben") && waitingOrApproved(c))).toBe(true);
      }
    });
  });
}
