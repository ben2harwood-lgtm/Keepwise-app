"use client";

import React, { useEffect } from "react";

function openAll() {
  document.querySelectorAll("main details:not(details details)").forEach((el) => el.setAttribute("open", ""));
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
          const root = document.documentElement;
          root.setAttribute("data-print-key", "");
          window.addEventListener("afterprint", () => root.removeAttribute("data-print-key"), { once: true });
          document.querySelectorAll("main details").forEach((el) => el.setAttribute("open", ""));
          window.print();
        }}
      >
        Print the adult answer sheet
      </button>
    </>
  );
}

/** Prints only the seven-day page, with its key, so it can be kept aside (Astra round 6, addendum 2). */
export function PrintLater() {
  return (
    <button
      type="button"
      className="button button-secondary"
      onClick={() => {
        const root = document.documentElement;
        root.setAttribute("data-print-later", "");
        window.addEventListener("afterprint", () => root.removeAttribute("data-print-later"), { once: true });
        document.querySelectorAll("#seven-days, #seven-days details").forEach((el) => el.setAttribute("open", ""));
        window.print();
      }}
    >
      Print the seven-day page
    </button>
  );
}
