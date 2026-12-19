"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BuyBox } from "./BuyBox";
import { answersKept, readAnswers, setAnswers } from "../lib/first-phone/browser";
import { BAD_FILE_MESSAGE, CHARGING_PROMPT, DEVICE_ONLY_LINE, STORAGE_PROBLEM, readAnswersFile } from "./FirstPhoneQuestions";
import {
  assemblePlan,
  formatDay,
  stepRequirement,
  type FactSet,
  type FirstPhonePlan as Plan,
  type PublicStep,
} from "../lib/first-phone/assemble";
import {
  serialiseChoices,
  type FirstPhoneChoices,
} from "../lib/first-phone/choices";
import type { NotSaid, Pairing } from "../lib/first-phone/facts";
import { todayLocal } from "../lib/first-phone/progress";

/**
 * The free first-phone plan (KW-A2). It is put together in the browser from the answers kept on this
 * device; the answers are never sent anywhere, and this file makes no request of any kind. It is given
 * the public facts only, so the members' how, limit and check are not on this page at all.
 */

export const MEMBER_LINE =
  "Membership shows you how to do each step and run the checks where available. It also includes your family agreement and printable pack.";
export const ANSWERS_FILE_NAME = "first-phone-answers.json";
export { BAD_FILE_MESSAGE };
export const LOADED_MESSAGE = "Answers loaded from your file.";

