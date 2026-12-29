"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { brand } from "../lib/brand";
import { PairingNote } from "./FirstPhonePlan";
import {
  addDays,
  formatDay,
  type FactSet,
  type FirstPhonePlan as Plan,
  type PublicStep,
} from "../lib/first-phone/assemble";
import { answersAreFor, answersNow, childrenFor, clearedSince, sameChoices } from "../lib/first-phone/browser";
import { STORAGE_KEY } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import {
  CHILD_NUMBERS,
  PROGRESS_KEY,
  STAGE_ORDER,
  latestDay,
  progressFor,
  withProgress,
  setTick,
  taskKey,
  todayLocal,
  type ChildNumber,
  type PhonePlans,
  type Progress,
  type StageId,
} from "../lib/first-phone/progress";
import { NO_PLANS, ProgressCleared, answersBelong, changeProgress, readSavedPlan, readSavedProgress, type Known, type ProgressChange } from "../lib/member/first-phone";

/**
 * The members' set-up steps (KW-A3). The steps come from the family's plan, made in this browser from
 * the answers saved on the device; the facts are handed in by the page, so no member text sits in a
 * public script. Ticks and their days stay in this browser's localStorage. This file sends nothing.
 */

interface Task {
  id: string;
  title: string;
  detail: string;
}

export interface ConversationStage {
  id: Exclude<StageId, "today">;
  tab: string;
  kicker: string;
  title: string;
  intro: string;
  time: string;
  tasks: Task[];
}

export const TODAY_STAGE = {
  id: "today" as const,
  tab: "Set up today",
  kicker: "Today · setup",
  title: "Set it up side by side",
  intro:
    "Let the handover feel like a shared project. You make the choices; your child sees what is being agreed.",
};

/** The two conversation stages, worded exactly as in July. */
export const CONVERSATION_STAGES: ConversationStage[] = [
  {
    id: "agreement",
    tab: "Agree together",
    kicker: "Today · conversation",
    title: "Say the few things that matter",
    intro:
      "Keep this short enough to remember. These are starting points to agree together, not a contract designed to catch anyone out.",
    time: "About 10 minutes",
    tasks: [
      {
        id: "come-to-me",
        title: "“Whatever happens on here, you can come to me or another adult you trust.”",
        detail:
          "Add: “You can also call Childline free on 0800 1111. You will not be in trouble for asking for help, even if a rule was broken.” The promise matters most when it is tested.",
      },
      {
        id: "show-world",
        title: "“Show me what you enjoy and how your apps work.”",
        detail:
          "Curiosity keeps the conversation open. Ask them to show you rather than turning the handover into an interrogation.",
      },
      {
        id: "new-app",
        title: "“We check new apps together before they go on.”",
        detail:
          "Look at age requirements, contacts, privacy defaults, location and spending before deciding.",
      },
      {
        id: "private-chat",
        title:
          "“If someone pressures you to keep a secret or move to a private chat, stop and get help from someone you trust.”",
        detail:
          "Keep the wording calm and practical. Online, people are not always who they say they are.",
      },
      {
        id: "money-rule",
        title: "“Downloads, spending and payment links are ask-first.”",
        detail:
          "Never give anyone your password or a one-time code. If someone asks for money or sends a payment link, stop and contact them separately, using a number you already trust.",
      },
      {
        id: "night-rule",
        title: "“We agree where phones stay overnight, adults included.”",
        detail:
          "Charge them earlier, while someone is awake, and unplug them before bed. Everyone must still be able to reach a phone for help at night. Make exceptions for safety, health and accessibility.",
      },
    ],
  },
  {
    id: "checkin",
    tab: "After three days",
    kicker: "After three days · check-in",
    title: "Adjust without turning it into an audit",
    intro:
      "Start with what has been ordinary and enjoyable. Change only what needs changing; the first settings do not have to be perfect.",
    time: "About 5 minutes",
    tasks: [
      {
        id: "good-first",
        title: "Ask: “What has been good about having the phone?”",
        detail:
          "Let the ordinary positives come first. It lowers the temperature for the rest of the check-in.",
      },
      {
        id: "annoying",
        title: "Ask: “What has been confusing or annoying?”",
        detail:
          "Notifications, limits and approval requests often need a practical adjustment in week one.",
      },
      {
        id: "surprises",
        title: "Ask: “Any messages, requests or things on screen that surprised you?”",
        detail:
          "Use “what happened?” rather than “why did you do that?” so the conversation stays open.",
      },
      {
        id: "one-adjustment",
        title: "Make one or two agreed adjustments",
        detail:
          "Tighten or relax a setting based on what actually happened. Avoid redesigning the whole arrangement at once.",
      },
      {
        id: "repeat-promise",
        title: "Repeat the promise about getting help",
        detail:
          "Say it when nothing is wrong: they can tell you, another adult they trust or Childline, and asking for help will not automatically cost them the phone.",
      },
    ],
  },
];

