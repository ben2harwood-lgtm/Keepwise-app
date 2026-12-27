"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { brand } from "../lib/brand";
import { PairingNote } from "./FirstPhonePlan";
import {
  addDays,
  assemblePlan,
  formatDay,
  type FactSet,
  type FirstPhonePlan as Plan,
  type PublicStep,
} from "../lib/first-phone/assemble";
import { readAnswers } from "../lib/first-phone/browser";
import { STORAGE_KEY, type ChildPhone } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import {
  CHILD_NUMBERS,
  PROGRESS_KEY,
  STAGE_ORDER,
  latestDay,
  migrateProgress,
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
import { parseStoredProgress } from "../lib/member/state";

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
  onToggle,
  onStage,
  onRetry,
  onReload,
}: {
  plan: Plan<Step>;
  progress: Progress;
  child?: ChildNumber;
  onChild?: (child: ChildNumber) => void;
  unsaved?: boolean;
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
      <label>
        Save ticks for{" "}
        <select value={child} onChange={(event) => {
          const selected = CHILD_NUMBERS.find((n) => String(n) === event.target.value);
          if (selected) onChild?.(selected);
        }}>
          {CHILD_NUMBERS.map((n) => <option key={n} value={n}>Child {n}</option>)}
        </select>
      </label>
      <p className="fine">Choose a different number for each child, even if their answers are the same.</p>
      {unsaved && (
        <div role="alert" data-unsaved>
          <p>Changes on this page have not been saved. Leaving this page will lose them. Try saving again, or go back to the saved ticks before you open the printable pack.</p>
          <button type="button" className="button button-primary" onClick={onRetry}>Try saving again</button>{" "}
          <button type="button" className="button button-secondary" onClick={onReload}>Go back to the saved ticks</button>
        </div>
      )}
      <p className="fp-summary">
        {plan.summary} <Link href="/start">Change my answers</Link>
      </p>

      <PairingNote pairing={plan.pairing} maker={maker} />

      <div className="first-phone-summary">
        <div className="first-phone-total" aria-live="polite">
          <span data-progress>{done} of {total} marked complete</span>
        </div>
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
            <Link className="button button-primary" href="/library/first-phone/pack">
              Your printable pack
            </Link>
          )}
        </div>
      </section>

      {allComplete && !unsaved && (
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
          {!unsaved && "Progress is saved only in this browser. Anyone who can use this browser may be able to see it, and clearing browser data can remove it. "}{brand.name} receives no names, dates of birth, account details or answers from this walkthrough.
        </p>
        <p>
          Settings can move. Use the linked official instructions if a menu differs. Controls can reduce exposure but cannot guarantee outcomes.
        </p>
        <p>
          {unsaved ? "Your printable pack" : <Link href="/library/first-phone/pack">Your printable pack</Link>} has the checklist, the family agreement and the
          re-check date. If something is happening now, use the <Link href="/emergency">emergency signpost</Link>.
        </p>
      </div>
    </div>
  );
}

/** The plan from this device's answers, or null when there are none. Throws when saved answers can't be read. */
export function readSavedPlan(facts: FactSet<Step>, today: string): Plan<Step> | null {
  const saved = readAnswers();
  if (saved) return assemblePlan(facts, saved, today);
  window.localStorage.getItem(STORAGE_KEY); // Blocked storage throws here: it must not look like "no answers".
  return null;
}

export interface SavedPlans {
  raw: string | null;
  plans: PhonePlans;
  unsaved?: boolean;
}

/** Read-only for the printable pack and household home. Never replace an unreadable record. */
export function readSavedProgress(facts: FactSet<PublicStep>, phone: ChildPhone, migrate = false): SavedPlans {
  const raw = window.localStorage.getItem(PROGRESS_KEY);
  if (raw === null) return { raw, plans: { version: 3, child: 1, completed: {} } };
  const saved = JSON.parse(raw);
  const checked = parseStoredProgress(saved, {
    phoneStepKeys: keysFor({ steps: Object.values(facts.steps).flat() }),
  });
  if (!checked) throw new Error("Unreadable first-phone progress");
  if (checked.version === 3) return { raw, plans: checked };
  const plans = migrateProgress(saved, phone);
  return migrate ? saveProgress({ raw, plans }, plans) : { raw, plans };
}

