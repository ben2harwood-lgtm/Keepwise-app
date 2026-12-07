"use client";

import React, { useEffect, useRef, useState } from "react";
import { ROUTES, TELLS, type Option, type Route, type Step } from "./session-01";
import styles from "./SessionPlayer.module.css";

/**
 * Plays session 1 of the family course (Team 8). Everything lives in this component's memory:
 * no storage, no cookies, nothing sent. Leaving the page forgets it, by design.
 */

type Picked = { label: string; option: Option } | null;

export function SessionPlayer() {
  const [route, setRoute] = useState<Route | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Picked>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);

  useEffect(() => {
    // Move focus to the new step's heading, but not on first page load.
    if (!started.current) return;
    heading.current?.focus();
  }, [route, index]);

  function chooseRoute(next: Route | null) {
    started.current = true;
    setRoute(next);
    setIndex(0);
    setPicked(null);
  }

  function advance() {
    setIndex((value) => value + 1);
    setPicked(null);
  }

  if (!route) {
    return (
      <section className={`kw-glass ${styles.panel}`} aria-labelledby="choose-route">
        <h2 id="choose-route" ref={heading} tabIndex={-1} className={styles.stepTitle}>
          Who&apos;s doing this together?
        </h2>
        <p className={styles.text}>Pick the route that fits the youngest person taking part. You can switch at any time.</p>
        <ul className={styles.routes}>
          {ROUTES.map((option) => (
            <li key={option.id}>
              <button type="button" className={styles.routeButton} onClick={() => chooseRoute(option)}>
                <span className={styles.routeName}>{option.name}</span>
                <span className={styles.routeAges}>{option.ages}</span>
                <span className={styles.routeHow}>{option.how}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  const step = route.steps[index];
  const total = route.steps.length;

  return (
    <section className={`kw-glass ${styles.panel}`} aria-labelledby="session-step">
      <div className={styles.topline}>
        <p className={styles.progress}>
          {route.name} · Step {index + 1} of {total}
        </p>
        <button type="button" className={styles.textButton} onClick={() => chooseRoute(null)}>
          Change route
        </button>
      </div>
      <div className={styles.bar} aria-hidden="true">
        <span style={{ width: `${((index + 1) / total) * 100}%` }} />
      </div>

      <h2 id="session-step" ref={heading} tabIndex={-1} className={styles.stepTitle}>
        {step.title}
      </h2>

      <StepBody step={step} picked={picked} onPick={setPicked} onRetry={() => setPicked(null)} onNext={advance} />

      {step.kind === "end" && (
        <div className={styles.actions}>
          {/* A plain link keeps next/link's router code out of this page's bundle (TBT budget). */}
          <a className="button button-primary" href="/code-word">
            Make and print the free callback card
          </a>
          <button type="button" className="button button-secondary" onClick={() => chooseRoute(route)}>
            Play this route again
          </button>
          <button type="button" className={styles.textButton} onClick={() => chooseRoute(null)}>
            Try another route
          </button>
        </div>
      )}
    </section>
  );
}

function StepBody({
  step,
  picked,
  onPick,
  onRetry,
  onNext,
}: {
  step: Step;
  picked: Picked;
  onPick: (value: Picked) => void;
  onRetry: () => void;
  onNext: () => void;
}) {
  if (step.kind === "read" || step.kind === "end") {
    return (
      <>
        {step.body.map((line) => (
          <p key={line} className={styles.text}>
            {line}
          </p>
        ))}
        {step.kind === "read" && step.tells && <Tells />}
        {step.kind === "read" && (
          <div className={styles.actions}>
            <button type="button" className="button button-primary" onClick={onNext}>
              Continue
            </button>
          </div>
        )}
      </>
    );
  }

  const options = step.kind === "choice" ? step.options : step.contacts;
  const lead = step.lead;
  const resolved = picked?.option.outcome === "next";

  return (
    <>
      {lead && <p className={styles.text}>{lead}</p>}
      {step.kind === "choice" && step.message && (
        <figure className={styles.message}>
          <figcaption className={styles.messageFrom}>
            <span className={styles.srOnly}>Made-up message from </span>
            {step.message.from}
          </figcaption>
          <blockquote className={styles.bubble}>{step.message.text}</blockquote>
        </figure>
      )}

      <div
        role="group"
        aria-label={step.kind === "contacts" ? "Contacts" : "What do you do?"}
        className={step.kind === "contacts" ? styles.contacts : styles.options}
      >
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            className={step.kind === "contacts" ? styles.contact : styles.option}
            aria-pressed={picked?.label === option.label}
            disabled={resolved && picked?.label !== option.label}
            onClick={() => onPick({ label: option.label, option })}
          >
            {step.kind === "contacts" && (
              <span className={styles.avatar} aria-hidden="true">
                {option.label.charAt(0)}
              </span>
            )}
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      <div aria-live="polite" className={styles.live}>
        {picked && (
          <div className={`${styles.feedback} ${styles[picked.option.outcome]}`}>
            <p>{picked.option.feedback}</p>
            {resolved && step.kind === "contacts" && (
              <ul className={styles.after}>
                {step.after.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className={styles.actions}>
        {picked?.option.outcome === "retry" && (
          <button type="button" className="button button-secondary" onClick={onRetry}>
            Rewind and try again
          </button>
        )}
        {resolved && (
          <button type="button" className="button button-primary" onClick={onNext}>
            Continue
          </button>
        )}
      </div>
    </>
  );
}

function Tells() {
  return (
    <ul className={styles.tells} aria-label="Four things to look out for">
      {TELLS.map((tell) => (
        <li key={tell.name} className={styles.tell}>
          <strong>{tell.name}</strong>
          <span>{tell.note}</span>
        </li>
      ))}
    </ul>
  );
}
