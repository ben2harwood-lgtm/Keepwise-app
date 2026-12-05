"use client";

import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { contexts, remainingSurfaces, surfaceIds, surfaces, type Context, type Surface } from "../rehearsal";

const actions: Record<Exclude<Surface, "account">, string> = {
  tabs: "Close the pretend tab",
  notification: "Hide the pretend lock-screen preview",
  download: "Put away the pretend downloaded file",
};

export default function SharedDeviceHandBack() {
  const [context, setContext] = useState<Context | null>(null);
  const [choices, setChoices] = useState<ReadonlySet<Surface>>(new Set());
  const [ended, setEnded] = useState(false);
  const chooser = useRef<HTMLButtonElement | null>(null);
  const rehearsalHeading = useRef<HTMLHeadingElement>(null);
  const surfaceList = useRef<HTMLUListElement>(null);
  const button = "button button-secondary";

  useEffect(() => {
    function clear() {
      flushSync(() => {
        setContext(null);
        setChoices(new Set());
        setEnded(false);
      });
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) clear();
    }
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restore);
    };
  }, []);

  const remaining = context ? remainingSurfaces(context, choices) : [];

  return <>
    <p>Practise with a made-up account, tab, notification and file. Your choices stay on this page while you practise.</p>
    <fieldset>
      <legend>Choose a pretend device</legend>
      {(Object.keys(contexts) as Context[]).map((id) => <div key={id}>
        <button type="button" className={button} aria-pressed={context === id} onClick={(event) => {
          chooser.current = event.currentTarget;
          setContext(id);
          setChoices(new Set());
          setEnded(false);
        }}>{contexts[id].title}</button>
      </div>)}
    </fieldset>
    {context && <>
      <h2 ref={rehearsalHeading} tabIndex={-1}>
        {remaining.length ? "Pretend device" : "All four fictional surfaces have been handled."}
      </h2>
      <ul ref={surfaceList}>
        {surfaceIds.map((surface) => <li key={surface}>
          <strong>{surfaces[surface].title}</strong>
          {remaining.includes(surface) ? <>
            <p>{surfaces[surface].example}</p>
            <button type="button" className={button} onClick={() => {
              flushSync(() => setChoices((prior) => new Set([...prior, surface])));
              (surfaceList.current?.querySelector("button") ?? rehearsalHeading.current)?.focus();
            }}>
              {surface === "account" ? contexts[context].account : actions[surface]}
            </button>
          </> : <p>{surface === "tabs" && !choices.has("tabs")
            ? "The pretend tab closed with the guest window." : "Handled in this rehearsal."}</p>}
        </li>)}
      </ul>
      <p role="status">{remaining.length ? "Still visible in this rehearsal: " + remaining.map((item) => surfaces[item].title).join(", ") + "." : ""}</p>
      <button type="button" className={button} onClick={() => {
        flushSync(() => {
          setContext(null);
          setChoices(new Set());
          setEnded(true);
        });
        chooser.current?.focus();
      }}>End and clear practice</button>
    </>}
    <p role="status">{ended ? "This page’s temporary practice choices were cleared." : ""}</p>
    <section aria-label="Checks for the adult">
      <h2>What to check on your own device</h2>
      <ul>
        <li>Which device or browser profile opens for the next person?</li>
        <li>Which tabs or signed-in apps can that person still open?</li>
        <li>What shows when a notification arrives on the lock screen?</li>
        <li>Which downloaded copies are still in folders the next person can open?</li>
      </ul>
      <p>These are checks for you to make. This rehearsal has no access to those surfaces.</p>
    </section>
  </>;
}
