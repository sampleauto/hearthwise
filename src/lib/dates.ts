/**
 * Calendar-date helpers. Dates are plain `YYYY-MM-DD` strings with no time or
 * time zone, so "due on March 1" means March 1 wherever the user is.
 * All arithmetic happens in UTC to avoid DST and local-offset surprises.
 */

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export interface DateParts {
  year: number;
  /** 1-12 */
  month: number;
  /** 1-31 */
  day: number;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isValidISODate(value: unknown): value is ISODate {
  if (typeof value !== "string") return false;
  const match = ISO_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

export function parseISODate(value: ISODate): DateParts {
  if (!isValidISODate(value)) throw new RangeError(`Invalid date: ${String(value)}`);
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

export function toISODate({ year, month, day }: DateParts): ISODate {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function toEpochDay(value: ISODate): number {
  const { year, month, day } = parseISODate(value);
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

function fromEpochDay(epochDay: number): ISODate {
  const d = new Date(epochDay * MS_PER_DAY);
  return toISODate({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
}

export function addDays(value: ISODate, days: number): ISODate {
  return fromEpochDay(toEpochDay(value) + days);
}

/**
 * Adds calendar months. When the target month is shorter, the day is clamped
 * to its last day: Jan 31 + 1 month = Feb 28 (or Feb 29 in a leap year).
 */
export function addMonths(value: ISODate, months: number): ISODate {
  const { year, month, day } = parseISODate(value);
  const zeroBased = year * 12 + (month - 1) + months;
  const newYear = Math.floor(zeroBased / 12);
  const newMonth = zeroBased - newYear * 12 + 1;
  return toISODate({
    year: newYear,
    month: newMonth,
    day: Math.min(day, daysInMonth(newYear, newMonth)),
  });
}

/** Feb 29 + 1 year = Feb 28. */
export function addYears(value: ISODate, years: number): ISODate {
  return addMonths(value, years * 12);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: ISODate, to: ISODate): number {
  return toEpochDay(to) - toEpochDay(from);
}

export function compareISODate(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function maxISODate(dates: readonly ISODate[]): ISODate | null {
  let max: ISODate | null = null;
  for (const d of dates) if (max === null || d > max) max = d;
  return max;
}

/** Today's date in the user's local time zone. */
export function todayISO(now: Date = new Date()): ISODate {
  return toISODate({ year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() });
}

export function formatDate(value: ISODate, locale?: string): string {
  const { year, month, day } = parseISODate(value);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function formatCost(cost: number, locale?: string): string {
  return cost.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
