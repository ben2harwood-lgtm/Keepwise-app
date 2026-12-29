import { Disclosure, StartLine } from "./Disclosure";
import { HelpStrip } from "./help";
import React from "react";
import { PrintSession } from "./PrintSession";
import { TELLS } from "./session-01";
import { PRACTICE, SAMPLE } from "./sample";
import { courseHints } from "./hints";
import type { MixedReview } from "./mixed-review";
import { CONSEQUENCE_HEADING, REAL_HEADING, madeUpLabel, RETRY, SORT_ACTIONS, type Option, type Route, type Step } from "./types";
import { consequencesEnabled } from "./SessionData";
import styles from "./PaperSession.module.css";
import { dialHtml } from "../safety/Dial";

/** Paper version of a course session (Team 8): the same step data as the player, rendered on the server. */
function choices(step: Step): Option[] {
  if (step.kind === "choice" || step.kind === "phrase") return step.options;
  if (step.kind === "contacts") return step.contacts;
  return [];
}

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
/** A paragraph whose full phone numbers dial, as everywhere else on the site. */
const p = (text: string) => `<p>${dialHtml(esc(text))}</p>`;
export const KEY_NOTE = "Adult, keep this separate answer sheet covered until the first choice. Read the matching feedback. Each numbered item or heading matches the same number or heading on the question sheet. Where the question sheet says “Adult: read the matching step in the adult key now”, read that teaching point aloud before the next case. They can point, pass, ask for an example, try again or stop.";
export const READ_FROM_KEY = "Adult: read the matching step in the adult key now. You can point, pass, ask for an example or stop.";
export const PAUSE_HERE = "Pause here";
export const TRICKY_PROMPT = "Adult, after a tricky choice, say: “That was a tricky choice. What changed? You can point, try again, ask for an example or stop.”";
export const READ_TOGETHER = "Read this together before the next case:";
export const FINE_NOTE = "This also works. Invite them to say or point to what mattered. They can keep their reason private or pass. Then carry on.";
const hintInstructions = "After two tries without a match, read just the clue. If they need another try after that, read the answer and explain why. Let them point to it.";

