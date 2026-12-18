"use client";

import React, { useEffect } from "react";
import { usePathname } from "next/navigation";
import styles from "./SkipLink.module.css";

const TARGET = "main-content";

/** Give the page's first <main> the skip link's target id and make it focusable. Returns it, or null. */
export function markMainTarget(doc: Document = document): HTMLElement | null {
  const main = doc.getElementById(TARGET) ?? doc.querySelector("main");
  if (!main) return null;
  if (!main.id) main.id = TARGET;
  if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
  return main;
}

/**
 * Site-wide skip link (red-team a11y, 18 Dec 2026). Pages render their own <main> without a shared id, so on each
 * page the first <main> is given id="main-content" and tabindex="-1". That keeps the target real for axe's
 * skip-link and region rules and for Lighthouse. Hidden until focused.
 */
export function SkipLink() {
  const pathname = usePathname();
  useEffect(() => {
    markMainTarget();
  }, [pathname]);
  return (
    <a
      className={styles.skip}
      href={`#${TARGET}`}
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
