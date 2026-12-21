import React from "react";
import { DISCLOSURE_SAY, DISCLOSURE_STEPS } from "./help";

/**
 * The one disclosure wording for every course surface (player, paper, first session, session pages).
 * It matches "For the adult running a session" in docs/content/course/README.md. Change it there and here together.
 */
export { DISCLOSURE_SAY };

export function Disclosure({ numberClass }: { numberClass?: string }) {
  return (
    <>
      If your child tells you something worrying (about a person, a message, an image, or how they feel), stop the activity and say: &ldquo;{DISCLOSURE_SAY}&rdquo;
      {" "}{DISCLOSURE_STEPS[0]} {DISCLOSURE_STEPS[1]}
      {" "}If you suspect abuse, contact your local children&rsquo;s services (in Scotland, your council&rsquo;s social work service; in Northern Ireland, the Gateway team at your local Health and Social Care Trust) or the police on <span className={numberClass}>101</span>. For advice about a child, call the NSPCC Helpline on <span className={numberClass}>0808 800 5000</span>, Monday to Friday, 10am to 4pm.
      {" "}Children can call Childline free on <span className={numberClass}>0800 1111</span>. <a href="/emergency">See what to do now</a>.
    </>
  );
}
