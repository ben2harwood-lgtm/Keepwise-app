import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../../../components/SiteHeader";
import { SiteFooter } from "../../../../components/SiteFooter";
import { PrintSession } from "../../../../components/course/PrintSession";
import { ROUTES, TELLS, type Option, type Route, type Step } from "../../../../components/course/session-01";
import styles from "../../../../components/course/PaperSession.module.css";

export const metadata: Metadata = {
  title: "The voice and the ask: paper version",
  description:
    "The whole free family session on paper: every case in all three age routes, answers for the adult, and a blank callback card to fill in by hand.",
};

/** Paper version of session 1 (Team 8): the same step data as the player, rendered on the server, no script needed. */
function choices(step: Step): Option[] {
  if (step.kind === "choice") return step.options;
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

function stepHtml(step: Step): string {
  let out = `<li class="${styles.step}"><h3 class="${styles.h3}">${esc(step.title)}</h3>`;
  if (step.kind === "read" || step.kind === "end") out += step.body.map(p).join("");
  if (step.kind === "say") out += p(`${step.prompt} Then read the example in the answers.`);
  if ((step.kind === "choice" || step.kind === "contacts") && step.lead) out += p(step.lead);
  if (step.kind === "choice" && step.message) {
    out += `<blockquote class="${styles.message}"><span class="${styles.from}">Made-up message from ${esc(step.message.from)}</span>${esc(step.message.text)}</blockquote>`;
  }
  const list = choices(step);
  if (list.length) out += `<ul class="${styles.boxes}">${list.map((o) => `<li>${esc(o.label)}</li>`).join("")}</ul>`;
  return `${out}</li>`;
}

function answerHtml(step: Step): string {
  if (step.kind === "choice" || step.kind === "contacts") {
    const after = step.kind === "contacts" ? (step.after ?? []).map(p).join("") : "";
    return `<li><strong>${esc(step.title)}:</strong> ${esc(answer(choices(step)))}${after}</li>`;
  }
  if (step.kind === "say") return `<li><strong>${esc(step.title)}</strong>${step.example.map(p).join("")}</li>`;
  return "";
}

function routeHtml(route: Route): string {
  return `<details class="${styles.block}" id="route-${route.id}"><summary class="${styles.summary}"><h2 class="${styles.h2}">${esc(`${route.name}: ${route.ages.toLowerCase()}`)}</h2></summary>
<p class="${styles.how}">${esc(route.how)}</p>
<ol class="${styles.steps}">${route.steps.map(stepHtml).join("")}</ol>
<div class="${styles.answers}"><h3 class="${styles.h3}">${esc(`Answers for the adult: ${route.name}`)}</h3>
<ol>${route.steps.map(answerHtml).join("")}</ol>
${p("\u201cRewind\u201d is never a telling-off: say \u201cThat's what the message wanted. Let's rewind and try the check.\u201d")}</div>
</details>`;
}

export default function PaperSessionPage() {
  return (
    <>
      <SiteHeader />
      <main className={`${styles.page} kw-backdrop`}>
        <div className="narrow">
          <header className={styles.head}>
            <p className={styles.kicker}>Free · session 1 of 10 · paper version</p>
            <h1 className={styles.title}>The voice and the ask, on paper</h1>
            <p className={styles.lede}>
              Every case from all three routes. Open your route, read it aloud together, decide first, then check the answers at the end of the route. Printing includes all three routes and the blank card.
            </p>
            <div className={styles.noPrint}>
              <PrintSession />
            </div>
          </header>

          <section className={styles.before} aria-labelledby="before-title">
            <h2 id="before-title" className={styles.h2}>Before you start</h2>
            <p>Any of you can skip a case or stop at any time, without saying why. Every message here is made up.</p>
            <p>
              If a child tells you about something real, say: &ldquo;Thank you for telling me. We can stop. Let&apos;s find someone who can help.&rdquo; Children can call Childline free on <span className={styles.nowrap}>0800 1111</span>. If someone is in danger now, <a href="/emergency">see what to do now</a>.
            </p>
          </section>

          <section className={styles.block} aria-labelledby="tells">
            <h2 id="tells" className={styles.h2}>Four things to look out for</h2>
            <ul className={styles.tells}>
              {TELLS.map((tell) => (
                <li key={tell.name}>
                  <strong>{tell.name}:</strong> {tell.note}
                </li>
              ))}
            </ul>
          </section>

          {/*
            The routes are long and fully static, so they go in as escaped HTML (React skips hydrating them), and
            each starts closed: laying out all three at once cost more than the gate's 200 ms blocking budget.
            PrintSession opens them all before printing.
          */}
          <div dangerouslySetInnerHTML={{ __html: ROUTES.map(routeHtml).join("") }} />

          <section id="card" className={styles.block} aria-labelledby="card-title">
            <h2 id="card-title" className={styles.h2}>Blank callback card</h2>
            <p className={styles.noPrint}>Cut it out and fill it in by hand. Leave the check word off: say it out loud instead.</p>
            <div className={styles.card}>
              <p className={styles.cardRule}>If a message or call asks for money, a code, a password or a picture: pause, and call back on a number we already have.</p>
              <p className={styles.cardRule}>We can check even if someone gets cross.</p>
              <p className={styles.line}>Name ____________________ Number ____________________</p>
              <p className={styles.line}>Name ____________________ Number ____________________</p>
              <p className={styles.line}>Name ____________________ Number ____________________</p>
            </div>
          </section>


        </div>
      </main>
      <SiteFooter />
    </>
  );
}