function host(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

function NotSaidList({ items }: { items: NotSaid[] }) {
  return (
    <ul className="fp-list">
      {items.map((item) => (
        <li key={item.text}>
          {item.text}{" "}
          <a href={item.link.url} rel="noopener noreferrer">
            {item.link.label}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** The pairing note: what the parent's phone can and cannot do for the child's. Shown before any step. */
export function PairingNote({ pairing, maker }: { pairing: Pairing; maker: "Apple" | "Google" }) {
  return (
    <section className="fp-box" data-pairing aria-labelledby="fp-pairing-title">
      <p className="eyebrow">Read this first</p>
      <h2 id="fp-pairing-title">{pairing.title}</h2>
      <h3>Where the settings are changed</h3>
      <ul className="fp-list">
        {pairing.where.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <h3>What you can do</h3>
      <ul className="fp-list">
        {pairing.can.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <h3>Limits</h3>
      <ul className="fp-list">
        {pairing.cannot.map((line) => <li key={line}>{line}</li>)}
      </ul>
      {pairing.notSaid.length > 0 && (
        <>
          <h3>What {maker}&apos;s pages do not say</h3>
          <NotSaidList items={pairing.notSaid} />
        </>
      )}
      <p className="fine">
        From {maker}&apos;s own pages, last checked {formatDay(pairing.lastChecked)}.{" "}
        <a href={pairing.source} rel="noopener noreferrer">
          Open {maker}&apos;s page
        </a>
      </p>
    </section>
  );
}

export function StepGuidance({ pairing, id, children }: { pairing: Pairing; id: string; children: React.ReactNode }) {
  const requirement = stepRequirement(pairing, id);
  if (!requirement) return <>{children}</>;
  return (
    <details className="fp-more" data-conditional={id}>
      <summary>{requirement} Show for reference</summary>
      {children}
    </details>
  );
}

export function FirstPhonePlanView({
  children,
  plan,
  isMember,
  notice = null,
  sales = true,
  message,
  onDownload,
  onLoad,
  onClear,
  kept = false,
  onKeep,
}: {
  children?: React.ReactNode;
  plan: Plan<PublicStep>;
  isMember: boolean;
  /** Server-made words for a refunded, pending or confirming purchase; shown instead of the buy box. */
  notice?: React.ReactNode;
  /** False on the free-only R0 site (lib/release.ts): no buy link. */
  sales?: boolean;
  message?: string | null;
  onDownload?: () => void;
  onLoad?: () => void;
  onClear?: () => void;
  kept?: boolean;
  onKeep?: (keep: boolean) => void;
}) {
  const { pairing } = plan;
  const maker = plan.choices.childPhone === "iphone" ? "Apple" : "Google";
  const otherPages = plan.sources.reduce((n, group) => n + group.urls.length - 1, 0);
  return (
    <div className="fp-plan" data-plan>
      <p className="fp-summary">
        {plan.summary} <Link href="/start">Change my answers</Link>
      </p>
      <p className="fine">{DEVICE_ONLY_LINE}</p>

      {onKeep && <label>
        <input type="checkbox" checked={kept} onChange={event => onKeep(event.target.checked)} /> Keep my answers on this device
        <span className="fine"> Anyone using this browser can see saved answers until you untick this box or clear them. Otherwise they disappear when you reload or close this tab.</span>
      </label>}

      <PairingNote pairing={pairing} maker={maker} />

      {!isMember && (
        <section className="fp-box">
          <h2>Try this together tonight</h2>
          <p>{CHARGING_PROMPT}</p>
          {plan.apps.length > 0 && <p><a href="#fp-apps-title">Check the age rules for your apps</a> before deciding together.</p>}
          <p>Stopping here? <a href="#fp-answers-title">Download your answers</a> or use the keep option above.</p>
        </section>
      )}

      <section data-steps aria-labelledby="fp-steps-title">
        <h2 className="fp-heading" id="fp-steps-title">Your steps, in order</h2>
        {pairing.stepsNote && <p className="fp-note">{pairing.stepsNote}</p>}
        <ol className="fp-steps">
          {plan.steps.map((step) => (
            <li className="fp-step" key={step.id}>
              <h3>{step.title}</h3>
              <StepGuidance pairing={pairing} id={step.id}>
                <p>{step.whatItIsFor}</p>
                <p>{step.checkQuestion ?? `There is no check for this step in the ${maker} guidance we used.`}</p>
                <p className="fp-time">About {step.minutes} minutes</p>
              </StepGuidance>
            </li>
          ))}
        </ol>
        <p className="fine">Times are our own rough estimates.</p>
      </section>

      <section className="fp-member" data-member-box>
        <p>{MEMBER_LINE}</p>
        {isMember ? (
          <Link className="button button-primary" href="/library/first-phone" data-member-link>
            Open the set-up steps
          </Link>
        ) : notice ? (
          notice
        ) : (
          <div data-kw-buy=""><BuyBox withFree={false} sales={sales}>{children}</BuyBox></div>
        )}
      </section>

      <section data-apps aria-labelledby="fp-apps-title">
        <h2 className="fp-heading" id="fp-apps-title">The apps you chose</h2>
        {plan.apps.length === 0 ? (
          <p>You chose none yet. You can add apps at any time by changing your answers.</p>
        ) : (
          <ul className="fp-apps">
            {plan.apps.map((app) => (
              <li className="fp-step" key={app.id}>
                <h3>{app.name}</h3>
                <p data-app-line>{app.line}</p>
                <ul className="fp-list">
                  {app.conditions.map((line) => <li key={line}>{line}</li>)}
                  <li>
                    For parents: {app.parentNote}{" "}
                    {app.parentPages.map((page, i) => (
                      <span key={page.url}>
                        {i > 0 && ", "}
                        <a href={page.url} rel="noopener noreferrer">{page.label}</a>
                      </span>
                    ))}
                  </li>
                  {app.notSaid && (
                    <li>
                      {app.notSaid.text}{" "}
                      <a href={app.notSaid.link.url} rel="noopener noreferrer">{app.notSaid.link.label}</a>
                    </li>
                  )}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section data-later aria-labelledby="fp-later-title">
        <h2 className="fp-heading" id="fp-later-title">After set-up</h2>
        {plan.laterStages.map((stage) => (
          <div className="fp-later" key={stage.id}>
            <h3>{stage.title}</h3>
            {stage.date && <p className="fp-time">30 days from today is {formatDay(stage.date)}.</p>}
          </div>
        ))}
      </section>

      <section data-sources aria-labelledby="fp-sources-title">
        <h2 className="fp-heading" id="fp-sources-title">Sources last checked {formatDay(plan.lastChecked)}</h2>
        <p className="fine">
          The phone settings and age rules above come from the makers&apos; own pages. Settings move: if
          your screen looks different, follow the maker&apos;s page.
        </p>
        <ul className="fp-list fp-sources">
          {plan.sources.map((group) => (
            <li key={group.label}>
              <a href={group.urls[0]} rel="noopener noreferrer">{group.label}</a> ({host(group.urls[0])})
            </li>
          ))}
        </ul>
        {otherPages > 0 && (
          <details className="fp-more">
            <summary>The makers&apos; other pages checked for this plan ({otherPages})</summary>
            <ul className="fp-list fp-sources">
              {plan.sources.filter((group) => group.urls.length > 1).map((group) => (
                <li key={group.label}>
                  {group.label}:{" "}
                  {group.urls.slice(1).map((url, i) => (
                    <span key={url}>
                      {i > 0 && ", "}
                      <a href={url} rel="noopener noreferrer">{host(url)} ({i + 2})</a>
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section data-answers aria-labelledby="fp-answers-title">
        <h2 className="fp-heading" id="fp-answers-title">Your answers</h2>
        <p className="fine">
          {DEVICE_ONLY_LINE} The file holds your four answers and nothing else.
        </p>
        <div className="fp-small-actions">
          <button type="button" className="button button-secondary" onClick={onDownload}>
            Download my answers
          </button>
          <button type="button" className="button button-secondary" onClick={onLoad}>
            Load my answers
          </button>
          <button type="button" className="button button-secondary" onClick={onClear}>
            Clear my answers from this device
          </button>
        </div>
        {message && <p className="fp-problem" role="status">{message}</p>}
      </section>
    </div>
  );
}

export function FirstPhonePlan({ children, facts, isMember, notice = null, sales = true }: {
  children?: React.ReactNode;
  facts: FactSet<PublicStep>;
  isMember: boolean;
  notice?: React.ReactNode;
  sales?: boolean;
}) {
  const [plan, setPlan] = useState<Plan<PublicStep> | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [kept, setKept] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // The plan is made here, on the device, from the saved answers. With none saved, go to the questions.
  useEffect(() => {
    let saved: FirstPhoneChoices | null = null;
    try {
      saved = readAnswers();
    } catch {
      saved = null;
    }
    if (!saved) {
      window.location.replace("/start#no-plan");
      return;
    }
    setKept(answersKept());
    setPlan(assemblePlan(facts, saved, todayLocal()));
  }, [facts]);

  function download() {
    if (!plan) return;
    const blob = new Blob([serialiseChoices(plan.choices)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = ANSWERS_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function load(file: File | undefined) {
    if (!file) return;
    const loaded = await readAnswersFile(file);
    if (!loaded) {
      setMessage(BAD_FILE_MESSAGE);
      return;
    }
    setPlan(assemblePlan(facts, loaded, todayLocal()));
    setKept(false);
    try {
      setAnswers(loaded);
      setMessage(LOADED_MESSAGE);
    } catch {
      setMessage(STORAGE_PROBLEM);
    }
  }

  function keepAnswers(keep: boolean) {
    if (!plan) return;
    try {
      setAnswers(plan.choices, keep);
      setKept(keep);
      setMessage(null);
    } catch {
      setMessage(STORAGE_PROBLEM);
    }
  }

  function clear() {
    try {
      setAnswers(null);
    } catch {
      setMessage(STORAGE_PROBLEM);
      return;
    }
    window.location.assign("/start");
  }

  if (!plan) {
    return (
      <p className="fp-summary" data-plan-waiting>
        Your plan is made on this device from your saved answers. If nothing appears,{" "}
        <Link href="/start">answer the four questions</Link> first.
      </p>
    );
  }

  return (
    <>
      <FirstPhonePlanView
        plan={plan}
        isMember={isMember}
        notice={notice}
        sales={sales}
        message={message}
        onDownload={download}
        onLoad={() => fileInput.current?.click()}
        onClear={clear}
        kept={kept}
        onKeep={keepAnswers}
      >
        {children}
      </FirstPhonePlanView>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          void load(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </>
  );
}
