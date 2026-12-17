"use client";

import React, { useEffect, useState } from "react";
import { countShareTap } from "../../lib/funnel-client";
import { CODE_WORD_JOIN } from "../../lib/launch";
import styles from "./FreeTools.module.css";

const invitation = "Can we agree a family code word face to face? Keep the word out of messages. Here’s our callback rule and a card to print:";

// No builder props. Only the site origin is needed, never the current query or fragment.
export function ShareToFamily() {
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  useEffect(() => setReady(true), []);

  const text = ready ? `${invitation} ${window.location.origin}${CODE_WORD_JOIN}` : "";
  const encoded = encodeURIComponent(text);

  async function share() {
    countShareTap();
    setStatus("");
    try {
      await navigator.share({ text });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("That share didn’t work. Try WhatsApp or SMS, or copy the message.");
    }
  }

  async function copy() {
    countShareTap();
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Message copied.");
    } catch {
      setStatus("Select the message above and copy it manually.");
    }
  }

  return (
    <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="send-family">
      <h2 id="send-family" className={styles.panelTitle}>Send to your family</h2>
      <div className={styles.panelBody}>
        <p>The message leaves out your word and everything you typed on the card.</p>
        {ready && (
          <>
            <p className={styles.callout}>{text}</p>
            <div className={styles.actions}>
              {typeof navigator.share === "function" && (
                <button className="button button-primary" type="button" onClick={share}>Share message</button>
              )}
              <a className="button button-secondary" href={`https://wa.me/?text=${encoded}`} onClick={() => countShareTap()} rel="noreferrer" target="_blank">WhatsApp</a>
              <a className="button button-secondary" href={`sms:?body=${encoded}`} onClick={() => countShareTap()}>SMS</a>
              <button className="button button-secondary" type="button" onClick={copy}>Copy text</button>
            </div>
            <p role="status">{status}</p>
          </>
        )}
        <fieldset className={styles.fieldset}>
          <legend className={styles.legend}>Who still needs one?</legend>
          <p className={styles.hint}>Tick who still needs a card. We don’t save these ticks.</p>
          <div className={styles.row}>
            {["Parent", "Grandparent", "Partner", "Older child"].map(role => (
              <label className={styles.choice} key={role}>
                <input type="checkbox" autoComplete="off" />
                <span>{role}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>
    </section>
  );
}
