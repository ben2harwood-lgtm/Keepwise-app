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
export function CalendarReminderButton({ date, kind = "review", context, className = "button button-secondary", style, words }: {
  date: string | null | undefined;
  kind?: CalendarReminderKind;
  /** Screen-reader context, for example the task name, so several buttons on a page stay distinct. */
  context?: string;
  className?: string;
  style?: React.CSSProperties;
  /** The page's own result lines, in place of the shared ones (the dashboard's What's due this week, Astra B01 J01-12). */
  words?: { done: string; failed: (date: string) => string };
}) {
  const [message, setMessage] = useState("");
  if (!date || !validDay(date)) return null;
  return <>
    <button type="button" className={className} style={style} data-kw-save onClick={async () => {
      const failed = words ? words.failed(date) : "Could not prepare the calendar file in this browser.";
      try {
        setMessage(fileMessage(await downloadCalendarReminder(date, kind),
          words ? words.done : "Calendar file prepared. Open it in your calendar app to add the date. Nothing was sent anywhere.", failed));
      } catch {
        setMessage(failed);
      }
    }}>
      Add {kind === "recheck" ? "recheck" : "review"} date to calendar{context && <span className="visually-hidden"> · {context}</span>}
    </button>
    <span role="status">{message}</span>
  </>;
}
