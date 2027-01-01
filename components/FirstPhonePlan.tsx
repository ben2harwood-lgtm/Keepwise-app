"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { BuyBox } from "./BuyBox";
import { answersNow, clearAnswersFrom, keepAnswersFrom, keptOnDevice, keptRecord, markShown, sameChoices, sameContents, savedUnreadable, setTabAnswers, shownRecord } from "../lib/first-phone/browser";
import { KEEP_ANSWERS } from "../lib/first-phone/keep-switch";
import { inTurn } from "../lib/first-phone/lock";
import { onLeaving, onStoredChange } from "../lib/first-phone/stored-change";
import { answersInFile, BAD_FILE_MESSAGE, DEVICE_ONLY_LINE, STORAGE_PROBLEM, UNREAD_FILE_MESSAGE } from "./FirstPhoneQuestions";
import {
  assemblePlan,
  formatDay,
  type FactSet,
  type FirstPhonePlan as Plan,
  type PublicStep,
} from "../lib/first-phone/assemble";
import {
  STORAGE_KEY,
  serialiseChoices,
  type FirstPhoneChoices,
} from "../lib/first-phone/choices";
import type { NotSaid, Pairing } from "../lib/first-phone/facts";
import { todayLocal } from "../lib/first-phone/progress";
import { OfflineNote } from "./OfflineNote";
import { saveFile } from "../lib/files/output";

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

/** Clear reaches only this tab while answers can't be kept, so the button says nothing about the device. */
const CLEAR_LABEL = KEEP_ANSWERS ? "Clear my answers from this device" : "Clear my answers";

/** A maker's page opens beside the plan: leaving this tab would lose answers that aren't kept. */
const away = { rel: "noopener noreferrer", target: "_blank" };

