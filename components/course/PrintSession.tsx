"use client";

import React, { useEffect } from "react";
import { inStoreApp, printPage } from "../../lib/files/output";

function closeKeys() {
  document.querySelectorAll("main [id^=route-] details").forEach(el => el.removeAttribute("open"));
}

function openAll() {
  document.querySelectorAll("main details").forEach((el) => el.setAttribute("open", ""));
}

/** Prints the paper session with every route open, whether printed from this button or the browser menu. */
export function PrintSession({ separateKeys = false }: { separateKeys?: boolean }) {
  useEffect(() => {
    window.addEventListener("beforeprint", openAll);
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
      data-kw-print
      onClick={async () => {
        openAll();
        await printPage();
        // The app's print sheet fires no afterprint event.
        if (separateKeys && inStoreApp()) closeKeys();
      }}
    >
      Print this session
    </button>
  );
}
