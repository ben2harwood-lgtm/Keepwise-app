"use client";
import React from "react";
import { printPage } from "../../lib/files/output";

/** Prints the page. The print stylesheet shows only the card or pact. */
export function PrintButton({ label = "Print", quiet = false }: { label?: string; quiet?: boolean }) {
  return (
    <button type="button" className={`button ${quiet ? "button-secondary" : "button-primary"}`} data-kw-print onClick={() => void printPage()}>
      {label}
    </button>
  );
}