/** Replaces the whole record. A read error, stale tab or refused write leaves the saved record alone. */
export function saveProgress(previous: SavedPlans, plans: PhonePlans): SavedPlans {
  try {
    const storage = window.localStorage;
    if (storage.getItem(PROGRESS_KEY) !== previous.raw) throw new Error("Progress changed in another tab");
    const raw = JSON.stringify(plans);
    storage.setItem(PROGRESS_KEY, raw);
    // Another tab wrote straight after the check above: never say this was saved.
    if (storage.getItem(PROGRESS_KEY) !== raw) throw new Error("Progress changed in another tab");
    return { raw, plans };
  } catch {
    // Keep edits for this visit and retry against the same record on the next change.
    return { raw: previous.raw, plans, unsaved: true };
  }
}

export function NoAnswersYet() {
  return (
    <p className="fp-summary" data-no-answers>
      Answer the <Link href="/start">four questions</Link> first. Your steps are made on this device from your answers.
    </p>
  );
}

/** Saved answers or ticks that can't be read. Nothing is replaced until the adult chooses to. */
export function CannotRead({ what, onRetry, onBlank, blankLabel }: {
  what: "answers" | "ticks"; onRetry: () => void; onBlank?: () => void; blankLabel?: string;
}) {
  return (
    <div role="alert" data-cannot-read={what}>
      {what === "answers"
        ? <p>We couldn’t open your saved answers. We have not changed them. Try again, or <Link href="/start">answer the four questions again</Link>. New answers replace the saved ones.</p>
        : <p>We couldn’t read your saved ticks. We have not changed them. Try again, or carry on without them.</p>}
      <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>{" "}
      {onBlank && <button type="button" className="button button-secondary" onClick={onBlank}>{blankLabel}</button>}
    </div>
  );
}

/** Ticks for this visit only, kept apart from a record that can't be read, so a save can never replace it. */
export const BLANK_PLANS: SavedPlans = { raw: "", plans: { version: 3, child: 1, completed: {} }, unsaved: true };

export function FirstPhoneWalkthrough({ facts }: { facts: FactSet<Step> }) {
  const [plan, setPlan] = useState<Plan<Step> | null>(null);
  const [saved, setSaved] = useState<SavedPlans | null>(null);
  const [unreadable, setUnreadable] = useState<"answers" | "ticks" | null>(null);
  const [ready, setReady] = useState(false);
  const unsaved = useRef(false);
  unsaved.current = saved?.unsaved === true;

  const load = useCallback(() => {
    let reading: "answers" | "ticks" = "answers";
    try {
      const current = readSavedPlan(facts, todayLocal());
      setPlan(current);
      reading = "ticks";
      setSaved(current && readSavedProgress(facts, current.choices.childPhone, true));
      setUnreadable(null);
    } catch {
      setSaved(null);
      setUnreadable(reading);
    }
    setReady(true);
  }, [facts]);

  useEffect(() => {
    load();
    // Another tab changed the answers or ticks: show the saved version, unless this tab holds unsaved changes.
    const changed = (event: StorageEvent) => {
      if ((event.key === null || event.key === STORAGE_KEY || event.key === PROGRESS_KEY) && !unsaved.current) load();
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [load]);

  if (!ready) {
    return (
      <p className="fp-summary" data-walkthrough-waiting>
        Your set-up steps are made on this device from your saved answers.
      </p>
    );
  }
  if (unreadable) {
    return <CannotRead what={unreadable} onRetry={load} blankLabel="Open the steps without ticks"
      onBlank={unreadable === "ticks" ? () => { setSaved(BLANK_PLANS); setUnreadable(null); } : undefined} />;
  }
  if (!plan) return <NoAnswersYet />;
  if (!saved) return null;

  const { plans } = saved;
  const phone = plan.choices.childPhone;
  const progress = progressFor(plans, phone);
  const save = (next: PhonePlans) => setSaved(saveProgress(saved, next));

  return (
    <FirstPhoneWalkthroughView
      plan={plan}
      progress={progress}
      child={plans.child}
      onChild={(child) => save({ ...plans, child })}
      unsaved={saved.unsaved}
      onRetry={() => save(plans)}
      onReload={load}
      onToggle={(key, checked) => save(withProgress(plans, phone, setTick(progress, key, checked, todayLocal())))}
      onStage={(stage) => {
        save(withProgress(plans, phone, { ...progress, activeStage: stage }));
        document.getElementById("first-phone-stage-title")?.scrollIntoView({ block: "start" });
      }}
    />
  );
}
