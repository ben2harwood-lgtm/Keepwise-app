import { Disclosure } from "./Disclosure";
import React from "react";
import { PrintSession } from "./PrintSession";
import { TELLS } from "./session-01";
import { PRACTICE, SAMPLE } from "./sample";
import { courseHints } from "./hints";
import type { MixedReview } from "./mixed-review";
import { CONSEQUENCE_HEADING, RETRY, SORT_ACTIONS, type Option, type Route, type Step } from "./types";
import { consequencesEnabled } from "./SessionData";
import styles from "./PaperSession.module.css";

/** Paper version of a course session (Team 8): the same step data as the player, rendered on the server. */
function choices(step: Step): Option[] {
  if (step.kind === "choice" || step.kind === "phrase") return step.options;
  if (step.kind === "contacts") return step.contacts;
  return [];
}

/** The right answer(s) with why, then the ones that need a rewind. Kept short: a long page costs blocking time. */
function answer(options: Option[]): string {
  const right = options.filter((o) => o.outcome === "next");
  const rewind = options.filter((o) => o.outcome === "retry").map((o) => `"${o.label}"`);
  const why = right.map((o) => `"${o.label}". ${o.feedback}`).join(" Also: ");
  return rewind.length ? `${why} Rewind if they chose ${rewind.join(" or ")}.` : why;
}

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const p = (text: string) => `<p>${esc(text)}</p>`;
const hintInstructions = "After two tries without a match, read just the clue. If they need another try after that, read the answer and explain why. Let them point to it.";