export const NOT_A_CERTIFICATE =
  "This records that the walkthrough was completed. It is not a certification or a guarantee about the phone or its use.";

export function makerOf(plan: Plan<Step>): "Apple" | "Google" {
  return plan.choices.childPhone === "iphone" ? "Apple" : "Google";
}

/** What a ticked step says. A July tick was saved without a day, so it says so. */
export function tickLine(day: string | null): string {
  return day ? `Marked complete by you on ${formatDay(day)}.` : "Marked complete by you. No date was saved.";
}

/** Every key shown for this plan: the set-up steps, then the two conversation stages. */
export function keysFor(plan: Pick<Plan<PublicStep>, "steps">): string[] {
  return [
    ...plan.steps.map((step) => taskKey("today", step.id)),
    ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((task) => taskKey(stage.id, task.id))),
  ];
}

/** Every tick a saved record may hold, whatever plan it was made for. */
export const allKeys = (facts: FactSet<PublicStep>) => keysFor({ steps: Object.values(facts.steps).flat() });

export function isTicked(progress: Progress, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(progress.completed, key);
}

/** Only the current plan's ticks can fix a date. The plan's opening day gives an estimate until then. */
export function recheckFor(plan: Plan<Step>, progress: Progress) {
  const keys = keysFor(plan);
  const done = keys.filter((key) => isTicked(progress, key)).length;
  const allComplete = done === keys.length;
  const finishedOn = allComplete ? latestDay(progress, keys) : null;
  let recheck: string;
  if (finishedOn) {
    recheck = formatDay(addDays(finishedOn, 30));
  } else if (allComplete) {
    recheck = "No completion date was saved. Choose a re-check date together.";
  } else {
    const estimate = plan.laterStages.find((stage) => stage.id === "recheck-30-day")?.date ?? addDays(todayLocal(), 30);
    recheck = `Provisional: about ${formatDay(estimate)} if you finish today`;
  }
  return { done, total: keys.length, allComplete, finishedOn, recheck };
}

function SetupStep({
  step,
  index,
  maker,
  progress,
  onToggle,
}: {
  step: Step;
  index: number;
  maker: "Apple" | "Google";
  progress: Progress;
  onToggle: (key: string, checked: boolean) => void;
}) {
  const key = taskKey("today", step.id);
  const inputId = `first-phone-today-${step.id}`;
  const ticked = isTicked(progress, key);
  const [firstHelp, ...moreHelp] = step.help;
  return (
    <div className={`first-phone-task${ticked ? " is-complete" : ""}`} data-step={step.id}>
      <input id={inputId} type="checkbox" checked={ticked} onChange={(e) => onToggle(key, e.target.checked)} />
      <div>
        <label htmlFor={inputId}>
          <span>{index + 1}</span>
          {step.title}
        </label>
        <p className="first-phone-label">What it is for</p>
        <p>{step.whatItIsFor}</p>
        {step.how.length > 0 && (
          <>
            <p className="first-phone-label">How to do it</p>
            <ol className="first-phone-list">
              {step.how.map((line) => <li key={line}>{line}</li>)}
            </ol>
          </>
        )}
        <p>
          <a href={step.source} target="_blank" rel="noreferrer" data-source>
            Open {maker}&apos;s instructions
          </a>
        </p>
        <p className="first-phone-label">What this cannot do</p>
        <ul className="first-phone-list" data-limit>
          {step.limit.map((line) => <li key={line}>{line}</li>)}
        </ul>
        {!step.checkHidden && <>
          <p className="first-phone-label">{step.checkQuestion ? "Check it worked" : "No check for this step"}</p>
          <p data-check>{step.check}</p>
        </>}
        {firstHelp && (
          <p>
            <a href={firstHelp.url} target="_blank" rel="noreferrer" data-help>
              My screen looks different
            </a>
            {moreHelp.map((page) => (
              <span key={page.url}>
                {" · "}
                <a href={page.url} target="_blank" rel="noreferrer">{page.label}</a>
              </span>
            ))}
          </p>
        )}
        {ticked && <p className="first-phone-ticked" data-ticked>{tickLine(progress.completed[key])}</p>}
      </div>
    </div>
  );
}

