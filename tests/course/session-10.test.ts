import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import SessionPage from "../../app/course/[session]/page";
import PaperPage from "../../app/course/[session]/paper/page";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { SESSION_ROUTES } from "../../components/course/sessions";

const session = "our-family-plan";
const params = Promise.resolve({ session });
const { steps } = SESSION_ROUTES[session].routes.find((route) => route.id === "together")!;
const later = steps.findIndex((step) => step.title === "A week later");
const text = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
  .replace(/<[^>]*>/g, " ").replace(/&#(?:39|x27);/g, "'").replace(/\s+/g, " ");

describe("session 10 Together", () => {
  it("starts with the child's decision, before any teaching or hint on the page or in read aloud", async () => {
    const first = steps[0];
    expect(first).toMatchObject({
      kind: "choice",
      lead: "Your grown-up says, “I'll text back now.” What do you say before they press send?",
      message: { text: expect.stringContaining("New phone!") },
    });
    const page = text(renderToStaticMarkup(await SessionPage({ params })));
    expect(page).not.toMatch(/don't reply|saved number|call Dev|pause|check with Dev/i);
    expect(stepSpeech(first, false)).not.toMatch(/saved|call Dev|check with|scam|pause/i);
    expect(steps[2].kind).toBe("read");
  });

  it("tests the pause again with a different sender and request after the mixed cases", () => {
    expect(later).toBeGreaterThan(steps.findIndex((step) => step.title === "Case 9"));
    expect(steps[later]).toMatchObject({
      kind: "choice",
      message: { from: "Lantern club", text: expect.stringContaining("£6") },
    });
    expect(stepSpeech(steps[later], false)).not.toMatch(/saved|check with|scam|pause/i);
  });

  it("only advances on stopping the reply and then checking with the person on their saved number", () => {
    for (const index of [0, later]) {
      const choice = steps[index];
      const check = steps[index + 1];
      if (choice.kind !== "choice" || check.kind !== "contacts") throw new Error("Expected a choice then contacts");
      const pause = choice.options.filter((o) => o.outcome === "next");
      expect(pause.map((o) => o.label)).toEqual([expect.stringMatching(/don't (reply|answer) yet/i)]);
      const saved = check.contacts.filter((o) => o.outcome === "next");
      expect(saved.map((o) => o.label)).toEqual([expect.stringMatching(/^(Uncle Dev|Miri) · 07700 900\d{3}$/)]);
      expect(check.known).toContain(saved[0].label.split(" · ")[1]);
      expect(saved[0].feedback).toContain(index === 0 ? "I didn't send that" : "we've got all the lights");
      expect(stepSpeech(check, false)).not.toContain(saved[0].feedback);
      for (const option of choice.options) expect(stepSpeech(choice, false)).not.toContain(option.feedback);
    }
  });

  it("prints both decisions and contact lists in order, with the reveals in the adult key", async () => {
    const paper = text(renderToStaticMarkup(await PaperPage({ params })));
    const [questions, answers] = paper.split("Answers for the adult: Together");
    expect(questions.split(steps[0].title)[0]).not.toMatch(/don't reply|saved number|call Dev|pause|check with Dev/i);
    const script = readFileSync("docs/content/course/session-10-our-family-plan.md", "utf8");
    let position = 0;
    for (const index of [0, 1, later, later + 1]) {
      const step = steps[index];
      if (step.kind !== "choice" && step.kind !== "contacts") throw new Error("Missing exercise");
      const options = step.kind === "choice" ? step.options : step.contacts;
      const scene = step.kind === "choice" ? [step.message!.from, step.message!.text] : [];
      const labels = options.map((o) => o.label);
      for (const line of [step.title, step.lead!, ...scene, ...labels]) {
        position = questions.indexOf(line, position);
        expect(position, line).toBeGreaterThan(-1);
      }
      for (const line of [...scene, ...labels]) expect(script).toContain(line);
      if (step.kind === "choice") expect(script).toContain(step.lead!);
      const reveal = options.find((o) => o.outcome === "next")!.feedback;
      expect(questions).not.toContain(reveal);
      expect(answers).toContain(reveal);
    }
  });
});
