import React from "react";
import styles from "./academy.module.css";

export function DoneNoteYounger() {
  return <p className={styles.small} style={{ margin: "0 0 var(--kw-space-2)" }}>You don’t have to mark this done. If you do, this phone, tablet or computer will remember the activity and the date. Other people who use it might see them.</p>;
}
