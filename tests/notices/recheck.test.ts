/** Team 12: "Remind me to recheck" calendar files. Made in the browser; nothing is sent or kept. */
import { describe, expect, it } from "vitest";
import { icsLine, monthsLater, recheckCalendar } from "../../lib/notices/ics";

const UID = "6f1c2a9e-3b4d-4e5f-8a7b-1c2d3e4f5a6b";

describe("recheck calendar file", () => {
  it("adds whole months and keeps to the month's last day", () => {
    expect(monthsLater(new Date(2027, 0, 31), 3)).toBe("2027-04-30");
    expect(monthsLater(new Date(2027, 7, 15), 6)).toBe("2028-02-15");
    expect(monthsLater(new Date(2027, 11, 31), 2)).toBe("2028-02-29");
    expect(monthsLater(new Date(2027, 4, 1), 12)).toBe("2028-05-01");
  });
  it("is a one-day event naming the guide and linking back to it", () => {
    const ics = recheckCalendar({ title: "First iPhone, set up right", url: "https://keepwise.uk/guides/first-iphone", day: "2027-07-01", uid: UID, now: new Date("2027-01-01T10:00:00Z") });
    expect(ics.split("\r\n")).toEqual(expect.arrayContaining(["BEGIN:VCALENDAR", `UID:${UID}`, "DTSTART;VALUE=DATE:20270701",
      "SUMMARY:Recheck: First iPhone\\, set up right", "URL:https://keepwise.uk/guides/first-iphone", "END:VCALENDAR"]));
    expect(ics).not.toMatch(/@|ATTENDEE|ORGANIZER/);
  });
  it("folds long lines at 75 octets without splitting characters, and refuses bad input", () => {
    const line = icsLine("DESCRIPTION", "é".repeat(100));
    for (const part of line.split("\r\n")) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(line.replace(/\r\n /g, "")).toBe(`DESCRIPTION:${"é".repeat(100)}`);
    const base = { title: "t", url: "https://keepwise.uk/guides/x", day: "2027-07-01", uid: UID, now: new Date() };
    expect(() => recheckCalendar({ ...base, url: "javascript:alert(1)" })).toThrow();
    expect(() => recheckCalendar({ ...base, day: "next week" })).toThrow();
  });
});
