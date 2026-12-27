import React from "react";
import styles from "./academy.module.css";
import { DoneNoteYounger } from "./DoneNoteYounger";

/** Beside anything that shows or saves progress: what it saves, before anyone presses it. Ages 8 to 10 get plainer words. */
export function DoneNote({ track }: { track: string }) {
  if (track === "8-10") return <DoneNoteYounger />;
  return <p className={styles.small} style={{ margin: "0 0 var(--kw-space-2)" }}>You can finish without marking this done. Marking it done saves the activity and the date in this browser, where anyone else using it may see them.</p>;
}

export function ProgressNote() {
  return <p className={styles.small} style={{ margin: 0 }}>Practice answers aren’t saved or sent. Marking an activity done is your choice. It saves the activity and the date in this browser, where anyone else using it may see them.</p>;
}
