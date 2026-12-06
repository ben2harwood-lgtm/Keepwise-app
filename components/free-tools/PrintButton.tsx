"use client";
import React from "react";

/** Prints the page. The print stylesheet shows only the card or pact. */
export function PrintButton({ label = "Print", quiet = false }: { label?: string; quiet?: boolean }) {
  return (
    <button type="button" className={`button ${quiet ? "button-secondary" : "button-primary"}`} onClick={() => window.print()}>
      {label}
    </button>
  );
}
