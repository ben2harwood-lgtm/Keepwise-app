"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import styles from "./SkipLink.module.css";

const TARGET = "main-content";

/**
 * Give the page's first <main> the skip link's target id (keeping an id it already has, such as /start's
 * "no-plan") and make it focusable. Returns it, or null.
 */
export function markMainTarget(doc: Document = document): HTMLElement | null {
  const main = doc.getElementById(TARGET) ?? doc.querySelector("main");
  if (!main) return null;
  if (!main.id) main.id = TARGET;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  return main;
}

/**
 * Mark the page's <main> now and whenever the page changes, and report its id, or null when there is none. Streamed
 * pages (such as /account and /library) put their <main> in late, and React can swap it for a new one while the
 * saved-choices check finishes, so marking it once isn't enough. Returns a function that stops watching.
 */
export function watchMainTarget(onTarget: (id: string | null) => void): () => void {
  let wait: ReturnType<typeof setTimeout> | undefined;
  let tries = 0;
  const mark = (retry = false) => {
    clearTimeout(wait);
    if (!retry) tries = 0;
    const main = document.getElementById(TARGET) ?? document.querySelector("main");
    // A page held back from hydrating (BrowserBoundary) still has the server's <main>: an id or tabindex added now
    // doesn't match the server HTML, and React warns. Hydrating changes nothing in the page, so look again until
    // React has it: every 100ms at first, then once a second for a page that hydrates slowly.
    if (main && heldByReact(main)) {
      wait = setTimeout(() => mark(true), tries++ < QUICK_TRIES ? 100 : 1000);
      return;
    }
    onTarget(markMainTarget()?.id ?? null);
  };
  mark();
  const observer = new MutationObserver(() => mark());
  observer.observe(document.body, { childList: true, subtree: true });
  return () => { clearTimeout(wait); observer.disconnect(); };
}

/** Where the skip link goes when pressed. A <main> React still holds gets only tabindex="-1", so it can take focus
 * (a dev warning at that moment is fine); its id waits for React. */
export function skipTarget(): HTMLElement | null {
  const main = document.getElementById(TARGET) ?? document.querySelector("main");
  if (!main || !heldByReact(main)) return markMainTarget();
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  return main as HTMLElement;
}

/** How many quick looks (100ms apart) a <main> React still holds gets before the once-a-second ones. */
const QUICK_TRIES = 30;

/** React runs this page (its <body> is React's) but hasn't reached this element yet. */
function heldByReact(element: Element): boolean {
  const react = (node: object) => Object.keys(node).some((key) => key.startsWith("__reactFiber$"));
  return !!document.body && react(document.body) && !react(element);
}

/**
 * Site-wide skip link (red-team a11y, 18 Dec 2026). Pages render their own <main> without a shared id, so on each
 * page the first <main> is given id="main-content" and tabindex="-1". That keeps the target real for axe's
 * skip-link and region rules and for Lighthouse. Off screen until focused, and hidden on a page with no <main>, such as
 * the plain "not found" page, where there is nothing to skip to.
 */
export function SkipLink() {
  const pathname = usePathname();
  const [target, setTarget] = useState<string | null>(TARGET);
  useEffect(() => watchMainTarget(setTarget), [pathname]);
  return (
    <a
      className={styles.skip}
      href={`#${target ?? TARGET}`}
      hidden={target === null}
      onClick={(event) => {
        const main = skipTarget();
        if (!main) return;
        event.preventDefault();
        main.focus();
        main.scrollIntoView();
      }}
    >
      Skip to main content
    </a>
  );
}
