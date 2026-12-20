import { describe, expect, it } from "vitest";
import { buildCalendar, escapeText, foldLine, type CalendarItem } from "./ics";

const now = new Date("2025-06-15T12:34:56.789Z");

const item = (overrides: Partial<CalendarItem> = {}): CalendarItem => ({
  id: "abc",
  name: "Replace HVAC filter",
  area: "HVAC",
  interval: { every: 3, unit: "month" },
  notes: "",
  dueDate: "2025-07-01",
  ...overrides,
});

describe("escapeText", () => {
  it("escapes special characters", () => {
    expect(escapeText("a,b;c\\d")).toBe("a\\,b\\;c\\\\d");
    expect(escapeText("line1\nline2\r\nline3")).toBe("line1\\nline2\\nline3");
  });
});

describe("foldLine", () => {
  it("leaves short lines alone", () => {
    expect(foldLine("SUMMARY:short")).toBe("SUMMARY:short");
  });

  it("folds long lines at 75 octets", () => {
    const folded = foldLine("X".repeat(200));
    const lines = folded.split("\r\n");
    expect(lines[0]).toHaveLength(75);
    for (const line of lines.slice(1)) {
      expect(line.startsWith(" ")).toBe(true);
      expect(line.length).toBeLessThanOrEqual(75);
    }
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join("")).toBe("X".repeat(200));
  });

  it("never splits a multi-byte character", () => {
    const text = "SUMMARY:" + "é".repeat(80);
    const encoder = new TextEncoder();
    const lines = foldLine(text).split("\r\n");
    for (const line of lines) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    expect(lines.map((l, i) => (i ? l.slice(1) : l)).join("")).toBe(text);
  });
});

describe("buildCalendar", () => {
  it("produces a valid calendar with one all-day event per item", () => {
    const ics = buildCalendar([item()], "2025-06-15", now);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("UID:task-abc@hearthwise");
    expect(ics).toContain("DTSTAMP:20250615T123456Z");
    expect(ics).toContain("DTSTART;VALUE=DATE:20250701");
    expect(ics).toContain("DTEND;VALUE=DATE:20250702");
    expect(ics).toContain("SUMMARY:Replace HVAC filter");
    expect(ics).toContain("DESCRIPTION:HVAC · Every 3 months");
    expect(ics).toContain("TRIGGER;RELATED=START:PT9H");
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  it("ends an event on the next day across month and year ends", () => {
    expect(buildCalendar([item({ dueDate: "2025-12-31" })], "2025-06-15", now)).toContain(
      "DTEND;VALUE=DATE:20260101",
    );
    expect(buildCalendar([item({ dueDate: "2028-02-29" })], "2025-06-15", now)).toContain(
      "DTEND;VALUE=DATE:20280301",
    );
  });

  it("moves overdue tasks to today", () => {
    const ics = buildCalendar([item({ dueDate: "2025-05-01" })], "2025-06-15", now);
    expect(ics).toContain("DTSTART;VALUE=DATE:20250615");
    expect(ics).toContain("SUMMARY:Replace HVAC filter (overdue)");
  });

  it("sorts events by due date and escapes text", () => {
    const ics = buildCalendar(
      [
        item({ id: "late", name: "Later", dueDate: "2025-09-01" }),
        item({ id: "soon", name: "Sooner, really", dueDate: "2025-06-20", notes: "a;b\nc" }),
      ],
      "2025-06-15",
      now,
    );
    expect(ics.indexOf("task-soon")).toBeLessThan(ics.indexOf("task-late"));
    expect(ics).toContain("SUMMARY:Sooner\\, really");
    expect(ics).toContain("a\\;b\\nc");
  });

  it("works with no items", () => {
    const ics = buildCalendar([], "2025-06-15", now);
    expect(ics).not.toContain("BEGIN:VEVENT");
    expect(ics).toContain("END:VCALENDAR");
  });
});
