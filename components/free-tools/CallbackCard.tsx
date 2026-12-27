import React from "react";
import styles from "./FreeTools.module.css";

export const CALLBACK_RULE =
  "If a call, voice note, text or video asks for money, a code, a password or secrecy, we stop and hang up. We never give anyone a code or a password. We call back on a number we already have, even if they sound right and even if they know our code word.";

export function BlankNumbers() {
  return (
    <dl className={styles.numbers}>
      <div><dt>Name</dt><dd>Number</dd></div>
      {[1, 2, 3].map(row => <div key={row}><dt>&nbsp;</dt><dd>&nbsp;</dd></div>)}
    </dl>
  );
}
