"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { brand } from "../lib/brand";
import { PairingNote } from "./FirstPhonePlan";
import {
  addDays,
  assemblePlan,
  formatDay,
  type FactSet,
  type FirstPhonePlan as Plan,
} from "../lib/first-phone/assemble";
import { STORAGE_KEY, parseAnswersFile } from "../lib/first-phone/choices";
import type { Step } from "../lib/first-phone/facts";
import {
  EMPTY_PROGRESS,
  PROGRESS_KEY,
  STAGE_ORDER,
  latestDay,
  parseProgress,
  setTick,
  taskKey,
  todayLocal,
  type Progress,
  type StageId,
} from "../lib/first-phone/progress";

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
        title: "“Whatever happens on here, you can come to me.”",
        detail:
          "Add: “You will not be in trouble for telling me—even if a rule was broken.” The promise matters most when it is tested.",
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
          "“If someone pressures you to keep a secret or move to a private chat, pause and tell me.”",
        detail:
          "Keep the wording calm and practical. Online, people are not always who they say they are.",
      },
      {
        id: "money-rule",
        title: "“Downloads, spending and payment links are ask-first.”",
        detail:
          "Codes, logins and urgent requests for money are checked through another route before anyone acts.",
      },
      {
        id: "night-rule",
        title: "“Phones charge outside bedrooms overnight—adults included.”",
        detail:
          "Adults modelling the same habit makes this a family norm rather than a child-only restriction.",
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
        title: "Repeat the come-to-me promise",
        detail:
          "Say it when nothing is wrong: telling you about a problem will not automatically cost them the phone.",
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
export function keysFor(plan: Plan<Step>): string[] {
  return [
    ...plan.steps.map((step) => taskKey("today", step.id)),
    ...CONVERSATION_STAGES.flatMap((stage) => stage.tasks.map((task) => taskKey(stage.id, task.id))),
  ];
}

export function isTicked(progress: Progress, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(progress.completed, key);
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
        <p className="first-phone-label">Check it worked</p>
        <p data-check>{step.check}</p>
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
  onToggle,
  onStage,
}: {
  plan: Plan<Step>;
  progress: Progress;
  onToggle?: (key: string, checked: boolean) => void;
  onStage?: (stage: StageId) => void;
}) {
  const toggle = onToggle ?? (() => undefined);
  const goTo = onStage ?? (() => undefined);
  const maker = makerOf(plan);
  const keys = keysFor(plan);
  const done = keys.filter((key) => isTicked(progress, key)).length;
  const allComplete = done === keys.length;
  const finishedOn = allComplete ? latestDay(progress, keys) : null;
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
      <p className="fp-summary">
        {plan.summary} <Link href="/start">Change my answers</Link>
      </p>

      <PairingNote pairing={plan.pairing} maker={maker} />

      <div className="first-phone-summary">
        <div className="first-phone-total" aria-live="polite">
          <span data-progress>{done} of {keys.length} marked complete</span>
        </div>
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
          ) : (
            <Link className="button button-primary" href="/library/first-phone/pack">
              Your printable pack
            </Link>
          )}
        </div>
      </section>

      {allComplete && (
        <section className="first-phone-record" id="first-phone-record" aria-live="polite" data-record>
          <p className="eyebrow">Completion record</p>
          <h2>First phone walkthrough marked complete</h2>
          <p>
            {finishedOn
              ? `Marked complete by you on ${formatDay(finishedOn)}. Re-check on ${formatDay(addDays(finishedOn, 30))}.`
              : "Marked complete by you."}
          </p>
          <p className="fine">{NOT_A_CERTIFICATE}</p>
        </section>
      )}

      <div className="first-phone-notes">
        <p>
          Progress is saved only in this browser. {brand.name} receives no names, dates of birth, account details or answers from this walkthrough.
        </p>
        <p>
          Settings can move. Use the linked official instructions if a menu differs. Controls can reduce exposure but cannot guarantee outcomes.
        </p>
        <p>
          <Link href="/library/first-phone/pack">Your printable pack</Link> has the checklist, the family agreement and the
          re-check date. If something is happening now, use the <Link href="/emergency">emergency signpost</Link>.
        </p>
      </div>
    </div>
  );
}

/** Builds the plan from the answers saved on this device, or null when there are none. */
export function readSavedPlan(facts: FactSet<Step>, today: string): Plan<Step> | null {
  try {
    const saved = parseAnswersFile(window.localStorage.getItem(STORAGE_KEY));
    return saved ? assemblePlan(facts, saved, today) : null;
  } catch {
    return null;
  }
}

/** Reads the saved ticks on this device (July ones carried forward). */
export function readSavedProgress(): Progress {
  try {
    return parseProgress(window.localStorage.getItem(PROGRESS_KEY));
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function NoAnswersYet() {
  return (
    <p className="fp-summary" data-no-answers>
      Answer the <Link href="/start">four questions</Link> first. Your steps are made on this device from your answers.
    </p>
  );
}

export function FirstPhoneWalkthrough({ facts }: { facts: FactSet<Step> }) {
  const [plan, setPlan] = useState<Plan<Step> | null>(null);
  const [progress, setProgress] = useState<Progress>(EMPTY_PROGRESS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPlan(readSavedPlan(facts, todayLocal()));
    setProgress(readSavedProgress());
    setReady(true);
  }, [facts]);

  // Saving also carries a July record forward to the new shape, under the same key.
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // The steps still work for this visit when the browser will not keep them.
    }
  }, [progress, ready]);

  if (!ready) {
    return (
      <p className="fp-summary" data-walkthrough-waiting>
        Your set-up steps are made on this device from your saved answers.
      </p>
    );
  }
  if (!plan) return <NoAnswersYet />;

  return (
    <FirstPhoneWalkthroughView
      plan={plan}
      progress={progress}
      onToggle={(key, checked) => setProgress((p) => setTick(p, key, checked, todayLocal()))}
      onStage={(stage) => {
        setProgress((p) => ({ ...p, activeStage: stage }));
        document.getElementById("first-phone-stage-title")?.scrollIntoView({ block: "start" });
      }}
    />
  );
}
