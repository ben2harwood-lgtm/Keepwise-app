"use client";

import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

type Checked = {
  /** The adult the browser check found, null for nobody. */
  adult: string | null;
  /** Whose page was there when it passed. */
  first?: string;
  /** What to do with a page made for someone else. */
  wrong: () => void;
  /** Asks the server again who is signed in. True only when it answers with the same adult, or nobody for nobody's page. */
  confirm: () => Promise<boolean>;
  /** Hears each later answer that it is still the same adult, whoever asked. Returns the way to stop. */
  answered: (heard: () => void) => () => void;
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
  // The rest of a slow page can arrive after the check, already drawn. It stays hidden (data-kw-sure, app/globals.css)
  // until the server has been asked (roll-44 Q03 J01-5). The first page is drawn before it is told what the check found,
  // so that is looked at each time, not remembered from then (roll-80 Q07 J01-2).
  const [told, setTold] = useState(() => !hydrating);
  const sure = told || !checked || checked.first === owner;
  const other = checked !== null && (checked.adult ?? "") !== owner;
  const unseen = checked !== null && !other && (shown !== children || !sure);
  const wrong = checked?.wrong;
  const confirm = checked?.confirm;
  const answered = checked?.answered;
  useEffect(() => { if (other) wrong?.(); }, [other, wrong]);
  useEffect(() => {
    if (!unseen || !confirm || !answered) return;
    let gone = false;
    let unconfirmed = false;
    const show = () => { if (!gone) { setShown(children); setTold(true); } };
    void confirm().then((same) => { if (same) show(); else unconfirmed = true; });
    // Without an answer then, the next one was asked for after this arrived, so it counts (Q03 J01-11).
    const stop = answered(() => { if (unconfirmed) show(); });
    return () => { gone = true; stop(); };
  }, [unseen, confirm, answered, children]);
  return <div data-kw-adult={owner} data-kw-sure={!hydrating && sure && !other ? "" : undefined} style={{ display: "contents" }}>{other ? null : checked ? shown : children}</div>;
}
