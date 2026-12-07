"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ResultCard, type ResultObservation } from "@/features/_kit/result";
import { classifyRun, type CheckDecision } from "../logic/classify";
import { compareNetworks } from "../logic/compare";
import {
  HISTORY_KEY, ROUTER_KEY, addRun, browserName, parseHistory, parseRouterMarks, savedRun, type SavedRun,
} from "../logic/history";
import { browserImageLoader, freshToken, runBrowserCheck, serverReference } from "../logic/probe";
import {
  CATEGORIES, EXPECTATIONS, NETWORKS, SETUP_SOURCE, SOURCES_LAST_CHECKED, type Expectation, type NetworkLabel,
} from "../logic/sites";
import {
  CHECK_NAME, comparisonText, dated, filterAddresses, headlines, networkPhrase, runSummary, siteObservation, unknownText, unreadSites,
} from "./copy";
import { PHONE_STEPS, ROUTER_STEPS, ROUTER_STEP_IDS, ROUTER_UNDO } from "./setup-steps";
import styles from "./check.module.css";

type Screen =
  | { step: "choose" }
  | { step: "running" }
  | { step: "result"; decision: CheckDecision; run: SavedRun };

type StoreKey = typeof HISTORY_KEY | typeof ROUTER_KEY;

function readStore(key: StoreKey): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: StoreKey, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be switched off or full; the check still works for this visit.
  }
}

export default function BrowserCheckScreen() {
  const headingId = useId();
  const formId = useId();
  const [screen, setScreen] = useState<Screen>({ step: "choose" });
  const [expectation, setExpectation] = useState<Expectation>("cloudflare-family");
  const [network, setNetwork] = useState<NetworkLabel>("home-wifi");
  const [history, setHistory] = useState<SavedRun[]>([]);
  const [marks, setMarks] = useState<Record<string, string>>({});
  const moveFocus = useRef(false);
  const active = useRef(0);

  useEffect(() => {
    setHistory(parseHistory(readStore(HISTORY_KEY)));
    setMarks(parseRouterMarks(readStore(ROUTER_KEY), ROUTER_STEP_IDS));
  }, []);

  useEffect(() => {
    if (moveFocus.current) {
      document.getElementById(headingId)?.focus();
      moveFocus.current = false;
    }
  }, [headingId, screen]);

  function moveTo(next: Screen) {
    moveFocus.current = true;
    setScreen(next);
  }

  async function start() {
    const run = ++active.current;
    moveTo({ step: "running" });
    const observations = await runBrowserCheck({
      load: browserImageLoader(),
      reference: serverReference(),
      online: () => navigator.onLine,
      origin: window.location.origin,
      token: freshToken(),
    });
    if (run !== active.current) return;
    const decision = classifyRun(observations, expectation);
    const saved = savedRun(decision, network, browserName(navigator.userAgent), new Date());
    const next = addRun(history, saved);
    setHistory(next);
    writeStore(HISTORY_KEY, JSON.stringify(next));
    moveTo({ step: "result", decision, run: saved });
  }

  function clearHistory() {
    active.current += 1;
    setHistory([]);
    writeStore(HISTORY_KEY, null);
    moveTo({ step: "choose" });
  }

  function toggleMark(id: string, ticked: boolean) {
    const next = { ...marks };
    if (ticked) next[id] = new Date().toISOString();
    else delete next[id];
    setMarks(next);
    writeStore(ROUTER_KEY, Object.keys(next).length ? JSON.stringify(next) : null);
  }

  const comparison = comparisonText(compareNetworks(history));

  return (
    <div className={styles.check}>
      {screen.step === "choose" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Check a family filter in this browser</h2>
        <p>
          This set-up check sees whether a family filter blocks Cloudflare&apos;s published test sites in this browser,
          on the network you&apos;re using now. It changes no settings.
        </p>
        <p>
          Starting it loads a small image from two Cloudflare test sites, one for malware and one for adult content, and
          one from KeepWise. Like any website, Cloudflare sees your connection&apos;s address. Nothing about your
          household is sent. The results stay in this browser.
        </p>
        <form id={formId} className={styles.section} onSubmit={(event) => { event.preventDefault(); void start(); }}>
          <fieldset className={styles.choices}>
            <legend>Which filter did you set up?</legend>
            {(Object.keys(EXPECTATIONS) as Expectation[]).map((key) => <label key={key} className={styles.choice}>
              <input type="radio" name="expectation" value={key} checked={expectation === key} onChange={() => setExpectation(key)} />
              <span>{EXPECTATIONS[key].label}</span>
            </label>)}
          </fieldset>
          <fieldset className={styles.choices}>
            <legend>Which network is this device on now?</legend>
            {(Object.keys(NETWORKS) as NetworkLabel[]).map((key) => <label key={key} className={styles.choice}>
              <input type="radio" name="network" value={key} checked={network === key} onChange={() => setNetwork(key)} />
              <span>{NETWORKS[key]}</span>
            </label>)}
          </fieldset>
          <button className={styles.control} type="submit">Start the set-up check</button>
        </form>
      </section>}

      {screen.step === "running" && <section aria-labelledby={headingId} className={styles.section}>
        <h2 id={headingId} tabIndex={-1}>Checking</h2>
        <p role="status">Loading the test images. This can take up to about 30 seconds.</p>
      </section>}

      {screen.step === "result" && <CheckResult
        decision={screen.decision}
        run={screen.run}
        headingId={headingId}
        onAgain={() => moveTo({ step: "choose" })}
      />}

      <section className={styles.section} aria-labelledby={`${formId}-home`}>
        <h2 id={`${formId}-home`}>Home network check</h2>
        <p>
          Run the set-up check once on home Wi-Fi and once on mobile data, in this browser on the same phone. Comparing
          the two suggests whether the filter sits on your router or on the phone.
        </p>
        <h3>{comparison.title}</h3>
        <p>{comparison.body}</p>
        <p>This is an inference from two runs in this browser. It doesn&apos;t read your router or phone settings.</p>
        {history.length > 0 && <>
          <h3>Results kept in this browser</h3>
          <ul className={styles.list}>
            {history.map((run) => <li key={run.at}>
              <time dateTime={run.at}>{runSummary(run)}</time>
            </li>)}
          </ul>
          <button className={styles.control} type="button" onClick={clearHistory}>Clear saved results</button>
        </>}
      </section>

      <details>
        <summary>Set the filter up</summary>
        <div className={styles.section}>
          <h3>On your router (covers everything on home Wi-Fi)</h3>
          <ol className={styles.list}>
            {ROUTER_STEPS.map((step) => <li key={step.id}>
              <label className={styles.choice}>
                <input type="checkbox" checked={step.id in marks} onChange={(event) => toggleMark(step.id, event.currentTarget.checked)} />
                <span>{step.text}</span>
              </label>
              {marks[step.id] && <p className={styles.mark}>
                Marked complete by you, <time dateTime={marks[step.id]}>{dated(marks[step.id])}</time>
              </p>}
            </li>)}
          </ol>
          <p>{ROUTER_UNDO}</p>
          <h3>On a phone (covers mobile data too)</h3>
          {PHONE_STEPS.map((step) => <p key={step.id}><strong>{step.title}.</strong> {step.text}</p>)}
          <p>
            Source: <a href={SETUP_SOURCE.url}>Cloudflare&apos;s 1.1.1.1 set-up guide</a>. Last checked{" "}
            <time dateTime={SOURCES_LAST_CHECKED}>7 December 2026</time>.
          </p>
        </div>
      </details>
    </div>
  );
}