function stepHtml(step: Step): string {
  // The child worksheet keeps questions, evidence cards, the break and blank routines.
  // End steps print: they carry the rule and the recovery steps, not answers (Astra advice review, finding 1).
  const guidance = step.kind === "read" && !step.cards && !step.paperTitle;
  // Guidance steps can give the next answer away, so the question sheet points to the numbered answer sheet, which
  // carries the full teaching point at the same number (Astra advice review round 4, blocker 5).
  // On screen the guidance shows in place; on paper it is replaced by a pointer to the same number in the key.
  const heading = `<h3 class="${styles.h3}">${esc(step.kind === "read" && step.paperTitle ? step.paperTitle : step.title)}</h3>`;
  const pointer = guidance ? `<li class="${styles.step} ${styles.printOnly}"><h3 class="${styles.h3}">${PAUSE_HERE}</h3>${p(READ_FROM_KEY)}</li>` : "";
  let out = `${pointer}<li class="${styles.step}${guidance ? " " + styles.noPrint : ""}">${heading}`;
  if (step.kind === "read" || step.kind === "end") out += step.body.map(p).join("");
  if (step.kind === "say") out += p(`${step.prompt} You can pass or ask for an example.`);
  if (step.kind === "plan") {
    out += p(step.prompt);
    out += `<ol>${step.routines.map(r => `<li>${esc(r.when)}, then I ______________________________</li>`).join("")}</ol>`;
  }
  if ("lead" in step && step.lead) out += p(step.lead);
  if (step.kind === "contacts" && step.known) out += `<p class="${styles.known}">${esc(step.known)}</p>`;
  if (step.kind === "phrase") out += p(`Made up: ${step.whole}`) + p("Point to the words or circle them.");
  if (step.kind === "order") {
    out += p("Point to the steps in order or number the boxes.");
    out += `<ul class="${styles.boxes}">${step.items.map(item => `<li>${esc(item)}</li>`).join("")}</ul>`;
  }
  if (step.kind === "sort") {
    out += p("Point to or circle one action for each message.");
    out += step.messages.map((m, i) => p(`${i + 1}. ${m.text}`) + p(SORT_ACTIONS.join(" / "))).join("");
  }
  if (step.kind === "choice" && step.message) {
    out += `<blockquote class="${styles.message}"><span class="${styles.from}">${esc(madeUpLabel(step.message.from))}</span>${esc(step.message.text)}</blockquote>`;
  }
  if ((step.kind === "read" || step.kind === "choice") && step.cards) {
    out += step.cards.map((c) => `<blockquote class="${styles.message}"><span class="${styles.from}">${esc(madeUpLabel(c.from))}</span>${esc(c.text)}</blockquote>`).join("");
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
    return `<li><strong>${esc(step.title)}</strong>${step.messages.map((m, i) => p(`${i + 1}. ${m.action.replace(/\.$/, "")}. ${m.why}`)).join("")}</li>`;
  }
  if (step.kind === "choice" || step.kind === "contacts" || step.kind === "phrase") {
    const options = choices(step);
    const after = step.kind === "contacts" ? (step.after ?? []).map(p).join("") : "";
    const followUp = "followUp" in step && step.followUp ? p(step.followUp) : "";
    const clue = "hints" in step && step.hints?.[0] ? p(step.hints[0]) : "";
    const reason = "answerReason" in step && step.answerReason ? p(step.answerReason) : "";
    const entries = options.map(option => {
      const scene = showScenes && option.consequence ? p(CONSEQUENCE_HEADING) + option.consequence.map(p).join("") : "";
      const next = option.outcome === "next" ? reason + after + p("Continue")
        : option.outcome === "fine" ? p(FINE_NOTE) + reason + after + p("Continue")
        : p("Rewind and try again");
      const repair = option.repair ? p(`${REAL_HEADING}: ${option.repair}`) : "";
      return `<li class="${styles.scene}"><strong>${esc(option.label)}</strong>${repair}${scene}${p(option.feedback)}${next}</li>`;
    });
    return `<li><strong>${esc(step.title)}</strong>${clue}<ul>${entries.join("")}</ul>${followUp}</li>`;
  }
  if (step.kind === "say") return `<li><strong>${esc(step.title)}</strong>${step.clue ? p(step.clue) : ""}${step.example.map(p).join("")}</li>`;
  if (step.kind === "plan") return `<li><strong>${esc(step.title)}</strong><ol>${step.routines.map(r => `<li>${esc(r.when)}, then I ${esc(r.example)}</li>`).join("")}</ol></li>`;
  if (step.kind === "read" && !step.cards && !step.paperTitle) return `<li><strong>${esc(step.title)}</strong>${p(READ_TOGETHER)}${step.body.map(p).join("")}</li>`;
  return `<li><strong>${esc(step.kind === "read" && step.paperTitle ? step.paperTitle : step.title)}</strong></li>`;
}

