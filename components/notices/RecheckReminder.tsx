"use client";
import React, { useId, useState } from "react";
import { RECHECK_MONTHS, monthsLater, recheckCalendar, type RecheckMonths } from "../../lib/notices/ics";

/**
 * "Remind me to recheck" on a free guide (Team 12). Makes a calendar file in this browser. Nothing is
 * sent to KeepWise or kept here, and no email address is asked for.
 */
export function RecheckReminder({ title, path }: { title: string; path: string }) {
  const id = useId();
  const [months, setMonths] = useState<RecheckMonths>(6);
  const [note, setNote] = useState("");
  function download() {
    try {
      const day = monthsLater(new Date(), months);
      const ics = recheckCalendar({ title, url: new URL(path, window.location.origin).href, day, uid: crypto.randomUUID(), now: new Date() });
      const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = "keepwise-recheck.ics";
      try { document.body.append(link); link.click(); } finally { link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
      const when = new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      setNote(`Calendar file ready for ${when}. Open it to add the reminder to your calendar. Nothing was sent anywhere.`);
    } catch { setNote("We couldn’t make a calendar file in this browser."); }
  }
  return <section aria-labelledby={`${id}-h`}>
    <h2 id={`${id}-h`}>Remind me to recheck</h2>
    <p>Apps and phones change their settings with updates. Add a reminder to your own calendar to go through this guide again.</p>
    <p><label htmlFor={`${id}-m`}>Remind me in </label>
      <select id={`${id}-m`} value={months} onChange={(e) => setMonths(Number(e.target.value) as RecheckMonths)}>
        {RECHECK_MONTHS.map((m) => <option key={m} value={m}>{m === 12 ? "a year" : `${m} months`}</option>)}
      </select></p>
    <p id={`${id}-warning`}>Anyone who can see a shared calendar could see the guide title and link. Choose a private calendar if you want to keep the topic private.</p>
    <button type="button" aria-describedby={`${id}-warning`} className="button button-secondary" onClick={download}>Add to my calendar</button>
    <p role="status" aria-live="polite">{note}</p>
    <p>No email or account needed. KeepWise doesn’t see or keep this reminder.</p>
  </section>;
}
