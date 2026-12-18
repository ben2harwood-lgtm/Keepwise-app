"use client";

import React from "react";
import styles from "./SkipLink.module.css";

/**
 * Site-wide skip link (red-team a11y, 18 Dec 2026). Pages render their own <main> without a shared id, so the link
 * moves focus to the first <main> on the page. Hidden until focused.
 */
export function SkipLink() {
  return (
    <a
      className={styles.skip}
      href="#main-content"
      onClick={(event) => {
        const main = document.querySelector("main");
        if (!main) return;
        event.preventDefault();
        if (!main.id) main.id = "main-content";
        if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
        main.focus();
        main.scrollIntoView();
      }}
    >
      Skip to main content
    </a>
  );
}
