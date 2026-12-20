import { addDays, addMonths, compareISODate, type ISODate } from "./dates";
import { addInterval, type Interval } from "./recurrence";

export interface ForecastTask {
  id: string;
  name: string;
  area: string;
  interval: Interval;
  dueDate: ISODate;
  supplies: readonly string[];
  /** Past completions, newest first. */
  history: readonly { date: ISODate; cost: number | null }[];
}

export interface ForecastItem {
  taskId: string;
  name: string;
  area: string;
  date: ISODate;
  /** True when the task is already overdue and is expected to be done today. */
  overdue: boolean;
  /** Expected cost of this occurrence, or null when there is no cost history. */
  cost: number | null;
  supplies: readonly string[];
}

export interface SupplyNeed {
  name: string;
  /** How many times it is needed within the horizon. */
  count: number;
  firstNeeded: ISODate;
  taskNames: string[];
}

export interface MonthTotal {
  /** YYYY-MM */
  month: string;
  cost: number;
  jobs: number;
}

export interface Forecast {
  start: ISODate;
  /** Last day included in the forecast. */
  end: ISODate;
  items: ForecastItem[];
  months: MonthTotal[];
  supplies: SupplyNeed[];
  totalCost: number;
  /** Occurrences with no cost history, so they are not in totalCost. */
  unpricedJobs: number;
  /** Names of tasks in the forecast with no cost history. */
  unpricedTasks: string[];
}

/** Recent costs this many completions deep are averaged to estimate the next one. */
export const COST_SAMPLE_SIZE = 3;

/**
 * Estimates the cost of the next completion: the average of the most recent
 * completions that have a cost. Returns null when none do.
 */
export function expectedCost(history: ForecastTask["history"]): number | null {
  const costs = history
    .filter((c) => c.cost !== null)
    .slice(0, COST_SAMPLE_SIZE)
    .map((c) => c.cost as number);
  if (costs.length === 0) return null;
  return Math.round((costs.reduce((a, b) => a + b, 0) / costs.length) * 100) / 100;
}

/**
 * Dates a task is expected to come due from `today` up to, not including, `end`, assuming
 * each one is done on its due date. An overdue task is expected today, and the
 * cycle restarts from today, the same way marking it done would.
 */
export function upcomingDates(
  dueDate: ISODate,
  interval: Interval,
  today: ISODate,
  end: ISODate,
): ISODate[] {
  const dates: ISODate[] = [];
  let next = compareISODate(dueDate, today) < 0 ? today : dueDate;
  while (compareISODate(next, end) < 0) {
    dates.push(next);
    next = addInterval(next, interval);
  }
  return dates;
}

/** Normalizes a supply name for grouping: trims and collapses spaces, ignores case. */
export function supplyKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function monthKey(date: ISODate): string {
  return date.slice(0, 7);
}

/** Lists the YYYY-MM keys from the month of `start` through the month of `end`. */
export function monthsBetween(start: ISODate, end: ISODate): string[] {
  const months: string[] = [];
  let cursor = `${monthKey(start)}-01`;
  while (monthKey(cursor) <= monthKey(end)) {
    months.push(monthKey(cursor));
    cursor = addMonths(cursor, 1);
  }
  return months;
}

/**
 * Projects upcoming jobs, their expected cost and the supplies they need over
 * the next `horizonMonths` months, starting today. "12 months" from Jun 15
 * runs through Jun 14 of the next year.
 */
export function buildForecast(
  tasks: readonly ForecastTask[],
  today: ISODate,
  horizonMonths: number,
): Forecast {
  const endExclusive = addMonths(today, horizonMonths);
  const end = addDays(endExclusive, -1);
  const items: ForecastItem[] = [];

  for (const task of tasks) {
    const cost = expectedCost(task.history);
    const supplies = task.supplies.map((s) => s.trim()).filter(Boolean);
    for (const date of upcomingDates(task.dueDate, task.interval, today, endExclusive)) {
      items.push({
        taskId: task.id,
        name: task.name,
        area: task.area,
        date,
        overdue: date === today && compareISODate(task.dueDate, today) < 0,
        cost,
        supplies,
      });
    }
  }
  items.sort((a, b) => compareISODate(a.date, b.date) || a.name.localeCompare(b.name));

  const months = new Map<string, MonthTotal>(
    monthsBetween(today, end).map((month) => [month, { month, cost: 0, jobs: 0 }]),
  );
  const supplies = new Map<string, SupplyNeed>();
  let totalCost = 0;
  let unpricedJobs = 0;

  for (const item of items) {
    const month = months.get(monthKey(item.date))!;
    month.jobs++;
    if (item.cost === null) unpricedJobs++;
    else {
      month.cost += item.cost;
      totalCost += item.cost;
    }
    for (const name of item.supplies) {
      const key = supplyKey(name);
      const need = supplies.get(key);
      if (need) {
        need.count++;
        if (!need.taskNames.includes(item.name)) need.taskNames.push(item.name);
      } else {
        supplies.set(key, { name, count: 1, firstNeeded: item.date, taskNames: [item.name] });
      }
    }
  }

  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    start: today,
    end,
    items,
    months: [...months.values()].map((m) => ({ ...m, cost: round(m.cost) })),
    supplies: [...supplies.values()].sort(
      (a, b) => compareISODate(a.firstNeeded, b.firstNeeded) || a.name.localeCompare(b.name),
    ),
    totalCost: round(totalCost),
    unpricedJobs,
    unpricedTasks: [...new Set(items.filter((i) => i.cost === null).map((i) => i.name))],
  };
}

/** Plain-text shopping list for copying into a notes app or message. */
export function suppliesToText(supplies: readonly SupplyNeed[]): string {
  return supplies.map((s) => `- ${s.name}${s.count > 1 ? ` (×${s.count})` : ""}`).join("\n");
}
