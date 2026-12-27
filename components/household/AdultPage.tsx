"use client";

import React, { createContext, useContext, useEffect } from "react";

/** The adult the browser check found, null for nobody, and what to do with a page made for someone else. */
export const CheckedAdult = createContext<{ adult: string | null; wrong: () => void } | null>(null);

/**
 * What the server made for one adult (R73 J01-1). BrowserBoundary.tsx reads the mark before it lets the first page go,
 * and app/globals.css hides it until then. A refresh or a new page is compared here as it is drawn, so another
 * adult's details never show.
 */
export function AdultPage({ owner, children }: { owner: string; children: React.ReactNode }) {
  const checked = useContext(CheckedAdult);
  const other = checked !== null && checked.adult !== owner;
  const wrong = checked?.wrong;
  useEffect(() => { if (other) wrong?.(); }, [other, wrong]);
  return <div data-kw-adult={owner} style={{ display: "contents" }}>{other ? null : children}</div>;
}
