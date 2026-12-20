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
    <button
      type="button"
      className="button button-primary"
      onClick={() => {
        openAll();
        window.print();
      }}
    >
      Print this session
    </button>
  );
}
