import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { downloadCalendarReminder } from "../../../features/calendar-reminders/download";
import { calendarTextLine, createCalendarReminder } from "../../../features/calendar-reminders/logic";
import { manifest } from "../../../features/calendar-reminders/manifest";
import CalendarReminderPreview from "../../../features/calendar-reminders/ui";

const event = {
  date: "2028-02-29",
  createdAt: new Date("2026-11-27T15:12:09.036Z"),
  eventId: "982a9233-a005-4835-8414-9628c9ac4632",
};

describe("calendar reminders", () => {
  it("creates a single transparent all-day review event with CRLF lines", () => {
    expect(createCalendarReminder(event)).toBe([
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Household Calendar//Review Reminder//EN",
      "BEGIN:VEVENT",
      "UID:982a9233-a005-4835-8414-9628c9ac4632",
      "DTSTAMP:20261127T151209Z",
      "DTSTART;VALUE=DATE:20280229",
      "SUMMARY:Household review",
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
      "END:VCALENDAR",
      "",
    ].join("\r\n"));
  });

  it.each(["0100-01-01", "2027-03-28", "2027-10-31", "9999-12-31"])(
    "uses the exact recheck date %s without a time zone or household text",
    (date) => {
      const privateNote = "Private household detail";
      const reminder = { ...event, date, kind: "recheck" as const, privateNote };
      const content = createCalendarReminder(reminder);
      expect(content).toContain(`DTSTART;VALUE=DATE:${date.replace(/-/g, "")}\r\n`);
      expect(content).toContain("SUMMARY:Household recheck\r\n");
      expect(content).not.toMatch(/TZID|ATTENDEE|ORGANIZER|VALARM|METHOD|Private household detail/);
    },
  );

  it.each([
    "", "0099-12-31", "2027-02-29", "2100-02-29", "2027-04-31", "2027-00-01",
    "2027-13-01", "2027-1-01", "2027-01-01T00:00:00Z", "2027-01-01\r\nSUMMARY:other",
  ])("rejects noncanonical or impossible dates (%j)", (date) => {
    expect(() => createCalendarReminder({ ...event, date })).toThrow("Choose a valid review or recheck date.");
  });

  it("refuses invalid event metadata", () => {
    expect(() => createCalendarReminder({ ...event, eventId: `${event.eventId}\r\n` })).toThrow();
    expect(() => createCalendarReminder({ ...event, eventId: "private-name@example.invalid" })).toThrow();
    expect(() => createCalendarReminder({ ...event, createdAt: new Date("invalid") })).toThrow();
    expect(() => createCalendarReminder({ ...event, createdAt: new Date("+010000-01-01T00:00:00Z") })).toThrow();
  });

  it("escapes text delimiters and embedded CR, LF and CRLF without introducing properties", () => {
    expect(calendarTextLine("SUMMARY", "a,b;c\\d: e\rf\ng\r\nATTENDEE:x\u0000"))
      .toBe("SUMMARY:a\\,b\\;c\\\\d: e\\nf\\ng\\nATTENDEE:x");
  });

  it("folds UTF-8 on code-point boundaries and counts continuation whitespace", () => {
    const title = `${"a".repeat(66)}${"🎨é".repeat(40)}`;
    const content = calendarTextLine("SUMMARY", title);
    const lines = content.split("\r\n");
    expect(lines.length).toBeGreaterThan(2);
    expect(lines[0]).toBe(`SUMMARY:${"a".repeat(66)}`);
    expect(lines.slice(1).every((line) => line.startsWith(" "))).toBe(true);
    expect(lines.every((line) => Buffer.byteLength(line, "utf8") <= 75)).toBe(true);
    expect(content.replace(/\r\n /g, "")).toBe(`SUMMARY:${title}`);
  });

  it("declares a dark draft and renders labelled controls", () => {
    expect(parseCapabilityManifest(manifest)).toMatchObject({
      id: "KW134", slug: "calendar-reminders", reviewStatus: "withdrawn", release: "dark", dependencies: ["KW001"],
    });
    const markup = renderToStaticMarkup(createElement(CalendarReminderPreview));
    expect(markup).toContain("<label>Date <input type=\"date\"");
    expect(markup).toContain("<label>Reminder type <select>");
    expect(markup).toContain("Download calendar file");
    expect(markup).toContain('role="status"');
  });
});

describe("browser download", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function setupDownload() {
    vi.useFakeTimers();
    vi.setSystemTime(event.createdAt);
    const link = { href: "", download: "", click: vi.fn(), remove: vi.fn() };
    const createElement = vi.fn(() => link);
    const append = vi.fn();
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:synthetic-calendar");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const fetch = vi.fn();
    const setItem = vi.fn();
    vi.stubGlobal("crypto", { randomUUID: () => event.eventId });
    vi.stubGlobal("document", { createElement, body: { append } });
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("localStorage", { setItem });
    return { link, createElement, append, createObjectURL, revokeObjectURL, fetch, setItem };
  }

  it("downloads calendar bytes and releases the temporary anchor and object URL", async () => {
    const { link, createElement, append, createObjectURL, revokeObjectURL, fetch, setItem } = setupDownload();
    await expect(downloadCalendarReminder(event.date, "recheck")).resolves.toBe("started");
    expect(createElement).toHaveBeenCalledWith("a");
    expect(link).toMatchObject({ href: "blob:synthetic-calendar", download: "household-reminder.ics" });
    expect(append).toHaveBeenCalledWith(link);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.remove).toHaveBeenCalledOnce();
    const [blob] = createObjectURL.mock.calls[0];
    if (!(blob instanceof Blob)) throw new Error("Expected a calendar Blob");
    expect(blob.type).toBe("text/calendar");
    expect(await blob.text()).toBe(createCalendarReminder({ ...event, kind: "recheck" }));
    expect(fetch).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:synthetic-calendar");
  });

  it("creates no browser download for invalid days and cleans up after a failed click", async () => {
    const { link, createElement, createObjectURL, revokeObjectURL } = setupDownload();
    expect(() => downloadCalendarReminder("2027-02-29")).toThrow();
    expect(createElement).not.toHaveBeenCalled();
    expect(createObjectURL).not.toHaveBeenCalled();

    link.click.mockImplementationOnce(() => { throw new Error("Download unavailable"); });
    // A failed click is reported, never shown as prepared (lib/files/output).
    await expect(downloadCalendarReminder(event.date)).resolves.toBe("failed");
    expect(link.remove).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:synthetic-calendar");
  });
});
