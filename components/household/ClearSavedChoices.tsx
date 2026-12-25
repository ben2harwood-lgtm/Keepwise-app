"use client";

import React, { createContext, useContext } from "react";

/** True while this browser holds an adult's saved plans and nobody is signed in. Set by BrowserBoundary.tsx. */
export const HiddenChoices = createContext(false);

export function ClearSavedChoices() {
  return <>
    <p>If you’ve deleted your account, or someone else uses this browser, you can clear them instead. This can’t be undone.</p>
    <form action="/auth/sign-out" method="post">
      <button className="button button-secondary" type="submit">Sign out and clear saved choices</button>
    </form>
  </>;
}

/** For the sign-in page, which stays open while the plans are hidden. */
export function ClearHiddenChoices({ otherEmailClears = false }: { otherEmailClears?: boolean }) {
  return useContext(HiddenChoices) ? <section aria-label="Saved choices">
    <p>Saved choices are hidden because the session ended.</p>
    {otherEmailClears && <p>Signing in with a different email address deletes them from this browser.</p>}
    <ClearSavedChoices />
  </section> : null;
}
