"use client";
import { useEffect } from "react";

/** Opens the closed paper section when the page is printed. */
export function PrintOpen() {
  useEffect(() => {
    const open = () => document.querySelectorAll<HTMLDetailsElement>("details[data-print-open]").forEach((d) => { d.open = true; });
    window.addEventListener("beforeprint", open);
    return () => window.removeEventListener("beforeprint", open);
  }, []);
  return null;
}
