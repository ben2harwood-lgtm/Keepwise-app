import { numbersAsWords } from "../helpers/phone-numbers";
import React, { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import { NextRequest } from "next/server";
import { serve as middleware } from "../../middleware";
import { PRACTICE } from "../../components/course/sample";
import { ArrangeStep } from "../../components/course/ArrangeStep";
import { SORT_ACTIONS, type Option, type Step } from "../../components/course/types";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { withInteractions } from "../../components/course/sessions/interactions";
import { PaperSession } from "../../components/course/PaperSession";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { claims } from "../../content/claims/register.json";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import { isLaunchPath } from "../../lib/launch";
import * as paperRoute from "../../app/course/[session]/paper/page";
import { COURSE_OPEN, waitingOrApproved } from "../helpers/switch-state";

// While the course is closed this route takes nothing and only says "not found", so its type has no props yet.
const ServedPaper = paperRoute.default as unknown as (props: { params: Promise<{ session: string }> }) => React.ReactNode | Promise<React.ReactNode>;

// The three practice steps sit just before "A week later", whatever follows it (contacts, teach-back, if-then plan, ending).
const extras = (steps: readonly Step[]) => {
  const at = steps.findIndex(step => step.title === "A week later");
  return steps.slice(at - 3, at);
};
const text = (html: string) => numbersAsWords(html).replace(/<[^>]+>/g, " ").replace(/&#(?:39|x27);/g, "'").replace(/\s+/g, " ");

for (const { number, id, title } of COURSE_SESSIONS.filter(s => [2, 3, 4, 5, 6, 7, 8, 9].includes(s.number))) {
  describe(`session ${number} extra practice`, () => {
    const routes = SESSION_ROUTES[id].routes;
    const paper = (enabled: boolean) => renderToStaticMarkup(
      <PaperSession number={number} title={title} routes={withInteractions(number, routes, enabled)} />
    );

    it("ships neither the extra steps nor their paper keys by default", async () => {
      expect(withInteractions(number, routes)).toBe(routes);
      expect(isLaunchPath(`/course/${id}`)).toBe(COURSE_OPEN);
      const draft = paper(false);
      const path = `/course/${id}/paper`;
      const response = middleware(new NextRequest(new URL(path, "https://example.invalid")));
      // Closed, the paper is a 404. Open, the middleware lets it through and the page itself is what visitors get,
      // so the same checks below run on the served paper page.
      expect(response.status).toBe(COURSE_OPEN ? 200 : 404);
      if (COURSE_OPEN) expect(response.headers.get("x-middleware-next")).toBe("1");
      const html = COURSE_OPEN ? renderToStaticMarkup(await ServedPaper({ params: Promise.resolve({ session: id }) })) : await response.text();
      if (COURSE_OPEN) expect(text(html)).toContain(title);
      // The private paper already carries the pending practice notice. No additional claims may appear.
      // Sessions 5, 8 and 9 carry their own pending claims (CLM-2700 to 2702, CLM-8417, CLM-2750, CLM-2800) and the PR 349 repair wording (CLM-2913 to 3146, CLM-6000 to 6399 and CLM-8417 to 8485); Only pending-ben lines are let through, so a withdrawn or rejected one still fails. CLM-232 (the full course copy) and CLM-2628 show up because the check also reads each claim's scenes. CLM-2014 is the scam checker's own pending heading "Do this now" (PR 312), which the course's "Already happened? Do this now." also contains. CLM-3484 "Requested" and CLM-6439 "Pretend only." are member tools' own pending labels (PR 384) that the course text also contains. Remove each from this list once it is approved. Everything else must match the practice notice.
      const own = (list: string[]) => list.filter((line) => !/CLM-(232|2628|270[0-2]|2750|2800|291[3-9]|29[2-4]\d|296[1-9]|29[7-9]\d|30[0-4]\d|3050|3059|30[6-9]\d|312[1-9]|31[3-4]\d|6[0-3]\d\d|84[0-8]\d|349-\d{3}|2014|3484|6439) is pending-ben\b/.test(line));
      expect(own(checkRenderedClaims(path, text(draft), claims))).toEqual(checkRenderedClaims(path, PRACTICE, claims));
      for (const step of extras(withInteractions(number, routes, true)[0].steps)) {
        expect(JSON.stringify(routes)).not.toContain(step.title);
        expect(draft).not.toContain(step.title);
        expect(html).not.toContain(step.title);
      }
      expect(checkRenderedClaims(`/course/${id}/paper`, text(html), claims)).toEqual([]);
    });

    it("keeps each route's ending, offers a real reply and hides the key from the learner and voice", () => {
      const html = paper(true);
      const problems = checkRenderedClaims(`/course/${id}/paper`, text(html), claims);
      for (const step of extras(withInteractions(number, routes, true)[0].steps)) {
        if (!("lead" in step)) throw Error("Missing exercise prompt");
        const entry = claims.find(c => c.wording === step.lead);
        // Waiting for Ben while the course is closed, so the check reports it; approved once it opens, so it doesn't.
        expect(entry?.status).toBe(COURSE_OPEN ? "approved" : "pending-ben");
        expect(waitingOrApproved(entry)).toBe(true);
        if (COURSE_OPEN) expect(problems.join()).not.toContain(entry!.id);
        else expect(problems.join()).toContain(entry!.id);
      }
      withInteractions(number, routes, true).forEach(({ steps, name, id }, index) => {
        // Hard cases skips the primary-school rounds in sessions 4 and 5 (15-18 age-group review, 21 Dec).
        if (id === "hard-cases" && [4, 5].includes(number)) { expect(steps).toEqual(routes[index].steps); return; }
        const later = steps.findIndex(step => step.title === "A week later");
        expect(steps.slice(later)).toEqual(routes[index].steps.slice(later - 3));
        const [phrase, order, sort] = extras(steps);
        if (phrase.kind !== "phrase" || order.kind !== "order" || sort.kind !== "sort") throw Error("Missing practice");
        const section = html.split(`id="route-${id}"`)[1].split("</details>")[0];
        const [questions, key] = text(section).split(`Answers for the adult: ${name}`);
        expect(phrase.options.filter(o => o.outcome === "next")).toHaveLength(1);
        // Session 2 deliberately offers an order that is already right, so accepting it is a real choice (PR 349 repair).
        if (number !== 2) expect(order.answer).not.toEqual(order.items);
        expect([...order.items].sort()).toEqual([...order.answer].sort());
        expect(sort.messages.length).toBeGreaterThanOrEqual(3);
        expect(sort.messages.length).toBeLessThanOrEqual(4);
        expect(new Set(sort.messages.map(m => m.action))).toEqual(new Set(SORT_ACTIONS));
        for (const step of [phrase, order, sort]) {
          const spoken = stepSpeech(step, false);
          const labels = step.kind === "phrase" ? step.options.map(o => o.label)
            : step.kind === "order" ? step.items : step.messages.map(m => m.text);
          const reasons = step.kind === "phrase" ? step.options.filter(o => o.outcome === "next").map(o => o.feedback)
            : step.kind === "order" ? [step.feedback] : step.messages.map(m => m.why);
          for (const line of [step.title, step.lead, ...labels]) {
            expect(questions).toContain(line);
            expect(spoken).toContain(line);
          }
          for (const reason of reasons) {
            expect(questions).not.toContain(reason);
            expect(spoken).not.toContain(reason);
            expect(key).toContain(reason);
          }
        }
      });
    });
  });
}

function buttons(node: ReactNode): ReactElement[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return [];
    return child.type === "button" ? [child] : buttons(child.props.children);
  });
}

