import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CalendarReminderButton } from "../../../features/calendar-reminders/ui/button";

const ROOT = join(__dirname, "../../..");

describe("KW134 calendar file for any saved review or recheck date", () => {
  it("shows a distinct button only for a saved, valid date", () => {
    const markup = renderToStaticMarkup(<CalendarReminderButton date="2027-01-14" kind="recheck" context="Review one device" />);
    expect(markup).toContain("Add recheck date to calendar");
    expect(markup).toContain('<span class="sr-only"> · Review one device</span>');
    expect(markup).toContain('role="status"');
    for (const date of [null, undefined, "", "2027-02-30", "soon"]) {
      expect(renderToStaticMarkup(<CalendarReminderButton date={date} />)).toBe("");
    }
    expect(renderToStaticMarkup(<CalendarReminderButton date="2027-01-14" />)).toContain("Add review date to calendar");
  });

  it("is offered wherever the household core saves a review date", () => {
    const coordination = readFileSync(join(ROOT, "features/household-coordination/ui/coordination.tsx"), "utf8");
    expect(coordination.match(/<CalendarReminderButton /g)).toHaveLength(2);
    const home = readFileSync(join(ROOT, "features/household-home/ui/home.tsx"), "utf8");
    expect(home).toContain("downloadCalendarReminder");
  });
});
