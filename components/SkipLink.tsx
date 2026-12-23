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
  const mark = () => onTarget(markMainTarget()?.id ?? null);
  mark();
  const observer = new MutationObserver(mark);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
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
        const main = markMainTarget();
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
