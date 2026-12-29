"use client";
/**
 * Folded sections on the household page: a native <details> with a real heading in its summary, closed until opened.
 * A link to the fold's id, or to any id inside it (#backup, #routines, a step id), opens it and scrolls to the target,
 * on arrival and on a later hash change. Nothing is stored: a fold opens closed on every visit.
 */
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./household.module.css";
import { usePageCovered } from "./covered";

function hashTarget(): HTMLElement | null {
  const id = window.location?.hash.slice(1);
  if (!id) return null;
  try { return document.getElementById(decodeURIComponent(id)); } catch { return null; }
}

/** Open every fold around the element, so it can be seen, focused and scrolled to. */
export function revealFolds(target: Element | null) {
  for (let at = target?.parentElement?.closest("details") ?? null; at; at = at.parentElement?.closest("details") ?? null) {
    (at as HTMLDetailsElement).open = true;
  }
  if (target instanceof HTMLDetailsElement) target.open = true;
}

export function Fold({ id, title, headingId, hint, level = 2, className = "", children }: {
  /** The fold's own id, for links. */
  id: string;
  title: React.ReactNode;
  /** The heading's id, when other code already links or focuses it (#routines). */
  headingId?: string;
  /** One short plain line under the heading, shown while closed. */
  hint?: React.ReactNode;
  /** The heading level: 3 for a fold inside a section that has its own heading. */
  level?: 2 | 3;
  className?: string;
  children: React.ReactNode;
}) {
  const fold = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function reveal(scroll: boolean) {
      const target = hashTarget();
      if (!target || !fold.current?.contains(target)) return;
      revealFolds(target);
      if (scroll) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    }
    reveal(true);
    const onHash = () => reveal(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return <details id={id} ref={fold} className={`${styles.fold} ${className}`}>
    <summary className={styles.foldSummary}>
      <span className={styles.foldText}>
        {React.createElement(`h${level}`, { id: headingId, tabIndex: headingId ? -1 : undefined, className: styles.foldTitle }, title)}
        {hint && <span className={styles.foldHint}>{hint}</span>}
      </span>
    </summary>
    <div className={styles.foldBody}>{children}</div>
  </details>;
}

/**
 * Renders a modal dialog at the end of the page, so it still shows when the button that opens it sits in another
 * fold from the dialog's own place in the page (a closed <details> hides everything inside it, dialogs included).
 */
export function BodyPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const covered = usePageCovered();
  useEffect(() => setMounted(true), []);
  // Outside the page's hidden wrapper, so it goes while the account check covers the page (Astra roll-96 Q06 J01-1).
  if (!mounted || covered) return null;
  // Without a document (server tests) the dialog stays in its place.
  return typeof document === "undefined" || document.body?.nodeType !== 1 ? <>{children}</> : createPortal(children, document.body);
}

/**
 * A view that stands alone on the page (the carer brief, the shared rules for both homes, the large-type view):
 * while one is open, the page's other sections are hidden on screen and on paper.
 */
const SoloContext = createContext<(on: boolean) => void>(() => undefined);
export function SoloProvider({ children }: { children: (solo: boolean) => React.ReactNode }) {
  const [solo, setSolo] = useState(false);
  return <SoloContext.Provider value={setSolo}>{children(solo)}</SoloContext.Provider>;
}
/**
 * Asked before a menu link moves to a part of this page (#routines, #keep-a-copy): a standalone view that is showing
 * closes, so the part can be seen. True when a view made way, and the page needs a moment to show the rest again.
 */
export const SOLO_LEAVE = "keepwise:solo-leave";
export function leaveSolo(id: string): boolean {
  if (typeof window.dispatchEvent !== "function" || typeof CustomEvent !== "function") return false;
  return !window.dispatchEvent(new CustomEvent(SOLO_LEAVE, { cancelable: true, detail: id }));
}
/** Call with true while a standalone view is showing. */
export function useSolo(on: boolean) {
  const set = useContext(SoloContext);
  useEffect(() => {
    set(on);
    return () => set(false);
  }, [on, set]);
}
