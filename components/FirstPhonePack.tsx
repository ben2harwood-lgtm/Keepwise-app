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
import { formatDay, type FactSet, type FirstPhonePlan as Plan, type PlanAppLine } from "../lib/first-phone/assemble";
import type { AgeBand } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import { progressFor, taskKey, todayLocal, type PhonePlans, type Progress } from "../lib/first-phone/progress";
import { checkMember } from "../lib/household/browser-privacy";
import { SLICE, readHouseholdMap, type StoredMap } from "../lib/household/state";
import { MAX_SLICES_CHARS, MEMBER_SLICES_KEY } from "../lib/member/state";
import { printPage } from "../lib/files/output";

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
  return `${app.name}: if we agree to use it, we set it up together and look at its privacy settings together.`;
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

export const RECHECK_LINE = "On this date, run the check again for each step that has one. Settings can change after a software update.";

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

/**
 * The number the household map gives the child this plan is for: the one child on the map in the plan's age band,
 * counted as the map counts (personLabel in lib/household/state.ts). Null when the map can't tell: no map, a single
 * child (the map then says "Your child"), no child of that age, or two of the same age. The pack then keeps the
 * number its ticks are saved under, as before.
 */
export function mapChildNumber(map: Pick<StoredMap, "people"> | null, ageBand: AgeBand): number | null {
  const children = map?.people.filter((p) => p.role === "child") ?? [];
  if (children.length < 2) return null;
  const matches = children.filter((p) => p.ageBand === ageBand);
  return matches.length === 1 ? children.indexOf(matches[0]) + 1 : null;
}

/** This browser's household map, read as the household page reads it. Null when there is none or it can't be read. */
function storedHouseholdMap(): StoredMap | null {
  try {
    checkMember();
    const raw = window.localStorage.getItem(MEMBER_SLICES_KEY);
    if (raw === null || raw.length > MAX_SLICES_CHARS) return null;
    const slices: unknown = JSON.parse(raw);
    const map = typeof slices === "object" && slices !== null ? (slices as Record<string, unknown>)[SLICE] : undefined;
    return map === undefined ? null : readHouseholdMap(map);
  } catch {
    return null;
  }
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
  child?: number;
  signpost: string;
  agreementTicks?: Record<string, boolean>;
  onAgreementTick?: (line: string, checked: boolean) => void;
  onPrint?: () => void;
}) {
  const review = recheckFor(plan, progress);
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
        <button type="button" className="button button-primary" data-kw-print onClick={onPrint}>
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
        <PairingNote pairing={plan.pairing} maker={makerOf(plan)} />
        <ol className="pack-checklist">
          {plan.steps.map((step) => {
            const key = taskKey("today", step.id);
            const ticked = isTicked(progress, key);
            return (
              <li key={step.id} data-pack-step={step.id}>
                <Box on={ticked} />
                <div>
                  <strong>{step.title}</strong>
                  <p>{ticked ? tickLine(progress.completed[key]) : ""}</p>
                  {!step.checkHidden && <p className="fine">{step.checkQuestion ? `Check it worked: ${step.check}` : step.check}</p>}
                  <p className="fine pack-url">Source: {step.source}</p>
                </div>
              </li>
            );
          })}
        </ol>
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
              {stage.tasks.map((task) => <li key={task.id}>{task.title}</li>)}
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
  const [onMap, setOnMap] = useState<number | null>(null);
  const [agreementTicks, setAgreementTicks] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const current = readSavedPlan(facts, todayLocal());
    setPlan(current);
    setOnMap(current && mapChildNumber(storedHouseholdMap(), current.choices.ageBand));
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
      child={onMap ?? plans.child}
      progress={progressFor(plans, plan.choices.childPhone)}
      signpost={signpost}
      agreementTicks={agreementTicks}
      onAgreementTick={(line, checked) =>
        setAgreementTicks((current) => ({ ...current, [line]: checked }))}
      onPrint={() => void printPage()}
    />
  );
}
