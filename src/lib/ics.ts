import { addDays, compareISODate, parseISODate, type ISODate } from "./dates";
import { describeInterval, type Interval } from "./recurrence";

export interface CalendarItem {
  id: string;
  name: string;
  area: string;
  interval: Interval;
  notes: string;
  dueDate: ISODate;
}

/** Escapes a TEXT value per RFC 5545 section 3.3.11. */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/**
 * Folds a content line so no line is longer than 75 octets (RFC 5545 section 3.1).
 * Never splits a multi-byte UTF-8 character.
 */
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  let limit = 75;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (currentBytes + bytes > limit) {
      parts.push(current);
      current = "";
      currentBytes = 0;
      limit = 74; // continuation lines start with a space
    }
    current += char;
    currentBytes += bytes;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function icsDate(value: ISODate): string {
  return value.replaceAll("-", "");
}

function icsTimestamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/**
 * Builds an iCalendar file with one all-day event per task on its next due
 * date, with a reminder at 9:00 that morning. Overdue tasks are placed on
 * `today` so the reminder still fires. UIDs are stable per task, so importing
 * a fresh export updates events in calendar apps that support it.
 */
export function buildCalendar(items: readonly CalendarItem[], today: ISODate, now: Date): string {
  parseISODate(today);
  const stamp = icsTimestamp(now);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hearthwise//Home maintenance//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Home maintenance",
  ];
  const sorted = [...items].sort((a, b) => compareISODate(a.dueDate, b.dueDate));
  for (const item of sorted) {
    const overdue = compareISODate(item.dueDate, today) < 0;
    const date = overdue ? today : item.dueDate;
    const summary = overdue ? `${item.name} (overdue)` : item.name;
    const description = [`${item.area} · ${describeInterval(item.interval)}`, item.notes.trim()]
      .filter(Boolean)
      .join("\n\n");
    lines.push(
      "BEGIN:VEVENT",
      `UID:task-${item.id}@hearthwise`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(date)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(date, 1))}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      `CATEGORIES:${escapeText(item.area)}`,
      "TRANSP:TRANSPARENT",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(summary)}`,
      "TRIGGER;RELATED=START:PT9H",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
