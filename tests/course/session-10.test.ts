import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SessionPage from "../../app/course/[session]/page";
import PaperPage from "../../app/course/[session]/paper/page";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { PAUSE_TITLE, RECAP_TITLE } from "../../components/course/two-part";

const session = "our-family-plan";
const params = Promise.resolve({ session });
const { routes } = SESSION_ROUTES[session];
const { steps } = routes.find((route) => route.id === "together")!;
const later = steps.findIndex((step) => step.title === "A week later");
const text = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<[^>]*>/g, " ").replace(/&#(?:39|x27);/g, "'").replace(/\s+/g, " ");
const script = readFileSync("docs/content/course/session-10-our-family-plan.md", "utf8");
const source = readFileSync("components/course/sessions/session-10.ts", "utf8");

describe("session 10 capstone", () => {
  it("has nine mixed cases per route, each with three or more options and exactly one way forward", () => {
    for (const route of routes) {
      const cases = route.steps.filter((s) => s.kind === "choice" && /^Case \d/.test(s.title));
      expect(cases, route.id).toHaveLength(9);
      for (const step of route.steps) {
        if (step.kind !== "choice" && step.kind !== "contacts") continue;
        const options = step.kind === "choice" ? step.options : step.contacts;
        expect(options.length, step.title).toBeGreaterThanOrEqual(3);
        expect(options.filter((o) => o.outcome === "next"), step.title).toHaveLength(1);
        expect(options.some((o) => o.outcome === "stay"), step.title).toBe(true);
      }
    }
  });

  it("never makes the right answer the longest, and varies where it sits", () => {
    const places = [0, 0, 0];
    let total = 0;
    for (const route of routes) for (const step of route.steps) {
      if (step.kind !== "choice") continue;
      const right = step.options.findIndex((o) => o.outcome === "next");
      expect(step.options[right].label.length, step.title).toBeLessThan(Math.max(...step.options.map((o) => o.label.length)));
      places[right === 0 ? 0 : right === step.options.length - 1 ? 2 : 1]++;
      total++;
    }
    for (const count of places) expect(count / total).toBeLessThan(0.5);
    expect(places[2] / total).toBeGreaterThanOrEqual(0.25);
  });

  it("gives no clue card that states the answer, and no hint-style lead", () => {
    for (const route of routes) for (const step of route.steps) {
      if (step.kind !== "choice") continue;
      for (const card of step.cards ?? []) expect(card.text, step.title).not.toMatch(/same photo|not true|is false|fake|you should|don't (share|use|tap)/i);
    }
  });

  it("makes no risky option a reasonable-but-incomplete one, and never calls checking wasteful", () => {
    for (const route of routes) for (const step of route.steps) {
      if (step.kind !== "choice") continue;
      for (const o of step.options) {
        if (/^[“"]?(send|paste|upload|tap|pay|donate|copy)\b/i.test(o.label) && !/\b(nothing|neither|don't|skip)\b/i.test(o.label)) expect(o.outcome, o.label).toBe("retry");
        if (/call|ring/i.test(o.label) && o.outcome === "stay") expect(o.feedback).toMatch(/never wrong|asking is never wrong|could|who|where|which/i);
      }
    }
    expect(source).not.toMatch(/\bcoach\b|keep it secret|\bsafe\b|protected/i);
  });

  it("marks nothing as a survey statistic: no survey cases remain", () => {
    expect(source).not.toMatch(/200 adults|10 minutes later|survey/i);
    expect(script).not.toMatch(/200 adults|\bcoach\b/i);
  });

  it("starts Together with the child's decision, before any teaching or hint, and recalls the course at the end", async () => {
    const first = steps[0];
    expect(first).toMatchObject({ kind: "choice", message: { text: expect.stringContaining("code") } });
    const page = text(renderToStaticMarkup(await SessionPage({ params })));
    expect(page).not.toMatch(/Send neither|call Ravi|check with Ravi/i);
    expect(stepSpeech(first, false)).not.toMatch(/saved|call Ravi|scam|pause/i);
    expect(steps[2]).toMatchObject({ kind: "read", title: "What you just did" });
    for (const route of routes) expect(route.steps.some((s) => s.kind === "say" && s.title === "Look back")).toBe(true);
  });

  it("builds in the two-sitting break and a one-question recap, with nothing stored", () => {
    const at = steps.findIndex((s) => s.title === PAUSE_TITLE);
    expect(at).toBeGreaterThan(2);
    expect(steps[at + 1]).toMatchObject({ kind: "say", title: RECAP_TITLE });
    expect(steps[at + 2].kind).not.toBe("contacts");
    expect(steps[at - 1].kind).not.toBe("contacts");
    expect(JSON.stringify(routes)).not.toMatch(/localStorage|sessionStorage|cookie/i);
  });

  it("ends Together with a week-later case on a new surface after case 9, with contact check", () => {
    expect(later).toBeGreaterThan(steps.findIndex((step) => step.title === "Case 9: Gran's link"));
    expect(steps[later]).toMatchObject({ kind: "choice", message: { from: "Lantern club", text: expect.stringContaining("£6") } });
    expect(steps[later + 1]).toMatchObject({ kind: "contacts" });
    expect(stepSpeech(steps[later], false)).not.toMatch(/saved|check with|scam|pause/i);
    const saved = (steps[later + 1] as Extract<(typeof steps)[number], { kind: "contacts" }>).contacts.filter((o) => o.outcome === "next");
    expect(saved).toHaveLength(1);
    expect((steps[later + 1] as { known: string }).known).toContain(saved[0].label.split(" · ")[1]);
  });

  it("has a family plan of nine if-then routines on every route, said aloud, printable, with nothing stored", async () => {
    for (const route of routes) {
      const plan = route.steps.find((s) => s.kind === "plan");
      if (!plan || plan.kind !== "plan") throw new Error(`No plan on ${route.id}`);
      expect(plan.routines, route.id).toHaveLength(9);
      for (const r of plan.routines) expect(r.when).toMatch(/^If /);
      expect(stepSpeech(plan, false)).toContain("then I");
    }
    const player = readFileSync("components/course/SessionPlayer.tsx", "utf8");
    const planCode = player.slice(player.indexOf("function PlanStep"), player.indexOf("function MessageCard"));
    expect(planCode).toContain("window.print()");
    expect(planCode).not.toMatch(/localStorage|sessionStorage|cookie|fetch\(|writeCourseProgress/);
    const paper = text(renderToStaticMarkup(await PaperPage({ params })));
    expect(paper.match(/then I _{10,}/g)!.length).toBeGreaterThanOrEqual(27);
  });

  it("prints the full names and routine values as wrapping text instead of single-line inputs", () => {
    const player = readFileSync("components/course/SessionPlayer.tsx", "utf8");
    const css = readFileSync("components/course/SessionPlayer.module.css", "utf8");
    const [screen, print] = css.split("@media print");
    expect(player).toContain('<span className={styles.planPrint}>{names}</span>');
    expect(player).toContain('<span className={styles.planPrint}>{words[i]}</span>');
    expect(screen).toMatch(/\.planPrint\s*\{[^}]*display:\s*none/);
    expect(print).toMatch(/\.planInput\s*\{[^}]*display:\s*none/);
    expect(print).toMatch(/\.planPrint\s*\{[^}]*display:\s*block/);
    expect(print).toMatch(/\.planPrint\s*\{[^}]*overflow-wrap:\s*anywhere/);
  });

  it("keeps the script in step with the player: no claim that the family's view shows what they chose", () => {
    expect(script).not.toMatch(/family's view shows/i);
    expect(script).toContain("nothing is stored");
  });

  it("prints the first decision and its contact list in order, with the reveals in the adult key", async () => {
    const paper = text(renderToStaticMarkup(await PaperPage({ params })));
    const [questions, answers] = paper.split("Answers for the adult: Together");
    expect(questions.split(steps[0].title)[0]).not.toMatch(/Send neither|check with Ravi/i);
    for (const index of [0, 1, later, later + 1]) {
      const step = steps[index];
      if (step.kind !== "choice" && step.kind !== "contacts") throw new Error("Missing exercise");
      const options = step.kind === "choice" ? step.options : step.contacts;
      let position = questions.indexOf(step.title);
      expect(position, step.title).toBeGreaterThan(-1);
      for (const o of options) {
        position = questions.indexOf(o.label, position);
        expect(position, o.label).toBeGreaterThan(-1);
      }
      const reveal = options.find((o) => o.outcome === "next")!.feedback;
      expect(questions).not.toContain(reveal);
      expect(answers).toContain(reveal);
    }
    expect(paper).toContain("Break here");
  });

  it("keeps the certificate wording and reaches the pact and course path", () => {
    expect(source).toContain("/family-pact");
    expect(readFileSync("components/course/Certificate.tsx", "utf8")).toContain("records completion, not a score");
  });
});
