"use client";
import React, { useState } from "react";
import { mayRemove, setAnswers } from "../../lib/first-phone/browser";
import { STORAGE_KEY } from "../../lib/first-phone/choices";
import { inTurn } from "../../lib/first-phone/lock";
import { PROGRESS_KEY } from "../../lib/first-phone/progress";
/** Only the two existing first-phone records. Never clears unrelated app or auth storage. */
export function BrowserPrivacy({ warning = "" }: { warning?: string } = {}) {
  const [message, setMessage] = useState("");
  return <div><p>This clears saved First Phone answers and completion ticks for every plan in this browser profile, plus temporary answers in this tab. Close other open KeepWise tabs too, as they may still show answers. Downloads and copies on other devices stay where they are. This does not delete your adult account or purchase records.</p>
    <button className="button button-secondary" onClick={() => void inTurn((alone) => {
      try {
        mayRemove(alone);
        // The ticks go even when the answers won't, and the parent is told what is left.
        try { setAnswers(null); } finally { window.localStorage.removeItem(PROGRESS_KEY); }
        if (window.localStorage.getItem(STORAGE_KEY) !== null || window.localStorage.getItem(PROGRESS_KEY) !== null) {
          throw new Error("Clear incomplete");
        }
        setMessage("First Phone answers and completion ticks cleared from this browser.");
      } catch { setMessage(`The browser could not clear this data. Use its site-data settings and check again.${warning}`); }
    })}>Clear First Phone browser data</button><p role="status">{message}</p></div>;
}
