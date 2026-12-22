"use client";

import { useState, type FormEvent } from "react";
import { validDay } from "../../../contracts/primitives";
import { downloadCalendarReminder } from "../download";
import type { CalendarReminderKind } from "../logic";
import { fileMessage } from "../../../lib/files/output";

export default function CalendarReminderPreview() {
  const [date, setDate] = useState("2027-01-14");
  const [kind, setKind] = useState<CalendarReminderKind>("review");
  const [message, setMessage] = useState("");

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validDay(date)) {
      setMessage("Choose a valid review or recheck date.");
      return;
    }

    try {
      setMessage(fileMessage(await downloadCalendarReminder(date, kind),
        "Calendar file prepared. Open it in your calendar app to add the event.",
        "Could not prepare the calendar file in this browser."));
    } catch {
      setMessage("Could not prepare the calendar file in this browser.");
    }
  }

  return (
    <form onSubmit={download}>
      <p>Use the example date or choose a day to add to your calendar.</p>
      <p>
        <label>
          Date{" "}
          <input
            type="date"
            required
            min="0100-01-01"
            max="9999-12-31"
            value={date}
            onChange={(event) => { setDate(event.currentTarget.value); setMessage(""); }}
          />
        </label>
      </p>
      <p>
        <label>
          Reminder type{" "}
          <select
            value={kind}
            onChange={(event) => {
              setKind(event.currentTarget.value === "recheck" ? "recheck" : "review");
              setMessage("");
            }}
          >
            <option value="review">Household review</option>
            <option value="recheck">Household recheck</option>
          </select>
        </label>
      </p>
      <button className="button button-secondary" type="submit" data-kw-save>Download calendar file</button>
      <p role="status">{message}</p>
    </form>
  );
}
