import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { ROUTES } from "../../components/course/session-01";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { withInteractions } from "../../components/course/sessions/interactions";
import { courseRoutes } from "../../components/course/worked-examples";
import { twoPartRoutes, RECAP_TITLE } from "../../components/course/two-part";
import { exemplarSteps } from "../../components/course/exemplar-steps";
import { stepSpeech } from "../../components/course/SessionPlayer";
import { PaperSession } from "../../components/course/PaperSession";
import { ArrangeStep } from "../../components/course/ArrangeStep";
import type { Step } from "../../components/course/types";

const routes = [ROUTES, ...Object.values(SESSION_ROUTES).map(s => s.routes)];
const data = (n: number) => JSON.stringify(routes[n - 1]);
const extra = (n: number) => withInteractions(n, routes[n - 1], true)[0].steps;
const source = (name: string) => readFileSync("components/course/" + name, "utf8");
afterEach(() => vi.unstubAllEnvs());

it("leaves message links alone even for a school vote", () => {
  for (const route of routes[2]) expect(JSON.stringify(route)).toContain("Compare a claim with a book or school page you already know");
  expect(data(3)).not.toMatch(/open (one|the) link|then I open it/i);
  expect(data(9)).toContain("Open the school site the usual way and look for the vote");
  expect(data(9)).not.toContain("link goes to");
});
it("offers immediate help and a private fallback without promises", () => {
  const copy = JSON.stringify([...extra(7), ...extra(9)]) + data(7) + data(9);
  expect(copy).not.toMatch(/before I tell anyone|keep the video to yourself|won.t be in trouble|say your list/i);
  expect(copy).toContain("Don’t forward the video.");
  expect(copy).toContain("If they can’t help, tell another adult.");
  for (const route of routes[8]) expect(JSON.stringify(route)).toContain("You can keep their name to yourself.");
});
it("distinguishes changed destinations from agreed plans", () => {
  expect(data(10)).not.toMatch(/Room 4|nothing to scam|asks for nothing/);
  expect(data(10)).toContain("Stay with my group and tell a teacher.");
  for (const route of routes[9]) expect(JSON.stringify(route)).toMatch(/If who collects me changes|If collection changes/);
});
it("has no family inputs, speaks the warning before routines and prints blank lines", () => {
  expect(source("SessionPlayer.tsx")).not.toMatch(/<input|<textarea|stays on this device/);
  for (const route of routes[9]) {
    const plan = route.steps.find(s => s.kind === "plan")!;
    expect(stepSpeech(plan, false)).toMatch(/Keep real details off this sheet.*Anyone who gets a printout.*then I/);
  }
  const html = renderToStaticMarkup(<PaperSession routes={routes[9]} number={10} title="Plan" />);
  expect(html.match(/then I _{10,}/g)).toHaveLength(27);
  expect(source("PaperSession.module.css")).toMatch(/@media print[^]*\.answers\s*\{\s*display: none/);
});
it("keeps days, scheduled service and reported outcomes qualified", () => {
  expect(data(3)).toContain("The library opens at 8am Monday to Friday.");
  expect(data(3)).toContain("The council timetable lists Route 14 from 3 March.");
  expect(data(3)).toContain("this summary gives no exam results.");
});
it("keeps the class photo in place and distinguishes an event from clip integrity", () => {
  expect(data(6)).toContain("Leave the class photo on the school page.");
  expect(data(6)).toContain("I can’t tell whether this clip was edited.");
  expect(data(6)).toContain("Don’t upload anything");
});
it("uses mock bank and code cards with recovery and a changed initiator", () => {
  expect(data(1)).toContain("Practice bank card · 03069 990003 · pretend only");
  expect(data(1)).not.toContain("0345 000");
  expect(data(8)).toContain("[practice code]");
  expect(data(8)).toContain("hadn’t asked for a reset");
  expect(data(8)).toContain("follow the account steps in Help now");
});
it("requires a follow-up and gives neutral previews on the three source comparisons", () => {
  const cases = routes.flatMap((rs, i) => rs.flatMap(r => exemplarSteps(i+1, r.id)));
  expect(cases.length).toBeGreaterThanOrEqual(19);
  for (const s of cases) {
    if (s.kind !== "choice") throw Error(s.title);
    expect(s.followUp, s.title).toBeTruthy();
    for (const o of s.options) expect(o.consequence, o.label).toBeDefined();
  }
  const comparisons = cases.filter(s => s.kind === "choice" && s.lead?.includes("fictional results"));
  expect(comparisons).toHaveLength(3);
  for (const s of comparisons) expect(stepSpeech(s,false)).not.toMatch(/\(made up\)|seller funded|ownership records show/i);
});
it("assembles recall, first attempt, model and fade in order and keeps a direct recap", () => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL","1");
  routes.forEach((rs,i) => {
    const full = twoPartRoutes(courseRoutes(i+1,rs),"routine");
    const steps = full[0].steps;
    if (i) expect(steps[0].kind).toBe("say");
    const model = steps.findIndex(s => s.title === "Adult, read this example");
    expect(model).toBeGreaterThan(steps.findIndex(s => s.kind === "choice"));
    expect(steps[model+1].title).toBe("Finish the check");
    expect(steps.some(s => s.title === RECAP_TITLE)).toBe(true);
    expect(full[0].how).not.toMatch(/minutes/);
  });
  expect(source("SessionPlayer.tsx")).toContain("Start part two");
});
it("offers two known roles and another route for all 48 contact decisions", () => {
  const checks = routes.slice(1,9).flatMap(rs => rs.flatMap(r => r.steps.filter(s => s.kind === "contacts" && !s.standalone)));
  expect(checks).toHaveLength(48);
  for (const s of checks) if (s.kind === "contacts") {
    expect(s.contacts.length).toBeGreaterThanOrEqual(3);
    expect(s.contacts.filter(c => s.known?.includes(c.label))).toHaveLength(2);
  }
});
it("starts every ordering task in a wrong order, so checking untouched cards never passes, and varies the sorting key", () => {
  // Astra advice review round 4, finding 17: a supplied order that already matches gives the answer away.
  const step = extra(2).find(s => s.kind === "order") as Extract<Step,{kind:"order"}>;
  expect(step.items).not.toEqual(step.answer);
  expect([...step.items].sort()).toEqual([...step.answer].sort());
  const check = vi.fn();
  const view = ArrangeStep({step, draft:[], change:vi.fn(),check,onNext:vi.fn()});
  const button = view.props.children.at(-1).props.children;
  expect(button.props.disabled).toBe(false);
  button.props.onClick();
  expect(check).toHaveBeenCalledWith(expect.objectContaining({outcome:"stay"}));
  const sort = extra(9).find(s => s.kind === "sort")!;
  if (sort.kind !== "sort") throw Error();
  expect(sort.messages.filter(m => m.action === "Don’t reply. Get help.").length).toBeGreaterThan(1);
});

