import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SessionPage, { generateMetadata } from "../../app/course/[session]/draft";
import PaperPage from "../../app/course/[session]/paper/draft";
import SamplePage, { metadata } from "../../app/course/the-voice-and-the-ask/draft";
import SamplePaper from "../../app/course/the-voice-and-the-ask/paper/draft";
import { ROUTES as sample } from "../../components/course/session-01";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";

const text = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<[^>]*>/g, " ").replace(/&#(?:39|x27);/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ");

for (const { number, id } of COURSE_SESSIONS.filter((s) => s.number < 10)) {
  describe(`session ${number} practice`, () => {
    const params = Promise.resolve({ session: id });
    const routes = number === 1 ? sample : SESSION_ROUTES[id].routes;
    const script = readFileSync(`docs/content/course/session-0${number}-${id}.md`, "utf8").replace(/\s+/g, " ");

    it("gives all three routes distinct opening and week-later cases", () => {
      const cases = routes.flatMap(({ steps }) => {
        const opening = steps.find((step) => step.kind === "choice")!;
        const later = steps.find((step) => step.title === "A week later");
        if (opening.kind !== "choice" || later?.kind !== "choice") throw new Error("Expected two decisions");
        return [opening.message!.text, later.message!.text];
      });
      expect(new Set(cases).size).toBe(6);
    });

    it("keeps the routine and the cases out of the introduction", async () => {
      const page = number === 1 ? SamplePage() : await SessionPage({ params });
      const meta = number === 1 ? metadata : await generateMetadata({ params });
      const intro = text(renderToStaticMarkup(page)) + meta.description;
      expect(intro).not.toMatch(/callback|number you already have|already saved|your family keeps/i);
      if (number !== 1) expect(intro).not.toContain(SESSION_ROUTES[id].routine);
      for (const route of routes) expect(intro).not.toContain(route.steps.find((step) => step.kind === "choice")!.title);
    });

    if (number === 1) {
      it("gives the adult prompts on paper and aloud without reading out the answers", () => {
        const together = renderToStaticMarkup(SamplePaper()).split('id="route-together"')[1].split("</details>")[0];
        const [questions, answers] = text(together).split("Answers for the adult: Together");
        for (const step of sample[0].steps.slice(4, 6)) {
          if (step.kind !== "choice" || !step.message || !step.lead) throw new Error("Expected a message and adult prompt");
          expect(step.lead).toMatch(/adult/i);
          expect(step.lead).toContain("made-up message");
          expect(questions).toContain(step.lead);
          expect(questions).toContain(`${step.message.from} (made up)`);
          expect(script).toContain(step.lead);
          const spoken = stepSpeech(step, false);
          expect(spoken).toContain(step.lead);
          expect(spoken).toContain(`Made up. ${step.message.from}`);
          const right = step.options.find((option) => option.outcome === "next")!;
          expect(spoken).not.toContain(right.feedback);
          expect(questions).not.toContain(right.feedback);
          expect(answers).toContain(right.feedback);
        }
      });

      it("keeps the clues and callback card closed on the sample paper page", () => {
        const paper = renderToStaticMarkup(SamplePaper());
        const closed = paper.split(/<details[^>]*>/);
        const extras = closed.at(-1)!.split("</details>")[0];
        expect(text(extras)).toContain("Four things to look out for");
        expect(extras).toContain('id="card"');
        const visible = text(paper.replace(/<details(?![^>]* open)[^>]*>[\s\S]*?<\/details>/g, ""));
        expect(visible).not.toMatch(/four things to look out for|callback|number we already have/i);
      });
    }

    for (const route of routes) {
      it(`${route.name} starts with a decision and repeats the check on a different case before the ending`, async () => {
        const { steps } = route;
        const later = steps.findIndex((step) => step.title === "A week later");
        expect(later).toBeGreaterThan(2);
        // Retrieval at the start (sessions 2 and later), and teach-back, if-then and mission after the week-later scene.
        const start = steps.findIndex((step) => step.kind === "choice");
        expect(steps.slice(0, start).every((step) => step.kind === "say")).toBe(true);
        expect(steps[later + 1].kind).toBe("contacts");
        expect(steps.slice(later + 2, -1).every((step) => step.kind === "say")).toBe(true);
        expect(steps.at(-1)!.kind).toBe("end");
        const first = steps[start];
        const followUp = steps[later];
        if (first.kind !== "choice" || followUp.kind !== "choice") throw new Error("Expected two decisions");
        expect(first.message!.from).not.toBe(followUp.message!.from);
        expect(first.message!.text).not.toBe(followUp.message!.text);

        const paper = renderToStaticMarkup(number === 1 ? SamplePaper() : await PaperPage({ params }));
        const section = paper.split(`id="route-${route.id}"`)[1].split("</details>")[0];
        const [questions, answers] = text(section).split(`Answers for the adult: ${route.name}`);
        let offset = 0;
        for (const index of [start, later]) {
          const decision = steps[index];
          const check = steps[index + 1];
          if (decision.kind !== "choice" || check.kind !== "contacts") throw new Error("Expected a decision then contacts");
          expect(decision.options.filter((o) => o.outcome === "next")).toHaveLength(1);
          expect(stepSpeech(decision, false)).not.toMatch(/saved|already had|number you already have/i);
          expect(check.contacts.some((o) => o.outcome !== "next")).toBe(true);
          const saved = check.contacts.filter((o) => o.outcome === "next");
          expect(saved.length).toBeGreaterThan(0);
          for (const contact of saved) expect(contact.label).not.toMatch(/already saved|saved before/i);
          expect(check.known).toBeTruthy();
          expect(check.known).toContain(saved[0].label.split(" · ")[1] ?? saved[0].label);

          const { from, text: message } = decision.message!;
          const lines = [
            decision.title, decision.lead!, from, message, ...decision.options.map((o) => o.label),
            check.title, check.lead, ...check.contacts.map((o) => o.label),
          ];
          for (const line of lines) {
            expect(script).toContain(line);
            offset = questions.indexOf(line, offset);
            expect(offset, line).toBeGreaterThanOrEqual(0);
            offset += line.length;
          }
          for (const option of [...decision.options, ...check.contacts]) {
            expect(stepSpeech(decision, false)).not.toContain(option.feedback);
            expect(stepSpeech(check, false)).not.toContain(option.feedback);
            expect(questions).not.toContain(option.feedback);
            if (option.outcome === "next") expect(answers).toContain(option.feedback);
          }
        }
      });
    }
  });
}

it("puts the same sample on paper, with outcomes only in the adult key", () => {
  const paper = renderToStaticMarkup(SamplePaper());
  expect(paper).toContain('id="sample"');
  const [challenge, key] = paper.split('id="sample"')[1].split('id="route-together"')[0].split("Answers for the adult");
  expect(challenge).toContain("silently");
  expect(challenge).toContain("No call or message is sent.");
  for (const label of ["Ask for a voice note", "Check with Pat another way", "Pat · 07700 900501",
    "Pat · 07700 900502", "Reply with my favourite design"]) expect(challenge).toContain(label);
  expect(challenge).not.toMatch(/Pat answers|who would answer that number/);
  expect(key).toContain("Pat answers");
  expect(key).toContain("who would answer that number");
});
