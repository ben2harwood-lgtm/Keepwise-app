"use client";
import React, { useState } from "react";
import { setAnswers } from "../../lib/first-phone/browser";
import { STORAGE_KEY } from "../../lib/first-phone/choices";
import { PROGRESS_KEY } from "../../lib/first-phone/progress";
/** Only the two existing first-phone records. Never clears unrelated app or auth storage. */
export function BrowserPrivacy() {
  const [message, setMessage] = useState("");
  return <div><p>Clearing removes the First Phone answers and completion ticks for all First Phone plans in this browser. This does not delete your adult account or purchase records.</p>
    <button className="button button-secondary" onClick={() => {
      try {
        setAnswers(null);
        window.localStorage.removeItem(PROGRESS_KEY);
        if (window.localStorage.getItem(STORAGE_KEY) !== null || window.localStorage.getItem(PROGRESS_KEY) !== null) {
          throw new Error("Clear incomplete");
        }
        setMessage("First Phone answers and completion ticks cleared from this browser.");
      } catch { setMessage("The browser could not clear this data. Use its site-data settings and check again."); }
    }}>Clear First Phone browser data</button><p role="status">{message}</p></div>;
}
