"use client";
import React, { useId, useState } from "react";
import { fileMessage, saveFile } from "../../lib/files/output";
import { RECHECK_MONTHS, monthsLater, recheckCalendar, type RecheckMonths } from "../../lib/notices/ics";

/**
 * "Remind me to recheck" on a free guide (Team 12). Makes a calendar file in this browser. Nothing is
 * sent to KeepWise or kept here, and no email address is asked for. The file itself may sync to other devices, so the
 * result line never says that nothing left the browser. `done` is the fuller line, once it is approved.
 */
export function RecheckReminderForm({ title, path, warning, done }: { title: string; path: string; warning?: string; done?: string }) {
  const id = useId();
  const [months, setMonths] = useState<RecheckMonths>(6);
  const [note, setNote] = useState("");
  async function download() {
    try {
      const day = monthsLater(new Date(), months);
      const ics = recheckCalendar({ title, url: new URL(path, window.location.origin).href, day, uid: crypto.randomUUID(), now: new Date() });
      const outcome = await saveFile({ name: "keepwise-recheck.ics", type: "text/calendar", data: ics });
      const when = new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      setNote(fileMessage(outcome,
        done ?? `Calendar file ready for ${when}. Open it to add the reminder to your calendar.`,
        "We couldn’t make a calendar file in this browser."));
    } catch { setNote("We couldn’t make a calendar file in this browser."); }
  }
  return <section aria-labelledby={`${id}-h`}>
    <h2 id={`${id}-h`}>Remind me to recheck</h2>
    <p>Apps and phones change their settings with updates. Add a reminder to your own calendar to go through this guide again.</p>
    <p><label htmlFor={`${id}-m`}>Remind me in </label>
      <select id={`${id}-m`} value={months} onChange={(e) => setMonths(Number(e.target.value) as RecheckMonths)}>
        {RECHECK_MONTHS.map((m) => <option key={m} value={m}>{m === 12 ? "a year" : `${m} months`}</option>)}
      </select></p>
    {warning && <p id={`${id}-warning`}>{warning}</p>}
    <button type="button" aria-describedby={warning ? `${id}-warning` : undefined} className="button button-secondary" data-kw-save onClick={() => void download()}>Add to my calendar</button>
    <p role="status" aria-live="polite">{note}</p>
    <p>No email or account needed. KeepWise doesn’t see or keep this reminder.</p>
  </section>;
}
