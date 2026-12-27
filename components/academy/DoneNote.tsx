import React from "react";
import styles from "./academy.module.css";

/** Beside anything that shows or saves progress: what it saves, before anyone presses it. */
export function DoneNote() {
  return <p className={styles.small} style={{ margin: "0 0 var(--kw-space-2)" }}>You can finish without marking this done. Marking it done saves the activity and the date in this browser, where anyone else using it may see them.</p>;
}

export function ProgressNote() {
  return <p className={styles.small} style={{ margin: 0 }}>Practice answers aren’t saved or sent. Marking an activity done is your choice. It saves the activity and the date in this browser, where anyone else using it may see them.</p>;
}