it("checks only complete attempts, reads changes in order and allows repairs without advancing", () => {
  const routes = SESSION_ROUTES["a-source-can-exist"].routes;
  const [, order, sort] = extras(withInteractions(3, routes, true)[0].steps);
  if (order.kind !== "order" || sort.kind !== "sort") throw Error("Missing steps");
  let draft: string[] = [];
  let feedback: Option | undefined;
  const onNext = vi.fn();
  const controls = (step: typeof order | typeof sort) => buttons(ArrangeStep({
    step, draft, feedback, onNext,
    change: next => { draft = next; feedback = undefined; },
    check: result => { feedback = result; },
  }));
  const focus = vi.fn();
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => fn());
  try {
    const move = (name: string) => controls(order).find(b => b.props["aria-label"]?.startsWith(name))!
      .props.onClick({ currentTarget: { focus } });
    // The starting order can be checked as it stands (PR 349 repair); it is scrambled, so it gets the hint.
    expect(controls(order).at(-1)?.props.disabled).toBe(false);
    move("Up, step 1");
    expect(draft).toEqual([]);
    move("Down, step 1");
    expect(focus).toHaveBeenCalled();
    controls(order).at(-1)?.props.onClick();
    expect(feedback).toMatchObject({ outcome: "stay", feedback: order.hint });
    move("Up, step 3");
    expect(feedback).toBeUndefined();
    expect(stepSpeech(order, false, undefined, draft)).toContain(order.answer.map((s, i) => `${i + 1}. ${s}`).join(" "));
    controls(order).at(-1)?.props.onClick();
    expect(feedback).toMatchObject({ outcome: "next", feedback: order.feedback });
    expect(controls(order).at(-1)?.props.children).toBe("Continue");
  } finally {
    vi.unstubAllGlobals();
  }

  draft = [];
  feedback = undefined;
  const choose = (i: number, action: string) => controls(sort).filter(b => b.props.children === action)[i].props.onClick();
  choose(2, "Don’t reply. Get help.");
  expect(controls(sort).at(-1)?.props.disabled).toBe(true);
  expect(stepSpeech(sort, false, undefined, draft)).toContain("Chosen. Don’t reply. Get help.");
  // A less careful answer is sent back; checking first or getting help is never wrong (Astra CO47, CO49, CO52, CO55).
  choose(0, "Go ahead");
  choose(1, "Go ahead");
  controls(sort).at(-1)?.props.onClick();
  expect(feedback).toMatchObject({ outcome: "stay" });
  expect((feedback as { feedback?: string } | undefined)?.feedback).toMatch(/^Try message 1 again\./);
  sort.messages.forEach((_, i) => choose(i, "Don’t reply. Get help."));
  controls(sort).at(-1)?.props.onClick();
  expect(feedback).toMatchObject({ outcome: "next" });
  sort.messages.forEach((m, i) => choose(i, m.action));
  expect(feedback).toBeUndefined();
  controls(sort).at(-1)?.props.onClick();
  expect(feedback).toMatchObject({ outcome: "next" });
  expect(onNext).not.toHaveBeenCalled();
  controls(sort).at(-1)?.props.onClick();
  expect(onNext).toHaveBeenCalledOnce();
});