function nextSteps(decision: CheckDecision): string[] {
  const unread = unreadSites(decision);
  switch (decision.headline) {
    case "block-observed":
      return [
        "This browser on this network is filtered for the test sites.",
        "To see where the filter sits, run the check again on the other network (home network check, below).",
      ];
    case "expected-block-absent": {
      const addresses = decision.expectation === "other" ? null : filterAddresses[decision.expectation];
      return [
        "If you set the filter up in the last few minutes, wait five minutes and run the check again.",
        ...(addresses ? [`Check the filter addresses are ${addresses}.`] : []),
        "A browser's own secure DNS setting, a VPN, or iCloud Private Relay in Safari can each go around a network filter. Check whether this browser uses one.",
      ];
    }
    case "no-block-observed":
      return [
        "That doesn't show your filter is off: it may use its own list, which might not include these test sites.",
        "Check the filter in its own app or account page.",
      ];
    case "could-not-verify":
      return [...unread, "Run the check again. If it keeps happening, try another network."];
  }
}

function CheckResult({ decision, run, headingId, onAgain }: {
  decision: CheckDecision;
  run: SavedRun;
  headingId: string;
  onAgain: () => void;
}) {
  const observations: ResultObservation[] = CATEGORIES.flatMap((category) => {
    const text = siteObservation(category, decision);
    return text ? [{ id: category, mode: "observed-test" as const, name: CHECK_NAME, text }] : [];
  });
  const steps = nextSteps(decision);
  return (
    <ResultCard
      headingId={headingId}
      title={headlines[decision.headline]}
      examined={`Cloudflare's malware and adult-content test sites, loaded by ${run.browser} on ${networkPhrase[run.network]}, ${dated(run.at)}. Filter you said you set up: ${EXPECTATIONS[decision.expectation].label}.`}
      observations={observations}
      unknown={unknownText}
      next={<ul className={styles.list}>{steps.map((step) => <li key={step}>{step}</li>)}</ul>}
      repeat="Run the check again on another network or in another browser to compare."
      actions={<button type="button" onClick={onAgain}>Run the check again</button>}
    />
  );
}
