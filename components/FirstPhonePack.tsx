"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { PairingNote } from "./FirstPhonePlan";
import {
  CONVERSATION_STAGES,
  CannotRead,
  NoAnswersYet,
  allKeys,
  isTicked,
  makerOf,
  recheckFor,
  tickLine,
} from "./FirstPhoneWalkthrough";
import { formatDay, type FactSet, type FirstPhonePlan as Plan, type PlanAppLine } from "../lib/first-phone/assemble";
import { answersMark } from "../lib/first-phone/browser";
import { STORAGE_KEY, type AgeBand, type AppId } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import { selectionKey } from "../lib/household/concern";
import { EMPTY_PROGRESS, PROGRESS_KEY, progressFor, taskKey, todayLocal, type PhonePlans, type Progress } from "../lib/first-phone/progress";
import { answersBelong, mapChildNumber, readSavedPlan, readSavedProgress, storedHouseholdMap } from "../lib/member/first-phone";
import { MEMBER_SLICES_KEY } from "../lib/member/state";
import { printPage } from "../lib/files/output";

/**
 * The printable pack (KW-A4). Built in this browser from the saved answers and ticks. It reads them and
 * writes nothing: the agreement boxes are for this printout only and are kept nowhere. Sends nothing.
 */

export const CHILD_LINES = [
  "If something worries or upsets me, I can tell an adult I trust, at home or somewhere else, or call Childline free on 0800 1111.",
  "We check new apps together before they go on.",
  "Downloads, spending and payment links are ask-first.",
  "If someone pressures me to keep a secret or move to a private chat, I can stop and get help from someone I trust.",
  "We agree where my phone stays overnight, charged earlier and unplugged. I can still reach a phone if I need help.",
];

/** Makers that let a younger child in only through a parent: "minimum age 13" alone would be wrong for these. */
const YOUNGER_ONLY_IF: Partial<Record<AppId, string>> = {
  whatsapp: "under 13, only an account a parent manages, where WhatsApp offers one.",
  youtube: "under 13, only a version a parent has turned on.",
};
/** The one condition a family must not miss, from the maker's rule in lib/first-phone/facts.ts. */
const ALSO: Partial<Record<AppId, string>> = {
  youtube: "Under 18, YouTube asks for a parent’s permission.",
  minecraft: "Check the PEGI 7 rating, multiplayer and chat first.",
  roblox: "Under 18, Roblox’s UK terms say a parent or legal guardian creates the account with their child and accepts the terms.",
  fortnite: "Check the age rating of each game in it first.",
  discord: "Under 18, a parent has to agree to the terms.",
  chatgpt: "Under 18, OpenAI asks for a parent’s permission and for you to read the terms together.",
  gemini: "A supervised Google Account in the UK can’t use Gemini Apps.",
};

export function appAgreementLine(app: PlanAppLine, ageBand: AgeBand): string {
  const youngest = Number(ageBand.split("-")[0]);
  if (app.minAge !== null && youngest < app.minAge) {
    return `${app.name}: ${YOUNGER_ONLY_IF[app.id] ?? `minimum age ${app.minAge}.`} We’ll wait before deciding.`;
  }
  const line = `${app.name}: if we agree to use it, we set it up together and look at its privacy settings together.`;
  return ALSO[app.id] ? `${line} ${ALSO[app.id]}` : line;
}

export const AGREEMENT_NOTE = "These are suggested promises. Tick the ones you agree together and leave the rest. Signing is optional. A child can ask for help whatever is ticked or signed.";
export const APP_AGE_NOTE = "An account age does not mean an app suits your child.";
/** The apps the government says it expects the 2027 rules to cover (gov.uk, 7 December 2026). */
const EXPECTED_AT_16: AppId[] = ["youtube", "snapchat", "tiktok", "instagram", "discord"];
export const AGE_16_NOTE = "Checked in December 2026: the UK government plans a minimum age of 16 for some social media from 26 May 2027. Ofcom plans to publish a list of larger services in May 2027. Other services may be covered too. Check the latest rules before opening an account.";

