import { addDays, addMonths, addYears, diffDays, maxISODate, type ISODate } from "./dates";

export const INTERVAL_UNITS = ["day", "week", "month", "year"] as const;
export type IntervalUnit = (typeof INTERVAL_UNITS)[number];

export interface Interval {
  every: number;
  unit: IntervalUnit;
}

export const MAX_INTERVAL_EVERY = 999;

export function isValidInterval(value: unknown): value is Interval {
  if (typeof value !== "object" || value === null) return false;
  const { every, unit } = value as Record<string, unknown>;
  return (
    typeof every === "number" &&
    Number.isInteger(every) &&
    every >= 1 &&
    every <= MAX_INTERVAL_EVERY &&
    INTERVAL_UNITS.includes(unit as IntervalUnit)
  );
}

export function addInterval(date: ISODate, interval: Interval): ISODate {
  switch (interval.unit) {
    case "day":
      return addDays(date, interval.every);
    case "week":
      return addDays(date, interval.every * 7);
    case "month":
      return addMonths(date, interval.every);
    case "year":
      return addYears(date, interval.every);
  }
}

/** Rough length in days, for comparisons and "due soon" windows only. */
export function approxIntervalDays(interval: Interval): number {
  const perUnit = { day: 1, week: 7, month: 30.44, year: 365.25 }[interval.unit];
  return interval.every * perUnit;
}

const SINGULAR: Record<IntervalUnit, string> = {
  day: "Daily",
  week: "Weekly",
  month: "Monthly",
  year: "Yearly",
};

export function describeInterval({ every, unit }: Interval): string {
  if (every === 1) return SINGULAR[unit];
  return `Every ${every} ${unit}s`;
}

export interface Schedulable {
  interval: Interval;
  /** Due date used until the task is done for the first time. */
  startDate: ISODate;
}

/**
 * The next due date is the latest completion plus one interval. A task that
 * was never done is due on its start date.
 */
export function nextDueDate(task: Schedulable, completionDates: readonly ISODate[]): ISODate {
  const last = maxISODate(completionDates);
  return last === null ? task.startDate : addInterval(last, task.interval);
}

/**
 * Number of days before the due date that a task counts as "due soon":
 * about a fifth of the interval, at least 1 day and at most 14.
 */
export function dueSoonWindow(interval: Interval): number {
  return Math.min(14, Math.max(1, Math.round(approxIntervalDays(interval) / 5)));
}

export type TaskStatus = "overdue" | "due-soon" | "ok";

export function taskStatus(dueDate: ISODate, today: ISODate, interval: Interval): TaskStatus {
  const daysLeft = diffDays(today, dueDate);
  if (daysLeft < 0) return "overdue";
  if (daysLeft <= dueSoonWindow(interval)) return "due-soon";
  return "ok";
}

export function describeDue(dueDate: ISODate, today: ISODate): string {
  const days = diffDays(today, dueDate);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days === -1) return "1 day overdue";
  if (days < 0) return `${-days} days overdue`;
  if (days < 60) return `Due in ${days} days`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `Due in ${months} months`;
  return `Due in ${Math.round(days / 365.25)} years`;
}

export type WarrantyStatus = "none" | "expired" | "ending-soon" | "active";

export const WARRANTY_SOON_DAYS = 60;

export function warrantyStatus(
  warrantyEnd: ISODate | null,
  today: ISODate,
  soonDays = WARRANTY_SOON_DAYS,
): WarrantyStatus {
  if (!warrantyEnd) return "none";
  const days = diffDays(today, warrantyEnd);
  if (days < 0) return "expired";
  if (days <= soonDays) return "ending-soon";
  return "active";
}
