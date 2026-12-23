"use client";

import React, { useState } from "react";
import { validDay } from "../../../contracts/primitives";
import { downloadCalendarReminder } from "../download";
import type { CalendarReminderKind } from "../logic";
import { fileMessage } from "../../../lib/files/output";

/**
 * KW134: any saved review or recheck date can become a calendar file. Shown only for a saved, valid date.
 * Nothing is sent anywhere: the file is made in the browser and the adult opens it in their own calendar.
 */
export function CalendarReminderButton({ date, kind = "review", context, className = "button button-secondary", style }: {
  date: string | null | undefined;
  kind?: CalendarReminderKind;
  /** Screen-reader context, for example the task name, so several buttons on a page stay distinct. */
  context?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [message, setMessage] = useState("");
  if (!date || !validDay(date)) return null;
  return <>
    <button type="button" className={className} style={style} data-kw-save onClick={async () => {
      try {
        setMessage(fileMessage(await downloadCalendarReminder(date, kind),
          "Calendar file prepared. Open it in your calendar app to add the date. Nothing was sent anywhere.",
          "Could not prepare the calendar file in this browser."));
      } catch {
        setMessage("Could not prepare the calendar file in this browser.");
      }
    }}>
      Add {kind === "recheck" ? "recheck" : "review"} date to calendar{context && <span className="visually-hidden"> · {context}</span>}
    </button>
    <span role="status">{message}</span>
  </>;
}