it("varies genuine controls, keeps every numbered scene and treats clicking as risky", () => {
  const controls = ["matches the timetable","Put my script","Reply “Thanks”"];
  const positions = routes[9].map((r,i) => {
    const cases = r.steps.filter((s):s is Extract<Step,{kind:"choice"}> => s.kind === "choice" && /^Case \d/.test(s.title));
    expect(cases).toHaveLength(9);
    for (const step of cases) {
      for (const option of step.options) expect(option.consequence).toHaveLength(2);
      const reversed = [...step.options].reverse();
      expect(reversed.filter(o => o.outcome === "next")).toHaveLength(1);
      if (reversed.some(o => o.label.startsWith("Click it"))) {
        expect(reversed.find(o => o.label.startsWith("Click it"))?.outcome).toBe("retry");
        expect(reversed.find(o => o.outcome === "next")?.label).toBe("Leave the link; find the council site");
      }
    }
    return cases.findIndex(s => s.options.some(o => o.outcome === "next" && o.label.includes(controls[i])));
  });
  expect(positions).toEqual([4,2,6]);
});

it("keeps the day, place, study and payment evidence visible before acting", () => {
  expect(data(7)).toContain("today at 7am");
  expect(data(7)).toContain("Use today’s report and check tomorrow’s service separately");
  expect(data(2)).toContain("This practice catalogue doesn’t show the article.");
  expect(data(4)).toContain("Did you put real private details into a tool? Could someone who hurts or controls you be watching this device or your accounts?");
  expect(data(5)).toContain("Hand in a fixed copy of your prompts and its replies");
  const courier = routes[7][2].steps.find(s => s.title === "Courier message")!;
  expect(stepSpeech(courier,false)).toContain("Tracking record AB");
  expect(data(8)).toContain("If I agreed, gave details, or received or moved money");
  expect(data(9)).not.toContain("Game staff don't usually");
  expect(source("Certificate.tsx")).not.toMatch(/<input|<textarea|names|setNames/);
});