export function adultLines({ finishedOn, recheck }: ReturnType<typeof recheckFor>): string[] {
  return [
    "You can come to us, another adult you trust or Childline. You will not be in trouble for asking for help, even if a rule was broken.",
    "We will explain every setting we turn on and why.",
    "We charge our own phones earlier and unplug them before bed too, where we can.",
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
  onSavedTicks,
}: {
  plan: Plan<Step>;
  progress: Progress;
  /** Null when the saved ticks can't be read, so no child can be named. */
  child?: number | null;
  signpost: string;
  agreementTicks?: Record<string, boolean>;
  onAgreementTick?: (line: string, checked: boolean) => void;
  onPrint?: () => void;
  /** Only while an unticked pack is open. */
  onSavedTicks?: () => void;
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
              checked={agreementTicks[line] ?? false}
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
        {onSavedTicks && <button type="button" className="button button-secondary" onClick={onSavedTicks}>Go back to your saved ticks</button>}
        <p className="fine">
          {onSavedTicks ? "This pack uses your saved answers without your saved ticks." : "This pack uses the answers and ticks saved in this browser."} Changes to the agreement boxes last only while this
          page is open. Other people may see a printed copy or PDF, so keep it somewhere private.
        </p>
      </div>

      <section className="pack-section" data-pack-section="checklist">
        <h2 className="fp-heading">Your first-phone checklist{child === null ? "" : ` for Child ${child}`}</h2>
        {child === null && <p>We couldn’t read your saved ticks, so none are shown here.</p>}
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
        <p className="fine">{AGREEMENT_NOTE}</p>
        <h3>The child&apos;s side</h3>
        {agreementList(childLines, "child")}
        {plan.apps.length > 0 && <p className="fine">{APP_AGE_NOTE}</p>}
        {plan.apps.some((app) => EXPECTED_AT_16.includes(app.id)) && <p className="fine">{AGE_16_NOTE}</p>}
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

/** Everything a pack is made from, read again each time so an open page can't print an older version. */
interface Loaded {
  plan: Plan<Step> | null;
  plans: PhonePlans | null;
  /** False until an adult has said that the answers are for the child whose ticks are open. */
  belong: boolean;
  onMap: number | null;
  /** Which household map it was made with. Another map ends a check and the ticked promises (Astra roll-83 Q01 J01-1). */
  map: string;
  /** Which saved answers and ticks it was made with. New ones end them too, even with the same words (roll-102 Q03 J01-3). */
  records: string;
  unreadable: "answers" | "ticks" | null;
}

export function readPack(facts: FactSet<Step>): Loaded {
  const loaded: Loaded = { plan: null, plans: null, belong: false, onMap: null, map: "", records: "", unreadable: "answers" };
  try {
    loaded.plan = readSavedPlan(facts, todayLocal());
    loaded.unreadable = "ticks";
    if (loaded.plan) {
      const map = storedHouseholdMap();
      loaded.map = selectionKey(map ?? undefined);
      loaded.onMap = mapChildNumber(map, loaded.plan.choices.ageBand);
      const { plans, known } = readSavedProgress(allKeys(facts), loaded.plan.choices.childPhone);
      loaded.belong = answersBelong(plans, loaded.plan.choices);
      loaded.plans = plans;
      loaded.records = JSON.stringify([answersMark(), known]);
    }
    loaded.unreadable = null;
  } catch { /* unreadable says which record it was */ }
  return loaded;
}

/**
 * Before a pack can name a child (Astra B16 J01-9, R38 J01-1). Without onPrint, nobody has said whose answers these are,
 * and only the set-up steps can settle that. With it, they have, but the household map numbers a child of this age
 * differently, so the adult looks once more.
 */
export function CheckChild({ child, onMap, onPrint }: { child: number; onMap: number | null; onPrint?: () => void }) {
  return (
    <div role="alert" data-choose-child>
      {onPrint
        ? <p>These answers and ticks are for Child {child}. Your household map has a child of this age as Child {onMap}. Check which child this pack is for before printing.</p>
        : <p>These answers may be for a different child from the saved ticks. On your set-up steps, choose which child the answers are for. Then come back to print the pack.</p>}
      {onPrint && <button type="button" className="button button-secondary" onClick={onPrint}>It’s for Child {child}</button>}{" "}
      <Link className="button button-secondary" href="/library/first-phone">Choose the child on your set-up steps</Link>
    </div>
  );
}

export function FirstPhonePack({ facts, signpost }: { facts: FactSet<Step>; signpost: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [checked, setChecked] = useState<string | null>(null);
  const [blank, setBlank] = useState(false);
  const [agreement, setAgreement] = useState<{ for: string; ticks: Record<string, boolean> }>({ for: "", ticks: {} });
  const shown = useRef<HTMLDivElement>(null);

  const load = useCallback(() => setLoaded(readPack(facts)), [facts]);

  useEffect(() => {
    load();
    const changed = (event: StorageEvent) => {
      if (event.key === null || [STORAGE_KEY, PROGRESS_KEY, MEMBER_SLICES_KEY].includes(event.key)) load();
    };
    // The browser's own print command takes no press of our button, so the page is brought up to date first.
    const beforePrint = () => flushSync(load);
    window.addEventListener("storage", changed);
    window.addEventListener("focus", load);
    window.addEventListener("beforeprint", beforePrint);
    return () => {
      window.removeEventListener("storage", changed);
      window.removeEventListener("focus", load);
      window.removeEventListener("beforeprint", beforePrint);
    };
  }, [load]);

  if (!loaded) {
    return (
      <p className="fp-summary" data-pack-waiting>
        Your pack is made on this device from your saved answers and ticks.
      </p>
    );
  }
  const { plan, onMap, belong, unreadable } = loaded;
  // An unticked pack stays unticked, even if the saved ticks can be read again when it prints.
  const plans = blank ? null : loaded.plans;
  // Everything the pack is made from. A choice or a ticked promise ends when any of it changes, or when it goes.
  const from = plan && !unreadable || blank ? JSON.stringify([plans?.child ?? null, plan?.choices ?? null, loaded.map, loaded.records]) : "";
  // Cleared, not hidden: they never come back when the answers do.
  if (agreement.for !== from) setAgreement({ for: from, ticks: {} });
  if (checked !== null && checked !== `${from} ${onMap}`) setChecked(null);
  if (unreadable === "answers" || (unreadable === "ticks" && !blank)) {
    return <CannotRead what={unreadable} onRetry={load} blankLabel="Open an unticked pack"
      onBlank={unreadable === "ticks" ? () => setBlank(true) : undefined} />;
  }
  if (!plan) return <NoAnswersYet />;

  if (plans && !belong) return <CheckChild child={plans.child} onMap={onMap} />;
  if (plans && onMap !== null && onMap !== plans.child && checked !== `${from} ${onMap}`) {
    return <CheckChild child={plans.child} onMap={onMap} onPrint={() => setChecked(`${from} ${onMap}`)} />;
  }

  return (
    <div ref={shown}>
      <FirstPhonePackView
        plan={plan}
        child={plans?.child ?? null}
        progress={plans ? progressFor(plans, plan.choices.childPhone) : EMPTY_PROGRESS}
        signpost={signpost}
        agreementTicks={agreement.for === from ? agreement.ticks : {}}
        onAgreementTick={(line, on) =>
          setAgreement((now) => ({ for: from, ticks: { ...(now.for === from && now.ticks), [line]: on } }))}
        onSavedTicks={blank ? () => { setBlank(false); load(); } : undefined}
        onPrint={() => {
          flushSync(load);
          // The pack may have given way to a question or a problem. Then there is nothing to print yet.
          if (shown.current) void printPage();
        }}
      />
    </div>
  );
}
