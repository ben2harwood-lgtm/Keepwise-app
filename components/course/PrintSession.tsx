"use client";

import React, { useEffect } from "react";

function openAll() {
  document.querySelectorAll("main details").forEach((el) => el.setAttribute("open", ""));
}

/** Prints the paper session with every route open, whether printed from this button or the browser menu. */
export function PrintSession() {
  useEffect(() => {
    window.addEventListener("beforeprint", openAll);
    return () => window.removeEventListener("beforeprint", openAll);
  }, []);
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