function PaperChoices({ title, steps }: { title: string; steps: Step[] }) {
  return (
    <>
      <p className={styles.noPrint}>Cover the next step until you’ve both chosen. Keep the adult key separate.</p>
      <ol className={styles.steps} dangerouslySetInnerHTML={{ __html: steps.map(stepHtml).join("") }} />
      <details className={styles.answers}>
        <summary className={styles.summary}>Answers for the adult · {title}</summary>
        <p>{KEY_NOTE}</p>
        {steps.some(step => "hints" in step && step.hints?.length) && <p>{hintInstructions}</p>}
        {steps.map((step) => choices(step).length > 0 && (
          <section key={step.title}>
            <h3 className={styles.h3}>{step.title}</h3>
            {"hints" in step && step.hints?.[0] && <p>{step.hints[0]}</p>}
            {choices(step).map((option) => (
              <p key={option.label}><strong>{option.label}</strong> · {option.repair && <>{REAL_HEADING}: {option.repair} </>}{option.feedback}
                {option.outcome === "fine" && <> {FINE_NOTE}</>}
                {(option.outcome === "next" || option.outcome === "fine") && "answerReason" in step && step.answerReason && <> {step.answerReason}</>}
                {" "}{option.outcome === "retry" || option.outcome === "stay" ? "Try again." : "Continue."}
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
    <details id="sample" className={styles.block} open>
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
  const answers = `${p(KEY_NOTE)}${courseHints ? p(hintInstructions) : ""}<ol>${route.steps.map(step => answerHtml(step, showScenes)).join("")}</ol>
${p(`\u201cRewind\u201d is never a telling-off: say \u201c${RETRY}\u201d`)}`;
  const key = foldKey
    ? `<details class="${styles.answers}"><summary class="${styles.summary}">${title}</summary>${answers}</details>`
    : `<div class="${styles.answers}"><h3 class="${styles.h3}">${title}</h3>${answers}</div>`;
  // The route stays closed until opened, so its clues don't show before the cases. Its how-to line sits under the heading
  // in the summary, so the heading is never left with nothing after it (rehearsal 2).
  return `<details class="${styles.block}" id="route-${route.id}"><summary class="${styles.summary}"><h2 class="${styles.h2}">${esc(`${route.name}: ${route.ages.toLowerCase()}`)}</h2>
<span class="${styles.how} ${styles.noPrint}">${esc(route.how)}</span></summary>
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
  later,
}: {
  number: number;
  title: string;
  routes: readonly Route[];
  review?: MixedReview;
  tells?: boolean;
  children?: React.ReactNode;
  /** The reserved seven-day case, outside every other section. */
  later?: React.ReactNode;
}) {
  const separateKeys = routes.some(route => route.separateKey);
  return (
        <div className="narrow">
          <header className={styles.head}>
            <p><a href="#help-now">Help now: something real has happened</a></p>
            <p className={styles.kicker}>Session {number} of 10 · paper version</p>
            <h1 className={styles.title}>{title}, on paper</h1>
            <p className={[styles.lede, styles.noPrint].join(" ")}>
              Every case from all three routes. Open your route, cover the next step and let the youngest player decide first.{" "}
              {separateKeys
                ? "Adult, keep the answer key separate. After each choice, check that step in the key. Give the player time to try again if needed. Ask any follow-up question once they finish the check."
                : "When the sheet says ‘Pause here’, read the matching step in the adult key now."}{" "}
              Print the questions, and print the adult answer sheet separately if you have no second screen. A saved or printed copy may be visible to others. Check where you save it and collect your printout.
            </p>
            <div className={styles.noPrint}>
              <PrintSession separateKeys={separateKeys} />
            </div>
          </header>

          <section className={[styles.before, styles.noPrint].join(" ")} aria-labelledby="before-title">
            <h2 id="before-title" className={styles.h2}>Before you start</h2>
            <StartLine />
            <p>Listen for what changed, why it matters and what they would do next.</p>
            <p>Any of you can skip a case or stop at any time, without saying why. Every message here is made up. If they get stuck, ask what changed. Offer to show one example, take a break or stop.</p>
            <p>{PRACTICE} You can read silently, point and think through any spoken lines.</p>
            <Disclosure numberClass={styles.nowrap} />
          </section>

          <p>You can stop, skip, point, speak, think or pass. All cases are pretend.</p>
          <p>{TRICKY_PROMPT}</p>
          <HelpStrip id="help-now" className={styles.help} headingClass={styles.h2} />
          {number === 1 && <PaperSample />}

          {/*
            The routes are long and fully static, so they go in as escaped HTML (React skips hydrating them), and
            each starts closed: laying out all three at once cost more than the gate's 200 ms blocking budget.
            PrintSession opens them all before printing.
          */}
          <div dangerouslySetInnerHTML={{ __html: routes.map(routeHtml).join("") }} />

          {review && (
            <details id="mixed-review" className={styles.block} open>
              <summary className={styles.summary}><h2 className={styles.h2}>{review.title}</h2></summary>
              <PaperChoices title={review.title} steps={review.cases} />
            </details>
          )}

          {tells ? (
            <details className={styles.block}>
              <summary className={[styles.summary, styles.noPrint].join(" ")}>After the cases</summary>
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
          {later}
        </div>
  );
}
