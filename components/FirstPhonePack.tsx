"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PairingNote } from "./FirstPhonePlan";
import {
  CONVERSATION_STAGES,
  NoAnswersYet,
  isTicked,
  makerOf,
  readSavedPlan,
  readSavedProgress,
  recheckFor,
  tickLine,
} from "./FirstPhoneWalkthrough";
import { formatDay, stepRequirement, type FactSet, type FirstPhonePlan as Plan, type PlanAppLine } from "../lib/first-phone/assemble";
import type { AgeBand } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import { progressFor, taskKey, todayLocal, type ChildNumber, type PhonePlans, type Progress } from "../lib/first-phone/progress";

/**
 * The printable pack (KW-A4). Built in this browser from the saved answers and ticks. It reads them and
 * writes nothing: the agreement boxes are for this printout only and are kept nowhere. Sends nothing.
 */

export const CHILD_LINES = [
  "If something on my phone worries or upsets me, I will tell you.",
  "We check new apps together before they go on.",
  "Downloads, spending and payment links are ask-first.",
  "If someone pressures me to keep a secret or move to a private chat, I will pause and tell you.",
  "My phone charges outside my bedroom overnight.",
];

export function appAgreementLine(app: PlanAppLine, ageBand: AgeBand): string {
  const youngest = Number(ageBand.split("-")[0]);
  if (app.minAge !== null && youngest < app.minAge) {
    return `${app.name}: minimum age ${app.minAge}. We’ll wait before deciding.`;
  }
  return `${app.name}: we set it up together and look at its privacy settings together.`;
}

export function adultLines({ finishedOn, recheck }: ReturnType<typeof recheckFor>): string[] {
  return [
    "You will not be in trouble for telling us about a problem, even if a rule was broken.",
    "We will explain every setting we turn on and why.",
    "Our phones charge outside bedrooms overnight too.",
    finishedOn
      ? `We will look at this agreement again together on ${recheck}.`
      : `We will look at this agreement again together. ${recheck}`,
  ];
}

export const RECHECK_LINE = "On this date, run each step's check again. Settings can change after a software update.";

/** The locked signpost, shown as written: a heading line, its list, then the closing line. */
export function SignpostBlock({ text }: { text: string }) {
  const bold = (line: string) =>
    line.split("**").map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
  const lines = text.split("\n");
  const first = lines.findIndex((line) => line.startsWith("- "));
  const last = lines.length - 1 - [...lines].reverse().findIndex((line) => line.startsWith("- "));
  return (
    <div className="pack-signpost" data-signpost>
      {lines.slice(0, first).map((line) => <p key={line}>{bold(line)}</p>)}
      <ul>
        {lines.slice(first, last + 1).map((line) => <li key={line}>{bold(line.slice(2))}</li>)}
      </ul>
      {lines.slice(last + 1).map((line) => <p key={line}>{bold(line)}</p>)}
    </div>
  );
}

function Box({ on }: { on: boolean }) {
  return <span className={`pack-box${on ? " is-on" : ""}`} aria-hidden="true">{on ? "✓" : ""}</span>;
}

