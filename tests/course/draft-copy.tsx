import { numbersAsWords } from "../helpers/phone-numbers";
import React from "react";
import { createHash } from "node:crypto";
import { renderToStaticMarkup as render } from "react-dom/server";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { roles, stepFeedback, stepSpeech, StepBody } from "../../components/course/SessionPlayer";
import { SESSION_ROUTES } from "../../components/course/sessions";
import { ROUTES } from "../../components/course/session-01";
import { SAMPLE } from "../../components/course/sample";
import { mixedReview } from "../../components/course/mixed-review";
import type { Route, Step } from "../../components/course/types";
import Player from "../../app/course/[session]/draft";
import Paper from "../../app/course/[session]/paper/draft";
import First from "../../app/course/the-voice-and-the-ask/draft";
import FirstPaper from "../../app/course/the-voice-and-the-ask/paper/draft";

const noop = () => {};
// A phone number that dials is part of its sentence: read it as the words around it.
const nodes = (html: string) => numbersAsWords(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""))
  .split(/<[^>]+>/).map(t => t.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim()).filter(Boolean);

// Compare exact text in both directions. Keep repeated strings once per route.
// Capture speech in parts so every post-choice combination shares its question.
function variants(route: Route | typeof SAMPLE, steps: Step[]) {
  const copy = new Set<string>();
  for (const step of steps) {
    copy.add(roles(route, step));
    copy.add(stepSpeech(step, false));
    if (step.kind === "say" || step.kind === "plan") copy.add(stepSpeech(step, true));
    const options = "options" in step ? step.options : "contacts" in step ? step.contacts : [];
    for (const option of [null, ...options]) {
      const picked = option && {option, label: option.label};
      const feedback = stepFeedback(step, picked, 0);
      const body = render(<StepBody step={step} picked={picked} feedback={feedback} draft={[]}
        revealed onDraft={noop} onNext={noop} onPick={noop} onReveal={noop} />);
      nodes(body).forEach(t => copy.add(t));
      if (!option && step.kind === "choice" && step.message) {
        nodes(render(<StepBody step={step} picked={null} draft={[]} revealed={false} phone={{}}
          onDraft={noop} onNext={noop} onPick={noop} onReveal={noop} />)).forEach(t => copy.add(t));
      }
      if (option) {
        copy.add(stepSpeech(step, false, feedback, option.consequence).slice(stepSpeech(step, false).length).trim());
        for (const misses of [2,3]) copy.add(stepFeedback(step, picked, misses)!);
      }
    }
    if (step.kind === "sort") step.messages.forEach((m,i) => copy.add(`Try message ${i+1} again. ${m.why}`));
  }
  return [...copy].filter(Boolean);
}

export async function courseCopy() {
  return Promise.all(COURSE_SESSIONS.map(async ({number, id, href}) => {
    const params = Promise.resolve({session:id});
    const player = render(number === 1 ? First() : await Player({params}));
    const paper = render(number === 1 ? FirstPaper() : await Paper({params}));
    const digest = createHash("sha256").update(JSON.stringify([player,paper].map(html =>
      nodes(html.match(/<main[^>]*>([\s\S]*?)<\/main>/)![1]))));
    const routes: Route[] = JSON.parse(player.split('id="session-data" type="application/json">')[1].split("</script>")[0]);
    digest.update(JSON.stringify(routes));
    const source = number === 1 ? "session-01.ts" : `sessions/session-${String(number).padStart(2,"0")}.ts`;
    const shared = new Set<string>();
    const add = (word: string) => {
      if (!word || shared.has(word)) return false;
      shared.add(word);
      return true;
    };
    const byRoute = routes.map(route => {
      const json: string[] = [];
      JSON.stringify(route, (key,value) => {
        if (typeof value === "string" && !["id","kind","outcome","href"].includes(key)) json.push(value);
        return value;
      });
      const spoken = variants(route,route.steps);
      digest.update(JSON.stringify(spoken));
      return { route:route.id, json: [...new Set(json)], playerAndSpeech: spoken.filter(t => !json.includes(t)) };
    });
    byRoute.forEach(r => [...r.json,...r.playerAndSpeech].forEach(add));
    const other = [...(number === 1 ? SAMPLE.steps : []), ...mixedReview(number)?.cases ?? []];
    return {fingerprint:digest.digest("hex"), surfaces:[href, href + "/paper"], source:"components/course/"+source, byRoute,
      other: variants(SAMPLE,other).filter(add), player:nodes(player.match(/<main[^>]*>([\s\S]*?)<\/main>/)![1]).filter(add),
      paper:nodes(paper.match(/<main[^>]*>([\s\S]*?)<\/main>/)![1]).filter(add)};
  }));
}

export function baseScenes() {
  return [ROUTES,...Object.values(SESSION_ROUTES).slice(0,8).map(s => s.routes)].flatMap(rs =>
    rs.flatMap(r => r.steps.flatMap(s => (s.kind === "choice" ? s.options : s.kind === "contacts" ? s.contacts : [])
      .map(o => o.consequence!.join(" ")))));
}

// Record the full vocabulary once and only the additional core-only wording.
// Exact comparison still catches removals and changes on either surface.
export function bundleCopy(base: Awaited<ReturnType<typeof courseCopy>>, full: typeof base) {
  return full.map((session,i) => {
    const core = base[i];
    const diff = (a: string[], b: string[]) => a.filter(line => !b.includes(line));
    const coreOnly = core.byRoute.map((r,j) => ({
      route:r.route,
      json:diff(r.json,session.byRoute[j].json),
      playerAndSpeech:diff(r.playerAndSpeech, session.byRoute[j].playerAndSpeech),
    }));
    return {...session, coreFingerprint:core.fingerprint, coreOnly, corePlayer:diff(core.player,session.player),corePaper:diff(core.paper,session.paper),
      coreOther:diff(core.other,session.other)};
  });
}
