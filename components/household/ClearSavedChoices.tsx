"use client";

import React, { createContext, useContext } from "react";

/** What the browser check found. Set by BrowserBoundary.tsx, and empty until it has passed and the page is running. */
export type SignOut = {
  /** The browser has been checked. Until then nothing is said about signing out (R73 J01-10). */
  checked?: boolean;
  /** This browser holds an adult's saved plans and nobody is signed in. */
  hidden?: boolean;
  signedIn?: boolean;
  /** The server has just ended every sign-in, as asked in this tab. */
  everywhere?: boolean;
};
export const SignOutState = createContext<SignOut>({});

/** Where the server lands a browser when "Sign out everywhere" failed. */
export function saysStillSignedIn({ pathname, search }: { pathname: string; search: string }) {
  const params = new URLSearchParams(search);
  return (pathname === "/account" && params.get("result") === "still-signed-in") ||
    (pathname === "/sign-in" && params.get("reason") === "still-signed-in");
}
/** On every screen that replaces the page. Only ever drawn in the browser. */
export function StillSignedIn() {
  return saysStillSignedIn(window.location)
    ? <p role="alert">We could not sign you out everywhere, so your other devices may still be signed in. Please try again.</p> : null;
}
/** After a sign-out. Nothing when another tab has signed in since. */
export function SignedOutNotice({ everywhereLine }: { everywhereLine: string | null }) {
  const { checked, signedIn, everywhere } = useContext(SignOutState);
  return signedIn || !checked ? null : <p className="memo" role="status">{(everywhere && everywhereLine) || "You are signed out on this browser."}</p>;
}

/** On a button that says it clears the saved choices, so a press on it counts as asking for that (BrowserBoundary.tsx). */
export const ClearsField = () => <input type="hidden" name="clear" value="1" />;

export function ClearSavedChoices() {
  return <>
    <p>If you’ve deleted your account, or someone else uses this browser, you can clear them instead. This can’t be undone.</p>
    <form action="/auth/sign-out" method="post"><ClearsField />
      <button className="button button-secondary" type="submit">Sign out and clear saved choices</button>
    </form>
  </>;
}

/** For the sign-in page, which stays open while the plans are hidden. */
export function ClearHiddenChoices() {
  return useContext(SignOutState).hidden ? <section aria-label="Saved choices">
    <p>Saved choices are hidden because the session ended.</p>
    <ClearSavedChoices />
  </section> : null;
}

/** Before the email and the code, because either one can finish a sign-in to another account. */
export function OtherAccountClears({ line }: { line: string | false }) {
  return useContext(SignOutState).hidden && line ? <p>{line}</p> : null;
}