function stepHtml(step: Step): string {
  let out = `<li class="${styles.step}"><h3 class="${styles.h3}">${esc(step.kind === "read" && step.paperTitle ? step.paperTitle : step.title)}</h3>`;
  if (step.kind === "read" || step.kind === "end") out += step.body.map(p).join("");
  if (step.kind === "say") out += p(`${step.prompt} Then read the example in the answers.`);
  if (step.kind === "plan") {
    out += p(`${step.prompt} Say each one aloud, then write it if you like. Write only what you are happy to keep on paper.`);
    out += `<ol>${step.routines.map(r => `<li>${esc(r.when)}, then I ______________________________</li>`).join("")}</ol>`;
  }
  if ("lead" in step && step.lead) out += p(step.lead);
  if (step.kind === "contacts" && step.known) out += `<p class="${styles.known}">${esc(step.known)}</p>`;
  if (step.kind === "phrase") out += p("Point to the words or circle them.");
  if (step.kind === "order") {
    out += p("Point to the steps in order or number the boxes.");
    out += `<ul class="${styles.boxes}">${step.items.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;
  }
  if (step.kind === "sort") {
    out += p("Point to or circle one action for each message.");
    out += step.messages.map((m, i) => p(`${i + 1}. ${m.text}`) + p(SORT_ACTIONS.join(" / "))).join("");
  }
  if (step.kind === "choice" && step.message) {
    out += `<blockquote class="${styles.message}"><span class="${styles.from}">${esc(step.message.from)} (made up)</span>${esc(step.message.text)}</blockquote>`;
  }
  if ((step.kind === "read" || step.kind === "choice") && step.cards) {
    out += step.cards.map((c) => `<blockquote class="${styles.message}"><span class="${styles.from}">${esc(c.from)} (made up)</span>${esc(c.text)}</blockquote>`).join("");
  }
  const list = choices(step);
  if (list.length) out += `<ul class="${styles.boxes}">${list.map((o) => `<li>${esc(o.label)}</li>`).join("")}</ul>`;
  return `${out}</li>`;
}

function answerHtml(step: Step, showScenes: boolean): string {
  if (step.kind === "order") {
    return `<li><strong>${esc(step.title)}</strong><ol>${step.answer.map(item => `<li>${esc(item)}</li>`).join("")}</ol>${p(step.feedback)}</li>`;
  }
  if (step.kind === "sort") {
    return `<li><strong>${esc(step.title)}</strong>${step.messages.map((m, i) => p(`${i + 1}. ${m.action}. ${m.why}`)).join("")}</li>`;
  }
  if (step.kind === "choice" || step.kind === "contacts" || step.kind === "phrase") {
    if (step.kind === "choice" && step.printRepairs) {
      const repairs = step.options.map(option => {
        const action = option.outcome === "next" ? "Continue" : option.outcome === "stay" ? "Think again" : "Rewind and try again";
        return p(`“${option.label}” ${action}. ${option.feedback}`);
      });
      return `<li><strong>${esc(step.title)}</strong>${repairs.join("")}</li>`;
    }
    const options = choices(step);
    const after = step.kind === "contacts" ? (step.after ?? []).map(p).join("") : "";
    const followUp = "followUp" in step && step.followUp ? p(step.followUp) : "";
    const clue = "hints" in step && step.hints?.[0] ? p(step.hints[0]) : "";
    const reason = "answerReason" in step && step.answerReason ? p(step.answerReason) : "";
    if (showScenes && options.some(o => o.consequence)) {
      const entries = options.map(option => {
        const scene = option.consequence ? p(CONSEQUENCE_HEADING) + option.consequence.map(p).join("") : "";
        const next = option.outcome === "next" ? reason + after + p("Continue") : p("Rewind and try again");
        return `<li class="${styles.scene}"><strong>${esc(option.label)}</strong>${scene}${p(option.feedback)}${next}</li>`;
      });
      return `<li><strong>${esc(step.title)}</strong>${clue}<ul>${entries.join("")}</ul>${followUp}</li>`;
    }
    return `<li><strong>${esc(step.title)}:</strong> ${clue}${esc(answer(options))}${reason}${after}${followUp}</li>`;
  }
  if (step.kind === "say") return `<li><strong>${esc(step.title)}</strong>${step.example.map(p).join("")}</li>`;
  if (step.kind === "plan") return `<li><strong>${esc(step.title)}</strong><ol>${step.routines.map(r => `<li>${esc(r.when)}, then I ${esc(r.example)}</li>`).join("")}</ol></li>`;
  return "";
}

function PaperChoices({ title, steps }: { title: string; steps: Step[] }) {
  return (
    <>
      <p>Cover the next step until you’ve both chosen. Keep the adult key separate.</p>
      <ol className={styles.steps} dangerouslySetInnerHTML={{ __html: steps.map(stepHtml).join("") }} />
      <details className={styles.answers}>
        <summary className={styles.summary}>Answers for the adult · {title}</summary>
        {steps.some(step => "hints" in step && step.hints?.length) && <p>{hintInstructions}</p>}
        {steps.map((step) => choices(step).length > 0 && (
          <section key={step.title}>
            <h3 className={styles.h3}>{step.title}</h3>
            {"hints" in step && step.hints?.[0] && <p>{step.hints[0]}</p>}
            {choices(step).map((option) => (
              <p key={option.label}><strong>{option.label}</strong> · {option.feedback}
                {option.outcome === "next" && "answerReason" in step && step.answerReason && <> {step.answerReason}</>}
              </p>
            ))}
          </section>
        ))}
      </details>
    </>
  );
}

function PaperSample() {
  return (
    <details id="sample" className={styles.block}>
      <summary className={styles.summary}><h2 className={styles.h2}>{SAMPLE.name}</h2></summary>
      <p>{PRACTICE} {SAMPLE.how}</p>
      <PaperChoices title={SAMPLE.name} steps={SAMPLE.steps} />
    </details>
  );
}

function routeHtml(route: Route): string {
  const showScenes = consequencesEnabled() && route.steps.some(step => choices(step).some(o => o.consequence));
  const foldKey = showScenes || route.separateKey || route.steps.some(step => step.kind === "phrase" || step.kind === "order" || step.kind === "sort");
  const title = esc(`Answers for the adult: ${route.name}`);
  const answers = `${courseHints ? p(hintInstructions) : ""}<ol>${route.steps.map(step => answerHtml(step, showScenes)).join("")}</ol>
${p(`\u201cRewind\u201d is never a telling-off: say \u201c${RETRY}\u201d`)}`;
  const key = foldKey
    ? `<details class="${styles.answers}"><summary class="${styles.summary}">${title}</summary>${answers}</details>`
    : `<div class="${styles.answers}"><h3 class="${styles.h3}">${title}</h3>${answers}</div>`;
  return `<details class="${styles.block}" id="route-${route.id}"><summary class="${styles.summary}"><h2 class="${styles.h2}">${esc(`${route.name}: ${route.ages.toLowerCase()}`)}</h2></summary>
<p class="${styles.how}">${esc(route.how)}</p>
<ol class="${styles.steps}">${route.steps.map(stepHtml).join("")}</ol>
${key}
</details>`;
}

export function PaperSession({
  number,
  title,
  routes,
  review,
  tells = false,
  children,
}: {
  number: number;
  title: string;
  routes: readonly Route[];
  review?: MixedReview;
  tells?: boolean;
  children?: React.ReactNode;
}) {
  const separateKeys = routes.some(route => route.separateKey);
  return (
        <div className="narrow">
          <header className={styles.head}>
            <p className={styles.kicker}>Session {number} of 10 · paper version</p>
            <h1 className={styles.title}>{title}, on paper</h1>
            <p className={styles.lede}>
              Every case from all three routes. Open your route, cover the next step and let the youngest player decide first.{" "}
              {separateKeys
                ? "Adult, keep the answer key separate. After each choice, check that step in the key. Give the player time to try again if needed. Ask any follow-up question once they finish the check."
                : "Then check the answers at the end of the route."}{" "}
              Printing includes all three routes{children ? " and the extras at the end" : ""}.
            </p>
            <div className={styles.noPrint}>
              <PrintSession separateKeys={separateKeys} />
            </div>
          </header>

          <section className={styles.before} aria-labelledby="before-title">
            <h2 id="before-title" className={styles.h2}>Before you start</h2>
            <p>Any of you can skip a case or stop at any time, without saying why. Every message here is made up.</p>
            <p>{PRACTICE} You can read silently, point and think through any spoken lines.</p>
            <p>
              <Disclosure numberClass={styles.nowrap} />
            </p>
          </section>

          {number === 1 && <PaperSample />}

          {/*
            The routes are long and fully static, so they go in as escaped HTML (React skips hydrating them), and
            each starts closed: laying out all three at once cost more than the gate's 200 ms blocking budget.
            PrintSession opens them all before printing.
          */}
          <div dangerouslySetInnerHTML={{ __html: routes.map(routeHtml).join("") }} />

          {review && (
            <details id="mixed-review" className={styles.block}>
              <summary className={styles.summary}><h2 className={styles.h2}>{review.title}</h2></summary>
              <PaperChoices title={review.title} steps={review.cases} />
            </details>
          )}

          {tells ? (
            <details className={styles.block}>
              <summary className={styles.summary}>After the cases</summary>
              <h2 className={styles.h2}>Four things to look out for</h2>
              <ul className={styles.tells}>
                {TELLS.map((tell) => (
                  <li key={tell.name}>
                    <strong>{tell.name}:</strong> {tell.note}
                  </li>
                ))}
              </ul>
              {children}
            </details>
          ) : children}
        </div>
  );
}
