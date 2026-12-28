"use client";

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

type Checked = {
  /** The adult the browser check found, null for nobody. */
  adult: string | null;
  /** Whose page was there when it passed. */
  first?: string;
  /** What to do with a page made for someone else. */
  wrong: () => void;
  /** Asks the server again who is signed in. True when this page may stay. */
  confirm: () => Promise<boolean>;
};
export const CheckedAdult = createContext<Checked | null>(null);
const never = () => () => undefined;

/**
 * What the server made for one adult (R73 J01-1), or with an empty owner a page that says nobody is signed in.
 * BrowserBoundary.tsx reads the mark before it lets the first page go, and app/globals.css hides it until then.
 *
 * Anything that comes later, by a refresh or a new page, may have been on its way while someone else signed in. So what
 * is here stays as it is, with whatever is typed in it, and the new version shows only once the server has been asked
 * again and names the same adult (Astra Q12 J01-1).
 */
export function AdultPage({ owner, children }: { owner: string; children: React.ReactNode }) {
  const checked = useContext(CheckedAdult);
  const hydrating = useSyncExternalStore(never, () => false, () => true);
  const [shown, setShown] = useState<React.ReactNode>(() => !checked || hydrating ? children : null);
  // The rest of a slow page can arrive after the check, already drawn. It can't be held back, so it is checked at once.
  const [sure, setSure] = useState(() => !checked || !hydrating || checked.first === owner);
  const other = checked !== null && (checked.adult ?? "") !== owner;
  const unseen = checked !== null && !other && (shown !== children || !sure);
  const wrong = checked?.wrong;
  const confirm = checked?.confirm;
  useEffect(() => { if (other) wrong?.(); }, [other, wrong]);
  useEffect(() => {
    if (!unseen || !confirm) return;
    let gone = false;
    void confirm().then((same) => {
      if (gone || !same) return;
      setShown(children);
      setSure(true);
    });
    return () => { gone = true; };
  }, [unseen, confirm, children]);
  return <div data-kw-adult={owner} style={{ display: "contents" }}>{other ? null : checked ? shown : children}</div>;
}