it("links the adult comparison cases and all exemplar references", () => {
  const table = readFileSync("docs/content/course/decision-table.md","utf8");
  const rows = table.split("\n").filter(line => /^\| \d+[ABC]\./.test(line)).map(line => line.split("|").map(s => s.trim()));
  const ids = new Set(rows.map(row => row[1].split(" ")[0]));
  for (const row of rows) {
    const id = row[1].split(" ")[0];
    const target = row[7].split(" ")[0];
    expect(ids.has(target), id+" to "+target).toBe(true);
    expect(target).not.toBe(id);
  }
  expect(table).not.toMatch(/Phone the council|Reset a password together|Room 4|LondonNewsLive|10A.2 spiders/);
});

it("keeps the outside adult private before any mission, even without revealing examples", () => {
  for (const route of routes[8]) {
    const privacy = route.steps.findIndex(step => step.kind === "say" && step.prompt.includes("keep their name to yourself"));
    const mission = route.steps.findIndex(step => step.kind === "end" && step.body.some(line => line.startsWith("Mission.")));
    expect(privacy).toBeGreaterThanOrEqual(0);
    expect(mission).toBeGreaterThan(privacy);
    expect(stepSpeech(route.steps[privacy],false)).toContain("Think of someone outside home");
  }
});

it("keeps adult models and keys out of the worksheet even if examples were opened", () => {
  vi.stubEnv("NEXT_PUBLIC_COURSE_FULL","1");
  const html = renderToStaticMarkup(<PaperSession routes={courseRoutes(10,routes[9])} number={10} title="Plan" />);
  const markup = source("PaperSession.tsx");
  expect(html).toContain("Adult, read this example");
  expect(markup).toContain('step.kind === "read" && !step.cards && !step.paperTitle');
  expect(markup).toContain('guidance ? " " + styles.noPrint');
  expect(markup).toContain('styles.printOnly');
  expect(source("PaperSession.module.css")).toMatch(/@media print[^]*\.noPrint\s*\{\s*display: none !important/);
  expect(source("SessionPlayer.module.css")).toMatch(/@media print[^]*\.planExample\s*\{\s*display: none !important/);
  expect(source("PrintSession.tsx")).toContain("main details:not(details details)");
});

it("does not direct a child to capture abusive images, appoint an adult or enter identifying details", () => {
  const steps = routes.flatMap(rs => rs.flatMap(r => r.steps));
  for (const step of steps) {
    const speech = stepSpeech(step,true);
    expect(speech).not.toMatch(/(?:take|save|send) a screenshot (?:of|showing) (?:a private|an intimate|the abusive)|is now your trusted adult|type your (?:name|phone number) here/i);
  }
  expect(source("PaperSession.tsx")).not.toMatch(/<input|<textarea/);
  expect(data(9)).toContain("You choose who you trust.");
});