export function FirstPhonePackView({
  plan,
  progress,
  child = 1,
  signpost,
  agreementTicks = {},
  onAgreementTick,
  onPrint,
}: {
  plan: Plan<Step>;
  progress: Progress;
  child?: ChildNumber;
  signpost: string;
  agreementTicks?: Record<string, boolean>;
  onAgreementTick?: (line: string, checked: boolean) => void;
  onPrint?: () => void;
}) {
  const review = recheckFor(plan, progress);
  const left = review.total - review.done;
  const childLines = [...CHILD_LINES, ...plan.apps.map((app) => appAgreementLine(app, plan.choices.ageBand))];
  const tickAgreement = onAgreementTick ?? (() => undefined);

  const agreementList = (lines: string[], side: string) => (
    <ul className="pack-agreement" data-agreement={side}>
      {lines.map((line, i) => {
        const id = `pack-${side}-${i}`;
        return (
          <li key={line}>
            <input
              id={id}
              type="checkbox"
              checked={agreementTicks[line] ?? (side === "adults" || CHILD_LINES.includes(line))}
              onChange={(e) => tickAgreement(line, e.target.checked)}
            />
            <label htmlFor={id}>{line}</label>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="pack" data-pack>
      <div className="pack-actions no-print">
        <button type="button" className="button button-primary" onClick={onPrint}>
          Print or save as PDF
        </button>
        <Link className="button button-secondary" href="/library/first-phone">
          Back to the set-up steps
        </Link>
        <p className="fine">
          This page is made on this device. Ticking or unticking a line changes this printout only. Nothing on this page is
          sent or kept.
        </p>
      </div>

      <section className="pack-section" data-pack-section="checklist">
        <h2 className="fp-heading">Your first-phone checklist for Child {child}</h2>
        <p className="fp-summary">{plan.summary}</p>
        <p><strong>{left} {left === 1 ? "step" : "steps"} left</strong> across set-up and conversations. Leave anything you’re unsure about unticked.</p>
        <PairingNote pairing={plan.pairing} maker={makerOf(plan)} />
        {plan.pairing.stepsNote && <p className="fp-note">{plan.pairing.stepsNote}</p>}
        <ol className="pack-checklist">
          {plan.steps.map((step) => {
            const key = taskKey("today", step.id);
            const ticked = isTicked(progress, key);
            const requirement = stepRequirement(plan.pairing, step.id);
            return (
              <li key={step.id} data-pack-step={step.id}>
                <Box on={ticked} />
                <div>
                  <strong>{step.title}</strong>
                  <p>{ticked ? tickLine(progress.completed[key]) : <strong>Still to do</strong>}</p>
                  {requirement ? (
                    <p data-conditional={step.id}>{requirement} See the limits above.</p>
                  ) : (
                    <p className="fine">{step.checkQuestion && "Check it worked: "}{step.check}</p>
                  )}
                  <p className="fine pack-url">Source: {step.source}</p>
                </div>
              </li>
            );
          })}
        </ol>
        {plan.apps.length > 0 && (
          <>
            <h3>Before you agree on apps</h3>
            <p>Check the conditions for your child’s age and account. Leave the app unticked if you’re unsure.</p>
            <ul className="fp-list">
              {plan.apps.map(app => (
                <li key={app.id}>
                  <strong>{app.name}</strong> {app.line} {app.conditions.join(" ")}
                  {app.notSaid && (
                    <p>{app.notSaid.text} <a href={app.notSaid.link.url} rel="noopener noreferrer">{app.notSaid.link.label}</a></p>
                  )}
                  <p className="fine pack-url">Source: {app.source}</p>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="fine">Sources last checked {formatDay(plan.lastChecked)}</p>
      </section>

      <section className="pack-section" data-pack-section="agreement">
        <h2 className="fp-heading">Our family agreement</h2>
        <h3>The child&apos;s side</h3>
        {agreementList(childLines, "child")}
        <h3>The adults&apos; side</h3>
        {agreementList(adultLines(review), "adults")}
        <div className="pack-signatures">
          <p>Signed (child): ____________________</p>
          <p>Signed (adult): ____________________</p>
          <p>Signed (adult): ____________________</p>
        </div>
      </section>

      <section className="pack-section" data-pack-section="openers">
        <h2 className="fp-heading">Conversation openers</h2>
        {CONVERSATION_STAGES.map((stage) => (
          <div key={stage.id}>
            <h3>{stage.tab}</h3>
            <ul className="fp-list">
              {stage.tasks.map((task) => {
                const key = taskKey(stage.id, task.id);
                return (
                  <li key={task.id}>
                    {isTicked(progress, key) ? tickLine(progress.completed[key]) : <strong>Still to do</strong>} · {task.title}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <section className="pack-section" data-pack-section="recheck">
        <h2 className="fp-heading">30-day re-check</h2>
        <p className="fp-summary">{review.recheck}</p>
        <p>{RECHECK_LINE}</p>
      </section>

      <section className="pack-section" data-pack-section="signpost">
        <h2 className="fp-heading">If something is happening now</h2>
        <SignpostBlock text={signpost} />
      </section>
    </div>
  );
}

export function FirstPhonePack({ facts, signpost }: { facts: FactSet<Step>; signpost: string }) {
  const [plan, setPlan] = useState<Plan<Step> | null>(null);
  const [plans, setPlans] = useState<PhonePlans | null>(null);
  const [agreementTicks, setAgreementTicks] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const current = readSavedPlan(facts, todayLocal());
    setPlan(current);
    try {
      setPlans(current && readSavedProgress(facts, current.choices.childPhone).plans);
    } catch {
      setPlans(null);
    }
    setReady(true);
  }, [facts]);

  if (!ready) {
    return (
      <p className="fp-summary" data-pack-waiting>
        Your pack is made on this device from your saved answers and ticks.
      </p>
    );
  }
  if (!plan) return <NoAnswersYet />;
  if (!plans) return <p role="alert">We couldn’t read your saved ticks. Your progress is unchanged.</p>;

  return (
    <FirstPhonePackView
      plan={plan}
      child={plans.child}
      progress={progressFor(plans, plan.choices.childPhone)}
      signpost={signpost}
      agreementTicks={agreementTicks}
      onAgreementTick={(line, checked) =>
        setAgreementTicks((current) => ({ ...current, [line]: checked }))}
      onPrint={() => window.print()}
    />
  );
}
