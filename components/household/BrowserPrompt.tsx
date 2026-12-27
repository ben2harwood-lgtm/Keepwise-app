import React from "react";
import { ClearSavedChoices, saysStillSignedIn, StillSignedIn } from "./ClearSavedChoices";
import type { GateWords } from "../../lib/household/gate-words";
import type { Choice } from "../../lib/household/browser-privacy";

export default function BrowserPrompt({ choose }: {
  /** Only for the screen shown when this one can't be loaded. */
  words?: GateWords;
  choose: ((answer: Choice) => void) | null;
}) {
  return <main className="section"><div className="container narrow">
    {!choose ? <>
      <h1>Sign in to continue</h1>
      <StillSignedIn />
      <p>Saved choices are hidden because the session ended.</p>
      <a className="button button-primary" href={saysStillSignedIn(window.location) ? "/sign-in?reason=still-signed-in&next=/account" : "/sign-in"}>Sign in</a>
      <ClearSavedChoices />
    </> : <>
      <h1>Are the choices saved in this browser yours?</h1>
      <StillSignedIn />
      <p>Only include choices you made yourself. Starting fresh removes the saved choices and progress from this browser.</p>
      <button className="button button-primary" onClick={() => choose("attach")}>Use my saved choices</button>{" "}
      <button className="button button-secondary" onClick={() => choose("discard")}>Clear and start fresh</button>
      <form action="/auth/sign-out" method="post">
        <button className="button button-secondary" type="submit">Sign out</button>
      </form>
    </>}
  </div></main>;
}