function host(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

function NotSaidList({ items }: { items: NotSaid[] }) {
  return (
    <ul className="fp-list">
      {items.map((item) => (
        <li key={item.text}>
          {item.text}{" "}
          <a href={item.link.url} {...away}>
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
        <a href={pairing.source} {...away}>
          Open {maker}&apos;s page
        </a>
      </p>
    </section>
  );
}

export function FirstPhonePlanView({
  children,
  plan,
  isMember,
  notice = null,
  sales,
  message,
  onDownload,
  onLoad,
  onClear,
  kept = false,
  onKeep,
  keepNote,
  storedNote,
  clearLabel = CLEAR_LABEL,
}: {
  children?: React.ReactNode;
  plan: Plan<PublicStep>;
  isMember: boolean;
  /** Server-made words for a refunded, pending or confirming purchase; shown instead of the buy box. */
  notice?: React.ReactNode;
  /** False on the free-only R0 site (lib/release.ts): no buy link. */
  sales: boolean;
  message?: string | null;
  onDownload?: () => void;
  onLoad?: () => void;
  onClear?: () => void;
  kept?: boolean;
  onKeep?: (keep: boolean) => void;
  /** Server-made: what leaving does to answers that aren't kept. The page picks the words that fit keep-switch.ts. */
  keepNote?: React.ReactNode;
  /** Shown while other answers than this tab's are saved on this device. */
  storedNote?: React.ReactNode;
  clearLabel?: string;
}) {
  const { pairing } = plan;
  const maker = plan.choices.childPhone === "iphone" ? "Apple" : "Google";
  const otherPages = plan.sources.reduce((n, group) => n + group.urls.length - 1, 0);
  return (
    <div className="fp-plan" data-plan>
      <OfflineNote />
      <p className="fp-summary">
        {plan.summary} <Link href="/start">Change my answers</Link>
      </p>
      <p className="fine">{DEVICE_ONLY_LINE}</p>

      {onKeep && <label>
        <input type="checkbox" checked={kept} onChange={event => onKeep(event.target.checked)} /> Keep my answers on this device
        <span className="fine"> Anyone using this browser can see saved answers until you untick this box or clear them. Otherwise they disappear when you reload or close this tab.</span>
      </label>}
      {onKeep && storedNote && <>{storedNote}
        <button className="button button-secondary" type="button" onClick={() => onKeep(true)}>Save these answers instead</button></>}
      {!KEEP_ANSWERS ? keepNote : onKeep && !kept && !isMember && keepNote}

      <PairingNote pairing={pairing} maker={maker} />

      <section data-steps aria-labelledby="fp-steps-title">
        <h2 className="fp-heading" id="fp-steps-title">Your steps, in order</h2>
        {pairing.stepsNote && <p className="fp-note">{pairing.stepsNote}</p>}
        <ol className="fp-steps">
          {plan.steps.map((step) => (
            <li className="fp-step" key={step.id}>
              <h3>{step.title}</h3>
              <p>{step.whatItIsFor}</p>
              {!step.checkHidden && <p>{step.checkQuestion ?? `There is no check for this step in the ${maker} guidance we used.`}</p>}
              <p className="fp-time">About {step.minutes} minutes</p>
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
          // In the store apps only the buying parts hide: the buy links carry data-kw-buy themselves, and the purchase
          // notes are wrapped here. The 999 and reporting line under them stays (it was hidden with the whole box).
          <BuyBox withFree={false} sales={sales}>{children && <div data-kw-buy="">{children}</div>}</BuyBox>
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
                        <a href={page.url} {...away}>{page.label}</a>
                      </span>
                    ))}
                  </li>
                  {app.notSaid && (
                    <li>
                      {app.notSaid.text}{" "}
                      <a href={app.notSaid.link.url} {...away}>{app.notSaid.link.label}</a>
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
            {stage.date && <p className="fp-time">Provisional: 30 days from today is {formatDay(stage.date)}.</p>}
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
              <a href={group.urls[0]} {...away}>{group.label}</a> ({host(group.urls[0])})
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
                      <a href={url} {...away} aria-label={`${host(url)} (${i + 2}), ${group.label}`}>{host(url)} ({i + 2})</a>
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
          <button type="button" className="button button-secondary" data-kw-save onClick={onDownload}>
            Download my answers
          </button>
          <button type="button" className="button button-secondary" onClick={onLoad}>
            Load my answers
          </button>
          <button type="button" className="button button-secondary" onClick={onClear}>
            {clearLabel}
          </button>
        </div>
        {message && <p className="fp-problem" role="status">{message}</p>}
      </section>
    </div>
  );
}

export function FirstPhonePlan({ children, facts, isMember, keepNote, storedNote, removeProblem, clearChanged, keepChanged, untickBeside, untickChanged, unreadable, clearLabel, unreadFile, notice = null, sales }: {
  clearLabel?: string;
  /** Said when the browser could not read the file that was chosen. Null until approved. */
  unreadFile?: string | null;
  /** Said when saved answers may still be here after the parent unticked Keep or cleared them. Null until approved. */
  removeProblem?: string | null;
  /** Said when Clear stopped because another tab had saved other answers. Null until approved. */
  clearChanged?: string | null;
  /** Said when answers weren't saved because another tab had saved others. Null until approved. */
  keepChanged?: string | null;
  /** The same for unticking Keep, while this tab still shows answers of its own. Null until approved. */
  untickBeside?: string | null;
  /** Said when unticking Keep stopped because another tab had changed the saved answers. Null until approved. */
  untickChanged?: string | null;
  /** Said when this browser has something saved that can't be opened. Null until approved: the questions open instead. */
  unreadable?: string | null;
  storedNote?: React.ReactNode;
  keepNote?: React.ReactNode;
  children?: React.ReactNode;
  facts: FactSet<PublicStep>;
  isMember: boolean;
  notice?: React.ReactNode;
  sales: boolean;
}) {
  const [plan, setPlan] = useState<Plan<PublicStep> | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [kept, setKept] = useState(false);
  const [stored, setStored] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  // The kept record this page last knew of. Only that one is ever replaced or removed from here. While this tab's own
  // answers are on show, a record saved by another tab isn't known until it has been shown.
  const seen = useRef<string | null>(null);
  // Another tab's record that the note beside "Save these answers instead" has told the parent about.
  const told = useRef<string | null>(null);
  // The answers on show.
  const showing = useRef<FirstPhoneChoices | null>(null);
  // A clear that didn't finish: the plan stays off the page, whatever is still stored.
  const [unfinished, setUnfinished] = useState(false);
  // Something is saved here that couldn't be opened, which is not the same as nothing saved (Astra Q16 J01-12).
  const [closed, setClosed] = useState(false);
  const clearing = useRef(false);
  // The newest file chosen. An older one, or one still being read when the answers are cleared, is dropped.
  const loading = useRef(0);
  // The last press of the Keep box or button. A file opens after it, or the answers being kept would push it off the page.
  const keeping = useRef<Promise<void>>(Promise.resolve());

  // The plan is made here, on the device, from the saved answers. With none saved, go to the questions.
  const look = useCallback(() => {
    const { choices: saved, problem, record, beside } = answersNow();
    setClosed(!saved && !!problem && !!unreadable);
    if (!saved) {
      showing.current = null;
      setPlan(null);
      if (!problem || !unreadable) window.location.replace("/start#no-plan");
      return;
    }
    if (clearing.current) return;
    if (beside === null) {
      // The same answers, now said to be for another child: nothing on the page changes, so the parent hasn't been shown
      // it. Clear and the Keep box ask again first (Astra roll-20 Q03 J01-1).
      if (!sameChoices(saved, showing.current) || sameContents(record, shownRecord())) markShown(record);
      told.current = null;
    }
    seen.current = shownRecord();
    setKept(record !== null);
    setStored(beside !== null);
    if (sameChoices(saved, showing.current)) return;
    showing.current = saved;
    setMessage(beside === "file" ? LOADED_MESSAGE : savedUnreadable() ? STORAGE_PROBLEM : null);
    setPlan(assemblePlan(facts, saved, todayLocal()));
  }, [facts, unreadable]);

  useEffect(() => {
    showing.current = null;
    look();
    // Another tab cleared or changed the answers, or the page came back from the browser's history.
    const stop = onStoredChange(look, [STORAGE_KEY]);
    // A page brought back by Back or Forward starts from what is saved by then, as after a reload: these answers may have
    // been cleared since. Drawn at once, because the browser may set the page aside straight after this (Astra roll-29
    // Q03 J01-2).
    const stay = onLeaving(() => {
      loading.current++;
      showing.current = null;
      flushSync(() => { setPlan(null); if (!clearing.current) setMessage(null); });
    });
    return () => { stop(); stay(); loading.current++; };
  }, [look]);

  function download() {
    if (!plan) return;
    // Never a copy of answers that have been cleared or changed since they were shown.
    look();
    if (!sameChoices(showing.current, plan.choices)) return;
    void saveFile({ name: ANSWERS_FILE_NAME, type: "application/json", data: serialiseChoices(plan.choices) });
  }

  async function load(file: File | undefined) {
    if (!file) return;
    const mine = ++loading.current;
    const loaded = await answersInFile(file);
    await keeping.current;
    if (mine !== loading.current) return;
    if (loaded === "unread" || loaded === "not-answers") {
      setMessage(loaded === "unread" ? unreadFile || UNREAD_FILE_MESSAGE : BAD_FILE_MESSAGE);
      return;
    }
    showing.current = loaded;
    setPlan(assemblePlan(facts, loaded, todayLocal()));
    try {
      setTabAnswers(loaded);
      // The box stays ticked while answers are saved here: unticking it removes them.
      const onDevice = keptOnDevice();
      setKept(onDevice);
      setStored(onDevice);
      setMessage(LOADED_MESSAGE);
    } catch {
      setMessage(STORAGE_PROBLEM);
    }
  }

  async function keepAnswers(keep: boolean) {
    if (!plan) return;
    // What the parent knew when they pressed, not after waiting for the lock. Being told of another tab's answers is
    // enough to replace them with these, but never to remove them unseen.
    const from = keep ? told.current ?? seen.current : seen.current;
    try {
      const done = await inTurn((alone) => keepAnswersFrom(plan.choices, keep, from, alone));
      if (done !== "done") {
        // Another tab has cleared or changed what is saved. That stays, and what is here now is shown before any new choice.
        showing.current = null;
        look();
        const now = answersNow();
        // Other answers were saved: the ones on show are this tab's own now, and the parent is asked which to save.
        if (now.beside !== null && storedNote) told.current = now.record;
        if (now.choices) setMessage((now.beside === null ? untickChanged : keep ? storedNote && keepChanged : untickBeside) || STORAGE_PROBLEM);
        return;
      }
      if (!keep) markShown(null);
      look();
      setMessage(null);
    } catch {
      setMessage(keep ? STORAGE_PROBLEM : removeProblem || STORAGE_PROBLEM);
    }
  }

  async function clear() {
    loading.current++;
    const from = seen.current;
    try {
      if ((KEEP_ANSWERS ? await inTurn((alone) => clearAnswersFrom(from, alone)) : clearAnswersFrom(from)) === "changed") {
        // What is saved now is shown first, and only a new press clears it.
        clearing.current = false;
        showing.current = null;
        setUnfinished(false);
        look();
        setMessage(clearChanged || STORAGE_PROBLEM);
        return;
      }
    } catch {
      clearing.current = true;
      showing.current = null;
      setPlan(null);
      setUnfinished(true);
      setMessage(removeProblem || STORAGE_PROBLEM);
      return;
    }
    // Off the page at once: the next one can be slow to come, or be stopped.
    showing.current = null;
    setPlan(null);
    setUnfinished(false);
    window.location.assign("/start");
  }

  if (unfinished) {
    return (
      <div data-clear-unfinished>
        <p className="fp-problem" role="alert">{message}</p>
        <button type="button" className="button button-secondary" onClick={() => { void clear(); }}>
          {CLEAR_LABEL}
        </button>
      </div>
    );
  }
  if (closed) {
    return (
      <div data-saved-closed>
        <p className="fp-problem" role="alert">{unreadable}</p>
        <div className="fp-small-actions">
          <button type="button" className="button button-secondary" onClick={look}>Try again</button>
          <Link className="button button-secondary" href="/start">Answer the four questions</Link>
        </div>
      </div>
    );
  }
  if (!plan) {
    return (
      <p className="fp-summary" data-plan-waiting>
        {KEEP_ANSWERS && "Your plan is made on this device from your saved answers. "}If nothing appears,{" "}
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
        onClear={() => { void clear(); }}
        kept={kept}
        onKeep={KEEP_ANSWERS ? (keep) => { keeping.current = keepAnswers(keep); } : undefined}
        keepNote={keepNote}
        storedNote={stored && storedNote}
        clearLabel={clearLabel}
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
