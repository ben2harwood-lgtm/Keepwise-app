"use client";

import React, { useEffect } from "react";

// The reserved seven-day case never opens with the rest of the session (Astra round 7, finding 12).
const LATER = "#seven-days, #seven-days details";

function openAll() {
  document.querySelectorAll("main details:not(details details)").forEach((el) => { if (!el.matches(LATER)) el.setAttribute("open", ""); });
}

/** Opens the matching sections for one print, then puts every section back as it was, printed or cancelled. */
function printWith(attribute: string, selector: string) {
  const root = document.documentElement;
  const all = [...document.querySelectorAll<HTMLDetailsElement>("main details")];
  const before = all.map((el) => el.open);
  document.querySelectorAll(selector).forEach((el) => el.setAttribute("open", ""));
  root.setAttribute(attribute, "");
  window.addEventListener("afterprint", () => {
    root.removeAttribute(attribute);
    all.forEach((el, i) => { el.open = before[i]; });
  }, { once: true });
  window.print();
}

/** Prints the paper session with every route open, whether printed from this button or the browser menu. */
export function PrintSession({ separateKeys = false }: { separateKeys?: boolean }) {
  useEffect(() => {
    window.addEventListener("beforeprint", openAll);
    function closeKeys() {
      document.querySelectorAll("main [id^=route-] details").forEach(el => el.removeAttribute("open"));
    }
    if (separateKeys) window.addEventListener("afterprint", closeKeys);
    return () => {
      window.removeEventListener("beforeprint", openAll);
      window.removeEventListener("afterprint", closeKeys);
    };
  }, [separateKeys]);
  return (
    <>
      <button
        type="button"
        className="button button-primary"
        onClick={() => {
          openAll();
          window.print();
        }}
      >
        Print this session
      </button>{" "}
      <button
        type="button"
        className="button button-secondary"
        onClick={() => {
          // A separate adult answer sheet, so a family with no second screen keeps the feedback (Astra round 3, 16).
          printWith("data-print-key", "main details:not(#seven-days, #seven-days details)");
        }}
      >
        Print the adult answer sheet
      </button>
    </>
  );
}

export const SEVEN_DAY_PRINT_NOTE = "For next week, print the separate question and adult answers now. Keep the question face down with the help sheet. Open it together next week.";

/** Prints the seven-day question with the help sheet, or its key on its own (Astra round 7, finding 12). */
export function PrintLater() {
  return (
    <>
      <p>{SEVEN_DAY_PRINT_NOTE}</p>
      <button type="button" className="button button-secondary" onClick={() => printWith("data-print-later", "#seven-days")}>
        Print the seven-day question
      </button>{" "}
      <button type="button" className="button button-secondary" onClick={() => printWith("data-print-later-key", LATER)}>
        Print next week’s adult answers
      </button>
    </>
  );
}
