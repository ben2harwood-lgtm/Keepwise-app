"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { PairingNote } from "./FirstPhonePlan";
import {
  CONVERSATION_STAGES,
  CannotRead,
  NoAnswersYet,
  isTicked,
  makerOf,
  readSavedPlan,
  readSavedProgress,
  recheckFor,
  tickLine,
} from "./FirstPhoneWalkthrough";
import { formatDay, type FactSet, type FirstPhonePlan as Plan, type PlanAppLine } from "../lib/first-phone/assemble";
import { STORAGE_KEY, type AgeBand, type AppId } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import { EMPTY_PROGRESS, PROGRESS_KEY, progressFor, taskKey, todayLocal, type ChildNumber, type PhonePlans, type Progress } from "../lib/first-phone/progress";
import { checkMember } from "../lib/household/browser-privacy";
import { SLICE, readHouseholdMap, type StoredMap } from "../lib/household/state";
import { MAX_SLICES_CHARS, MEMBER_SLICES_KEY } from "../lib/member/state";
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

/**
 * The number the household map gives the child this plan is for: the one child on the map in the plan's age band,
 * counted as the map counts (personLabel in lib/household/state.ts). Null when the map can't tell: no map, a single
 * child (the map then says "Your child"), no child of that age, or two of the same age. The pack then keeps the
 * number its ticks are saved under. When the two numbers differ, the adult chooses (whichChild).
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
  /** Null when the saved ticks can't be read, so no child can be named. */
  child?: number | null;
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
        <p className="fine">
          This pack uses the answers and ticks saved in this browser. Changes to the agreement boxes last only while this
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
  onMap: number | null;
  unreadable: "answers" | "ticks" | null;
}

export function readPack(facts: FactSet<Step>): Loaded {
  const loaded: Loaded = { plan: null, plans: null, onMap: null, unreadable: "answers" };
  try {
    loaded.plan = readSavedPlan(facts, todayLocal());
    loaded.unreadable = "ticks";
    if (loaded.plan) {
      loaded.onMap = mapChildNumber(storedHouseholdMap(), loaded.plan.choices.ageBand);
      loaded.plans = readSavedProgress(facts, loaded.plan.choices.childPhone).plans;
    }
    loaded.unreadable = null;
  } catch { /* unreadable says which record it was */ }
  return loaded;
}

/**
 * One child for the heading and the ticks (Astra B16 J01-9). An age band can't prove which child this is, so when the
 * household map and the saved ticks give different numbers, this is null until the adult chooses.
 */
export function whichChild(ticksChild: number, onMap: number | null, chosen: number | null): number | null {
  if (onMap === null || onMap === ticksChild) return ticksChild;
  return chosen === ticksChild || chosen === onMap ? chosen : null;
}

export function ChooseChild({ ticksChild, onMap, onChoose }: { ticksChild: number; onMap: number; onChoose: (child: number) => void }) {
  return (
    <div role="alert" data-choose-child>
      <p>These answers and saved ticks may belong to different children. Your ticks are saved for Child {ticksChild}. Your household map has a child of this age as Child {onMap}. Choose which child this pack is for before printing.</p>
      {[ticksChild, onMap].sort((a, b) => a - b).map((child) => (
        <React.Fragment key={child}>
          <button type="button" className="button button-secondary" onClick={() => onChoose(child)}>Child {child}</button>{" "}
        </React.Fragment>
      ))}
    </div>
  );
}

export function FirstPhonePack({ facts, signpost }: { facts: FactSet<Step>; signpost: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [chosen, setChosen] = useState<{ child: number; from: string } | null>(null);
  const [blank, setBlank] = useState(false);
  const [agreementTicks, setAgreementTicks] = useState<Record<string, boolean>>({});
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
  const { plan, plans, onMap, unreadable } = loaded;
  if (unreadable === "answers" || (unreadable === "ticks" && !blank)) {
    return <CannotRead what={unreadable} onRetry={load} blankLabel="Open an unticked pack"
      onBlank={unreadable === "ticks" ? () => setBlank(true) : undefined} />;
  }
  if (!plan) return <NoAnswersYet />;

  // A choice stands only for the answers and numbers it was made for.
  const from = plans ? [plans.child, onMap, plan.choices.ageBand, plan.choices.childPhone].join() : "";
  const child = plans && whichChild(plans.child, onMap, chosen?.from === from ? chosen.child : null);
  if (plans && child === null) {
    return <ChooseChild ticksChild={plans.child} onMap={onMap!} onChoose={(picked) => setChosen({ child: picked, from })} />;
  }

  // A promise ticked for one child, or for other answers, never shows on another child's pack.
  const scope = `${child ?? "blank"},${plan.choices.ageBand},${plan.choices.childPhone}|`;
  const scopedTicks = Object.fromEntries(Object.entries(agreementTicks)
    .filter(([key]) => key.startsWith(scope)).map(([key, on]) => [key.slice(scope.length), on]));

  return (
    <div ref={shown}>
      <FirstPhonePackView
        plan={plan}
        child={child}
        progress={plans && child ? progressFor({ ...plans, child: child as ChildNumber }, plan.choices.childPhone) : EMPTY_PROGRESS}
        signpost={signpost}
        agreementTicks={scopedTicks}
        onAgreementTick={(line, checked) =>
          setAgreementTicks((current) => ({ ...current, [scope + line]: checked }))}
        onPrint={() => {
          flushSync(load);
          // The pack may have given way to a question or a problem. Then there is nothing to print yet.
          if (shown.current) void printPage();
        }}
      />
    </div>
  );
}
