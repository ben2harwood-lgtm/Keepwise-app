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
 * Site-wide skip link (red-team a11y, 18 Dec 2026). Pages render their own <main> without a shared id, so on each
 * page the first <main> is given id="main-content" and tabindex="-1". That keeps the target real for axe's
 * skip-link and region rules and for Lighthouse. Hidden until focused.
 */
export function SkipLink() {
  const pathname = usePathname();
  const [target, setTarget] = useState(TARGET);
  useEffect(() => {
    const found = markMainTarget();
    if (found) {
      setTarget(found.id || TARGET);
      return;
    }
    // Streamed pages (such as /account and /library) put their <main> in after this runs, so wait for it.
    const observer = new MutationObserver(() => {
      const main = markMainTarget();
      if (!main) return;
      observer.disconnect();
      setTarget(main.id || TARGET);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname]);
  return (
    <a
      className={styles.skip}
      href={`#${target}`}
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
