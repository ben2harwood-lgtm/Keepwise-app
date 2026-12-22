import React from "react";

/**
 * The one disclosure wording for every course surface (player, paper, first session, session pages).
 * It matches "For the adult running a session" in docs/content/course/README.md. Change it there and here together.
 */
export const DISCLOSURE_SAY = "Thank you for telling me. We can stop. Let\u2019s find someone who can help.";

export function Disclosure({ numberClass }: { numberClass?: string }) {
  return (
    <>
      If your child tells you something worrying (about a person, a message, an image, or how they feel), say: &ldquo;{DISCLOSURE_SAY}&rdquo; Then stop the session. Don&rsquo;t ask for details.
      {" "}Children can call Childline free on <span className={numberClass}>0800 1111</span>. If someone is in danger now, <a href="/emergency">see what to do now</a>.
    </>
  );
}