export function FirstPhoneWalkthroughView({
  plan,
  progress,
  child = 1,
  onChild,
  unsaved,
  dropped,
  reloadFailed,
  pending = false,
  onToggle,
  onStage,
  onRetry,
  onReload,
}: {
  plan: Plan<Step>;
  progress: Progress;
  child?: ChildNumber;
  onChild?: (child: ChildNumber) => void;
  unsaved?: "failed" | "blank";
  /** The adult's last ticks were not saved: the saved ones were cleared or replaced elsewhere. */
  dropped?: boolean;
  reloadFailed?: "ticks" | "answers" | "unread";
  /** The ticks on this page are still on their way into the saved record. */
  pending?: boolean;
  onToggle?: (key: string, checked: boolean) => void;
  onStage?: (stage: StageId) => void;
  /** Only used while changes are unsaved. */
  onRetry?: () => void;
  onReload?: () => void;
}) {
  const toggle = onToggle ?? (() => undefined);
  const goTo = onStage ?? (() => undefined);
  const maker = makerOf(plan);
  const { done, total, allComplete, finishedOn, recheck } = recheckFor(plan, progress);
  const activeStage = progress.activeStage;
  const activeIndex = STAGE_ORDER.indexOf(activeStage);
  const conversation = CONVERSATION_STAGES.find((stage) => stage.id === activeStage);
  const setupMinutes = plan.steps.reduce((sum, step) => sum + step.minutes, 0);

  const tabs = [
    { id: TODAY_STAGE.id, tab: TODAY_STAGE.tab, keys: plan.steps.map((s) => taskKey("today", s.id)) },
    ...CONVERSATION_STAGES.map((stage) => ({
      id: stage.id,
      tab: stage.tab,
      keys: stage.tasks.map((t) => taskKey(stage.id, t.id)),
    })),
  ];

  return (
    <div className="first-phone-tool" data-walkthrough>
      <ChildSelect label="Save ticks for" child={child} onChild={onChild} />
      <p className="fine">Choose a different number for each child, even if their answers are the same.</p>
      <UnsavedNote unsaved={unsaved} dropped={dropped} reloadFailed={reloadFailed} onRetry={onRetry} onReload={onReload} />
      <p className="fp-summary">
        {plan.summary} <Link href="/start">Change my answers</Link>
      </p>

      <PairingNote pairing={plan.pairing} maker={maker} />

      <div className="first-phone-summary">
        <div className="first-phone-total" aria-live="polite">
          <span data-progress>{done} of {total} marked complete</span>
        </div>
        {pending && <SavingNote />}
        {!allComplete && <p><strong>30-day re-check</strong> {recheck}</p>}
      </div>

      <div className="first-phone-tabs" aria-label="Walkthrough stages">
        {tabs.map((stage) => {
          const stageDone = stage.keys.filter((key) => isTicked(progress, key)).length;
          const selected = activeStage === stage.id;
          return (
            <button
              key={stage.id}
              type="button"
              className={selected ? "is-selected" : ""}
              aria-pressed={selected}
              onClick={() => goTo(stage.id)}
            >
              <span>{stage.tab}</span>
              <small>{stageDone === stage.keys.length ? "Complete" : `${stageDone} of ${stage.keys.length}`}</small>
            </button>
          );
        })}
      </div>

      <section className="first-phone-stage" aria-labelledby="first-phone-stage-title">
        {conversation ? (
          <>
            <div className="first-phone-stage-heading">
              <div>
                <p className="eyebrow">{conversation.kicker}</p>
                <h2 id="first-phone-stage-title">{conversation.title}</h2>
              </div>
              <span className="chip chip-quiet">{conversation.time}</span>
            </div>
            <p className="first-phone-intro">{conversation.intro}</p>
            <div className="first-phone-tasks">
              {conversation.tasks.map((task, index) => {
                const key = taskKey(conversation.id, task.id);
                const inputId = `first-phone-${conversation.id}-${task.id}`;
                const ticked = isTicked(progress, key);
                return (
                  <div className={`first-phone-task${ticked ? " is-complete" : ""}`} key={task.id}>
                    <input id={inputId} type="checkbox" checked={ticked} onChange={(e) => toggle(key, e.target.checked)} />
                    <div>
                      <label htmlFor={inputId}>
                        <span>{index + 1}</span>
                        {task.title}
                      </label>
                      <p>{task.detail}</p>
                      {ticked && <p className="first-phone-ticked" data-ticked>{tickLine(progress.completed[key])}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="first-phone-stage-heading">
              <div>
                <p className="eyebrow">{TODAY_STAGE.kicker}</p>
                <h2 id="first-phone-stage-title">{TODAY_STAGE.title}</h2>
              </div>
              <span className="chip chip-quiet">About {setupMinutes} minutes</span>
            </div>
            <p className="first-phone-intro">{TODAY_STAGE.intro}</p>
            {plan.pairing.stepsNote && <p className="fp-note">{plan.pairing.stepsNote}</p>}
            <div className="first-phone-tasks">
              {plan.steps.map((step, index) => (
                <SetupStep key={step.id} step={step} index={index} maker={maker} progress={progress} onToggle={toggle} />
              ))}
            </div>
            <p className="fine">Times are our own rough estimates.</p>
            <p className="fine" data-sources-checked>Sources last checked {formatDay(plan.lastChecked)}</p>
          </>
        )}

        <div className="first-phone-actions">
          <button
            type="button"
            className="button button-secondary"
            disabled={activeIndex === 0}
            onClick={() => goTo(STAGE_ORDER[activeIndex - 1])}
          >
            Previous stage
          </button>
          {activeIndex < STAGE_ORDER.length - 1 ? (
            <button type="button" className="button button-primary" onClick={() => goTo(STAGE_ORDER[activeIndex + 1])}>
              Continue to {tabs[activeIndex + 1].tab.toLowerCase()}
            </button>
          ) : !unsaved && (
            // Keeps its room while a tick is being saved, so nothing jumps.
            <Link className="button button-primary" href="/library/first-phone/pack" style={pending ? HELD : undefined}>
              Your printable pack
            </Link>
          )}
        </div>
      </section>

      {allComplete && !unsaved && !pending && (
        <section className="first-phone-record" id="first-phone-record" aria-live="polite" data-record>
          <p className="eyebrow">Completion record</p>
          <h2>First phone walkthrough marked complete</h2>
          <p>
            {finishedOn
              ? `Marked complete by you on ${formatDay(finishedOn)}. Re-check on ${recheck}.`
              : `Marked complete by you. ${recheck}`}
          </p>
          <p className="fine">{NOT_A_CERTIFICATE}</p>
        </section>
      )}

      <div className="first-phone-notes">
        <p>
          {!unsaved && <span style={pending ? HELD : undefined}>Progress is saved only in this browser. Anyone who can use this browser may be able to see it, and clearing browser data can remove it. </span>}{brand.name} receives no names, dates of birth, account details or answers from this walkthrough.
        </p>
        <p>
          Settings can move. Use the linked official instructions if a menu differs. Controls can reduce exposure but cannot guarantee outcomes.
        </p>
        <p>
          {unsaved || pending ? "Your printable pack" : <Link href="/library/first-phone/pack">Your printable pack</Link>} has the checklist, the family agreement and the
          re-check date. If something is happening now, use the <Link href="/emergency">emergency signpost</Link>.
        </p>
      </div>
    </div>
  );
}

export function NoAnswersYet() {
  return (
    <p className="fp-summary" data-no-answers>
      Answer the <Link href="/start">four questions</Link> first. Your steps are made on this device from your answers.
    </p>
  );
}

export const TICKS_DROPPED = "Your saved answers or ticks were cleared or replaced somewhere else in this browser, so your last changes on this page were not saved. The page now shows what is saved.";

/** Out of sight and out of reach, with its room kept. */
const HELD = { visibility: "hidden" } as const;

/** Another tab can hold up a save. Most saves are done long before this shows. */
function SavingNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSlow(true), 1000); return () => clearTimeout(timer); }, []);
  return <p role="status" data-saving>{slow && "Saving…"}</p>;
}

/** Saved answers or ticks that can't be read. Nothing is replaced until the adult chooses to. */
export function CannotRead({ what, onRetry, onBlank, blankLabel }: {
  what: "answers" | "ticks"; onRetry: () => void; onBlank?: () => void; blankLabel?: string;
}) {
  return (
    <div role="alert" data-cannot-read={what}>
      {what === "answers"
        ? <p>We couldn’t open your saved answers. We have not changed them. Try again, or <Link href="/start">answer the four questions again</Link>. New answers stay in this tab. To save them in place of the old ones, tick “Keep my answers on this device” on your plan.</p>
        : <p>We couldn’t read your saved ticks. We have not changed them. Try again, or carry on without them.</p>}
      <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>{" "}
      {onBlank && <button type="button" className="button button-secondary" onClick={onBlank}>{blankLabel}</button>}
    </div>
  );
}

/**
 * Whether the last ticks could not go in. Kept outside the page, because the answer can come after the adult has left it by a link
 * (Astra roll-102 Q05 J01-4). A reload starts afresh.
 */
let lostTicks = false;
/** The page that is open now may not be the one whose save was refused. */
const lostShown = new Set<(lost: boolean) => void>();
/** Stays until the adult ticks something again: a save that could not go in is never dropped in silence. */
function TicksDropped() {
  return <p role="alert" data-ticks-dropped>{TICKS_DROPPED}</p>;
}

/** Says that ticks aren't saved, on every screen that can show while they aren't. */
function UnsavedNote({ unsaved, dropped, reloadFailed, onRetry, onReload }: {
  unsaved?: "failed" | "blank"; dropped?: boolean; reloadFailed?: "ticks" | "answers" | "unread"; onRetry?: () => void; onReload?: () => void;
}) {
  if (unsaved === "blank") return (
    <div role="alert" data-unsaved>
      <p>Ticks you make here last only while this page is open. We couldn’t read your saved ticks, and we have not changed them.</p>
      <button type="button" className="button button-secondary" onClick={onReload}>Try to read the saved ticks again</button>
      {reloadFailed === "ticks" && <p>We still couldn’t read your saved ticks. The ones on this page are still here.</p>}
      {reloadFailed === "unread" && <p>We couldn’t read your saved answers. The ticks on this page are still here.</p>}
      {reloadFailed === "answers" && <><p>Your saved answers are no longer in this browser. The ticks on this page are still here.</p><NoAnswersYet /></>}
    </div>
  );
  if (unsaved === "failed") return (
    <div role="alert" data-unsaved>
      <p>Changes on this page have not been saved. Leaving this page will lose them.{reloadFailed !== "answers" && " Try saving again, or go back to the saved ticks before you open the printable pack."}</p>
      {/* Without the saved answers there is nothing to save these ticks for. */}
      {reloadFailed !== "answers" && <><button type="button" className="button button-primary" onClick={onRetry}>Try saving again</button>{" "}</>}
      <button type="button" className="button button-secondary" onClick={onReload}>Go back to the saved ticks</button>
      {reloadFailed === "ticks" && <p>We couldn’t read your saved ticks. The ones on this page are still here, but they are not saved.</p>}
      {reloadFailed === "unread" && <p>We couldn’t read your saved answers. The ticks on this page are still here, but they are not saved.</p>}
      {reloadFailed === "answers" && <><p>Your saved answers are no longer in this browser. The ticks on this page are still here, but they are not saved.</p><NoAnswersYet /></>}
    </div>
  );
  return dropped ? <TicksDropped /> : null;
}

/** Asked before a plan can carry another child's ticks. Children goes first: a note that some ticks aren't saved. */
export function WhoseAnswers({ summary, child, onChild, onConfirm, children }: {
  summary: string; child: ChildNumber; onChild: (child: ChildNumber) => void; onConfirm: () => void; children?: React.ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // It takes the place of the steps, so a screen reader is told once, from the top.
  useEffect(() => { heading.current?.focus(); }, []);
  return (
    <div className="first-phone-tool" data-whose-answers>
      {children}
      <h2 ref={heading} tabIndex={-1}>Which child are these answers for?</h2>
      <p className="fp-summary">{summary}</p>
      <ChildSelect label="These answers are for" child={child} onChild={onChild} />
      <p>If they’re for another child, answer the four questions again for that child.</p>
      <button type="button" className="button button-primary" onClick={onConfirm}>Use these answers for Child {child}</button>{" "}
      <Link className="button button-secondary" href="/start">Answer the questions for Child {child}</Link>
    </div>
  );
}

function ChildSelect({ label, child, onChild }: { label: string; child: ChildNumber; onChild?: (child: ChildNumber) => void }) {
  return (
    <label>
      {label}{" "}
      <select value={child} onChange={(event) => {
        const selected = CHILD_NUMBERS.find((n) => String(n) === event.target.value);
        if (selected) onChild?.(selected);
      }}>
        {CHILD_NUMBERS.map((n) => <option key={n} value={n}>Child {n}</option>)}
      </select>
    </label>
  );
}

/** What the page shows: the saved ticks, with any change on its way into them. */
interface Shown {
  plan: Plan<Step> | null;
  plans: PhonePlans;
  /** Whether an adult has said that the answers are for the open child. Kept here, so a failed read can't undo it. */
  belong: boolean;
  /** "failed": changes that could not be saved. "blank": ticks for this visit, because the saved ones can't be read. */
  unsaved?: "failed" | "blank";
  /** "ticks": the saved ones still can't be read. "answers": the saved answers this page began from have gone. */
  reloadFailed?: "ticks" | "answers" | "unread";
  /** What the saved record holds, so nothing is called finished before it is saved. */
  saved?: PhonePlans;
}

/** Every child's ticks, as one string. The open stages don't count: they aren't progress. */
const allTicks = ({ completed }: PhonePlans) => JSON.stringify(Object.entries(completed)
  .map(([key, progress]) => [key, Object.entries(progress?.completed ?? {}).sort()] as const).filter(([, ticks]) => ticks.length).sort(([a], [b]) => (a < b ? -1 : 1)));
const isSaved = ({ plans, saved }: Shown) => !!saved && saved.child === plans.child && allTicks(saved) === allTicks(plans);

export function FirstPhoneWalkthrough({ facts }: { facts: FactSet<Step> }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [unreadable, setUnreadable] = useState<{ what: "answers" | "ticks"; plan: Plan<Step> | null } | null>(null);
  // The latest of what is shown, and the changes not in the saved record yet. Presses can come faster than saves.
  const latest = useRef<Shown | null>(null);
  const waiting = useRef<ProgressChange[]>([]);
  const saving = useRef(false);
  const show = useCallback((next: Shown | null) => { latest.current = next; setShown(next); }, []);

  // The saved record this page has seen, so a late save never brings back ticks that were cleared, or joins their successors.
  const known = useRef<Known>(false);
  // Something to do once the save in hand has finished: another tab changed something, or the adult asked for the saved ticks.
  const next = useRef<"look" | "drop" | null>(null);
  const reload = useRef<(asked?: boolean) => void>(() => undefined);
  // Children to name on the kept answers in the next save's turn, and the kept record this page's answers came from.
  const naming = useRef(new Set<number>());
  const keptHere = useRef<string | null>(null);
  // Children an adult has said the answers are for while the saved ticks can't be read. Forgotten with the page.
  const confirmed = useRef(new Set<number>());
  // Changes that only open a stage: they aren't progress, so nothing waits for them.
  const quiet = useRef(new WeakSet<ProgressChange>());
  // The child whose answers a waiting tick was made under.
  const needs = useRef(new WeakMap<ProgressChange, ChildNumber>());
  const outstanding = () => waiting.current.some((edit) => !quiet.current.has(edit));
  // The adult's last ticks weren't saved, because the saved ones were cleared or replaced elsewhere (Astra roll-83 Q01 J01-4).
  const [dropped, showDropped] = useState(() => lostTicks);
  const setDropped = useCallback((lost: boolean) => { lostTicks = lost; showDropped(lost); lostShown.forEach((tell) => tell(lost)); }, []);
  useEffect(() => {
    lostShown.add(showDropped); showDropped(lostTicks);
    return () => { lostShown.delete(showDropped); };
  }, []);

  /** Puts the waiting changes into the saved record, on top of whatever another tab has saved by then. */
  const save = useCallback(async () => {
    if (saving.current) return;
    saving.current = true;
    let failed: unknown = null;
    try {
      while (waiting.current.length) {
        const batch = [...waiting.current];
        const phone = latest.current!.plan!.choices.childPhone;
        const { choices } = latest.current!.plan!;
        const children = [...naming.current];
        const { plans: saved, known: seen } = await changeProgress(allKeys(facts), phone, batch, known.current, () => {
          // The ticks of kept answers that were cleared aren't written either, whoever has kept others since.
          if (clearedSince(keptHere.current)) throw new ProgressCleared();
          for (const child of children) {
            const named = answersAreFor(child, choices, true, keptHere.current);
            // Only this tab would remember whose answers they are, so nothing here counts as saved yet (Q16 J01-6).
            if (named === "here") throw new Error("Could not save whose answers these are");
            // This tab's own answers have gone, and what is kept now may be another child's: nothing is ticked on it (Astra roll-102
            // Q03 J01-2). A kept record that was only changed is still this one, so the ticks stay and the page asks whose it is.
            if (!named && keptHere.current === null) throw new ProgressCleared();
            if (!named) next.current ??= "look";
          }
        });
        // A tick that came while these were on their way still has to check whose answers are here (Astra roll-106 Q11 J01-3).
        const later = waiting.current.slice(batch.length).map((edit) => needs.current.get(edit));
        for (const child of children) if (!later.some((one) => one === child)) naming.current.delete(child);
        known.current = seen;
        waiting.current.splice(0, batch.length);
        const now = latest.current!;
        show({ plan: now.plan, belong: now.belong, saved, plans: waiting.current.reduce((plans, change) => change(plans), { ...saved, child: now.plans.child }) });
      }
    } catch (error) { failed = error; }
    saving.current = false;
    const after = next.current;
    next.current = null;
    if (failed instanceof ProgressCleared || (failed && after === "drop")) {
      // The ticks were cleared, or the adult asked for the saved ones while a save was still being tried.
      if (failed instanceof ProgressCleared && waiting.current.some((edit) => !quiet.current.has(edit))) setDropped(true);
      reload.current(!(failed instanceof ProgressCleared));
    } else if (failed) {
      if (after) next.current = after;
      show({ ...latest.current!, unsaved: "failed" });
    } else {
      // The answers may have changed in another tab while these ticks were on their way.
      const { choices, problem } = answersNow();
      if (after || (!problem && !sameChoices(choices, latest.current!.plan!.choices))) reload.current();
    }
  }, [facts, show, setDropped]);

  /** Shows what is saved. `asked` is a press of the adult's, whose unsaved ticks stay if there is nothing to replace them. */
  const load = useCallback((asked = false) => {
    if (saving.current) { next.current = "drop"; return; }
    let what: "answers" | "ticks" = "answers";
    let plan: Plan<Step> | null = null;
    try {
      plan = readSavedPlan(facts, todayLocal());
      what = "ticks";
      const saved = plan ? readSavedProgress(allKeys(facts), plan.choices.childPhone) : null;
      if (asked && !plan && latest.current?.unsaved) return show({ ...latest.current, reloadFailed: "answers" });
      waiting.current = [];
      next.current = null;
      known.current = saved?.known ?? false;
      naming.current.clear();
      const now = answersNow();
      keptHere.current = now.beside === null ? now.record : null;
      setUnreadable(null);
      const plans = saved?.plans ?? NO_PLANS;
      confirmed.current.clear();
      show({ plan, plans, saved: plans, belong: plan !== null && answersBelong(plans, plan.choices) });
      // An older record is split by phone once, while the phone is known.
      if (saved?.older) {
        const split: ProgressChange = (plans) => plans;
        quiet.current.add(split);
        waiting.current = [split];
        void save();
      }
    } catch {
      // Nothing on the page is dropped until its replacement has been read.
      if (latest.current?.unsaved || waiting.current.length) show({ ...latest.current!, unsaved: latest.current!.unsaved ?? "failed", reloadFailed: what === "ticks" ? "ticks" : "unread" });
      else { show(null); setUnreadable({ what, plan }); }
    }
  }, [facts, save, show]);
  useEffect(() => { reload.current = load; }, [load]);

  useEffect(() => {
    load();
    // Another tab changed the answers or ticks: show the saved version. While this tab holds unsaved changes, that waits
    // until they are saved.
    const changed = (event: StorageEvent) => {
      if (event.key !== null && event.key !== STORAGE_KEY && event.key !== PROGRESS_KEY) return;
      if (latest.current?.unsaved || waiting.current.length) next.current ??= "look";
      else load();
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [load]);

  if (unreadable) {
    const { what, plan } = unreadable;
    /** Opens at the child the answers are for. If that isn't one certain child, the adult is asked first (Q16 J01-7). */
    const onBlank = () => {
      const named = CHILD_NUMBERS.filter((n) => plan && childrenFor(plan.choices).includes(n));
      confirmed.current = new Set(named);
      setUnreadable(null);
      show({ plan, plans: { ...NO_PLANS, child: named[0] ?? 1 }, belong: named.length === 1, unsaved: "blank" });
    };
    return <CannotRead what={what} onRetry={() => load(true)} blankLabel="Open the steps without ticks" onBlank={what === "ticks" ? onBlank : undefined} />;
  }
  if (!shown) {
    return (
      <p className="fp-summary" data-walkthrough-waiting>
        Your set-up steps are made on this device from your saved answers.
      </p>
    );
  }
  const { plan, plans, belong, unsaved, reloadFailed } = shown;
  if (!plan && dropped) return <div><TicksDropped /><NoAnswersYet /></div>;
  if (!plan) return <NoAnswersYet />;

  const phone = plan.choices.childPhone;
  const { child } = plans;
  /** Shows a change at once, then saves it. Ticks made because the saved ones can't be read are never saved. */
  const change = (edit: ProgressChange, stage = false, named?: ChildNumber) => {
    const now = latest.current!;
    if (next.current === "drop") return; // The adult has asked for the saved ticks, and they are on their way.
    if (stage) quiet.current.add(edit);
    if (named) needs.current.set(edit, named);
    const plans = edit(now.plans);
    if (now.unsaved === "blank") return show({ ...now, plans, belong: plans.child === now.plans.child ? now.belong : confirmed.current.has(plans.child) });
    waiting.current.push(edit);
    show({ ...now, plans, belong: (plans.child === now.plans.child && now.belong) || answersBelong(plans, now.plan!.choices) });
    // With no saved answers left, a save would only take these ticks off the page.
    if (now.reloadFailed !== "answers") void save();
  };
  /** One child's own ticks, whichever child the saved record is open at. */
  const forChild = (edit: (progress: Progress) => Progress): ProgressChange => (saved) => ({
    ...withProgress({ ...saved, child }, phone, edit(progressFor({ ...saved, child }, phone))), child: saved.child,
  });
  const onChild = (next: ChildNumber) => change((saved) => ({ ...saved, child: next }));

  /** Says whose answers these are. When they aren't the saved answers any more, the page looks again once it can. */
  const name = () => {
    if (unsaved === "blank") { confirmed.current.add(child); show({ ...latest.current!, belong: true }); return; }
    if (!answersAreFor(child, plan.choices, false, keptHere.current)) next.current ??= "look";
    naming.current.add(child);
  };
  const onRetry = () => { void save(); };
  const onReload = () => load(true);

  if (!belong) {
    return <WhoseAnswers summary={plan.summary} child={child} onChild={onChild} onConfirm={() => { name(); change((saved) => ({ ...saved, child }), false, child); }}>
      <UnsavedNote unsaved={unsaved} dropped={dropped} reloadFailed={reloadFailed} onRetry={onRetry} onReload={onReload} />
    </WhoseAnswers>;
  }

  return (
    <FirstPhoneWalkthroughView
      plan={plan}
      progress={progressFor(plans, phone)}
      child={child}
      onChild={onChild}
      unsaved={unsaved}
      dropped={dropped}
      reloadFailed={reloadFailed}
      pending={!unsaved && (naming.current.size > 0 || outstanding() || !isSaved(shown))}
      onRetry={onRetry}
      onReload={onReload}
      onToggle={(key, checked) => {
        // Only a new tick puts the note away. Choosing a child or saying whose the answers are doesn't.
        if (next.current !== "drop") setDropped(false);
        // Ticking under a child's number says whose answers these are.
        name();
        // The day of the press, however long the save takes (Q16 J01-11).
        const day = todayLocal();
        change(forChild((progress) => setTick(progress, key, checked, day)), false, child);
      }}
      onStage={(stage) => {
        change(forChild((progress) => ({ ...progress, activeStage: stage })), true);
        document.getElementById("first-phone-stage-title")?.scrollIntoView({ block: "start" });
      }}
    />
  );
}
