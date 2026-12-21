import React from "react";
import styles from "./academy.module.css";

/** What an adult says if something real comes up, and where to go. The same words on every academy page. */
export function SomethingReal() {
  return <p id="if-something-real" tabIndex={-1} className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>
    If a child tells you about something real, say: &ldquo;Thank you for telling me. We can stop. Let&apos;s find someone who can help.&rdquo; Anyone under 19 can call Childline free on 0800 1111. If someone is in danger now, call 999. See <a href="/emergency">what to do now</a>.
  </p>;
}
