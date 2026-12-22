import React from "react";
import type { Message } from "./types";
import styles from "./SessionPlayer.module.css";

/**
 * The player supplies its usual buttons. Nothing here opens a real contact or call.
 * Stop sits with the player's controls above the phone, never inside it, where it read like an answer or an end-call button
 * (child walk-through, 22 Dec 2026).
 */
export function PhoneSurface({ message, children }: {
  message?: Message;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.phone} aria-labelledby="phone-practice">
      <div className={styles.phoneTop}>
        <div className={styles.phoneBar}>
          {message && <strong id="phone-sender">Made up · {message.from}</strong>}
        </div>
        {message && (
          // Reset the scroll position for a new message, but keep it for the matching contact step.
          <blockquote key={message.text} className={styles.bubble} tabIndex={0} aria-labelledby="phone-sender">
            {message.text}
          </blockquote>
        )}
      </div>
      {children}
    </section>
  );
}
