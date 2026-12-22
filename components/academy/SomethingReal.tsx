import React from "react";
import styles from "./academy.module.css";

/**
 * What an adult says and does if something real comes up. The same words on every academy page, and the same words
 * as the course (components/course/Disclosure.tsx in PR 349). Once that merges, render that component here instead.
 */
const SAY = "If your child tells you something worrying (about a person, a message, an image, or how they feel), stop the activity and say: “Thank you for telling me. I’m listening. You did the right thing.”";
const DO = "If someone is in danger now, call 999 first. Otherwise, let them speak at their own pace, and ask only what you need to know to check whether anyone is in danger. Don’t investigate or confront anyone, and don’t promise to keep it secret. Don’t view, ask to see, save, screenshot, copy or forward any pictures or videos. Tell them who you’ll tell and what happens next.";
const HELP = "If you suspect abuse, contact your local children’s services (in Scotland, your council’s social work service; in Northern Ireland, the Gateway team at your local Health and Social Care Trust) or the police on 101. For advice about a child, call the NSPCC Helpline on 0808 800 5000, Monday to Friday, 10am to 4pm. Children can call Childline free on 0800 1111.";

export function SomethingReal() {
  return <p id="if-something-real" tabIndex={-1} className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>
    {SAY} {DO} {HELP} <a href="/emergency">See what to do now</a>.
  </p>;
}
