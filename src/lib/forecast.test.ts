import { describe, expect, it } from "vitest";
import {
  buildForecast,
  expectedCost,
  monthsBetween,
  supplyKey,
  suppliesToText,
  upcomingDates,
  type ForecastTask,
} from "./forecast";

const task = (overrides: Partial<ForecastTask> = {}): ForecastTask => ({
  id: "t1",
  name: "Replace HVAC filter",
  area: "HVAC",
  interval: { every: 3, unit: "month" },
  dueDate: "2025-07-01",
  supplies: [],
  history: [],
  ...overrides,
});

describe("expectedCost", () => {
  it("is null without priced history", () => {
    expect(expectedCost([])).toBeNull();
    expect(expectedCost([{ date: "2025-01-01", cost: null }])).toBeNull();
  });

  it("averages the three most recent priced completions", () => {
    expect(
      expectedCost([
        { date: "2025-06-01", cost: 30 },
        { date: "2025-05-01", cost: null },
        { date: "2025-04-01", cost: 20 },
        { date: "2025-03-01", cost: 10 },
        { date: "2025-02-01", cost: 1000 },
      ]),
    ).toBe(20);
  });

  it("rounds to cents", () => {
    expect(
      expectedCost([
        { date: "2025-03-01", cost: 10 },
        { date: "2025-02-01", cost: 10 },
        { date: "2025-01-01", cost: 10.01 },
      ]),
    ).toBe(10);
  });
});

describe("upcomingDates", () => {
  it("lists every due date before the end date", () => {
    expect(
      upcomingDates("2025-07-01", { every: 3, unit: "month" }, "2025-06-15", "2026-01-02"),
    ).toEqual(["2025-07-01", "2025-10-01", "2026-01-01"]);
    expect(
      upcomingDates("2025-07-01", { every: 3, unit: "month" }, "2025-06-15", "2026-01-01"),
    ).toEqual(["2025-07-01", "2025-10-01"]);
  });

  it("moves an overdue task to today and restarts the cycle from there", () => {
    expect(
      upcomingDates("2025-05-01", { every: 1, unit: "month" }, "2025-06-15", "2025-08-20"),
    ).toEqual(["2025-06-15", "2025-07-15", "2025-08-15"]);
  });

  it("is empty when the next due date is past the end", () => {
    expect(
      upcomingDates("2027-01-01", { every: 1, unit: "year" }, "2025-06-15", "2026-06-15"),
    ).toEqual([]);
  });

  it("follows month-end clamping like real completions do", () => {
    expect(
      upcomingDates("2025-01-31", { every: 1, unit: "month" }, "2025-01-01", "2025-04-30"),
    ).toEqual(["2025-01-31", "2025-02-28", "2025-03-28", "2025-04-28"]);
  });

  it("handles leap days", () => {
    expect(
      upcomingDates("2024-02-29", { every: 1, unit: "year" }, "2024-01-01", "2026-12-31"),
    ).toEqual(["2024-02-29", "2025-02-28", "2026-02-28"]);
  });

  it("handles short intervals", () => {
    expect(
      upcomingDates("2025-06-15", { every: 1, unit: "week" }, "2025-06-15", "2025-07-07"),
    ).toHaveLength(4);
  });
});

describe("monthsBetween", () => {
  it("lists months across a year boundary", () => {
    expect(monthsBetween("2025-11-30", "2026-02-01")).toEqual([
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });

  it("returns one month for a same-month range", () => {
    expect(monthsBetween("2025-03-31", "2025-03-31")).toEqual(["2025-03"]);
  });
});

describe("supplyKey", () => {
  it("ignores case and extra spaces", () => {
    expect(supplyKey("  16x25x1  MERV 11 Filter ")).toBe(supplyKey("16x25x1 merv 11 filter"));
  });
});

describe("buildForecast", () => {
  const today = "2025-06-15";

  it("projects jobs and their expected cost", () => {
    const forecast = buildForecast(
      [task({ history: [{ date: "2025-04-01", cost: 18 }] })],
      today,
      12,
    );
    expect(forecast.end).toBe("2026-06-14");
    expect(forecast.items.map((i) => i.date)).toEqual([
      "2025-07-01",
      "2025-10-01",
      "2026-01-01",
      "2026-04-01",
    ]);
    expect(forecast.totalCost).toBe(72);
    expect(forecast.unpricedJobs).toBe(0);
  });

  it("groups costs by month and includes empty months", () => {
    const forecast = buildForecast(
      [task({ history: [{ date: "2025-04-01", cost: 18 }] })],
      today,
      3,
    );
    expect(forecast.months).toEqual([
      { month: "2025-06", cost: 0, jobs: 0 },
      { month: "2025-07", cost: 18, jobs: 1 },
      { month: "2025-08", cost: 0, jobs: 0 },
      { month: "2025-09", cost: 0, jobs: 0 },
    ]);
  });

  it("counts jobs without cost history separately", () => {
    const forecast = buildForecast(
      [
        task({ id: "a", history: [{ date: "2025-04-01", cost: 10.5 }] }),
        task({
          id: "b",
          name: "Test smoke detectors",
          interval: { every: 1, unit: "month" },
          dueDate: "2025-06-20",
        }),
      ],
      today,
      2,
    );
    expect(forecast.totalCost).toBe(10.5);
    expect(forecast.unpricedJobs).toBe(2); // Jun 20 and Jul 20
    expect(forecast.unpricedTasks).toEqual(["Test smoke detectors"]);
  });

  it("flags overdue jobs and sorts everything by date", () => {
    const forecast = buildForecast(
      [
        task({ id: "a", name: "B task", dueDate: "2025-06-20" }),
        task({ id: "b", name: "A task", dueDate: "2025-01-01" }),
      ],
      today,
      1,
    );
    expect(forecast.items.map((i) => [i.name, i.date, i.overdue])).toEqual([
      ["A task", "2025-06-15", true],
      ["B task", "2025-06-20", false],
    ]);
  });

  it("does not flag a task due exactly today as overdue", () => {
    const forecast = buildForecast([task({ dueDate: today })], today, 1);
    expect(forecast.items[0].overdue).toBe(false);
  });

  it("builds a shopping list that merges the same supply across tasks", () => {
    const forecast = buildForecast(
      [
        task({
          id: "a",
          name: "Replace HVAC filter",
          dueDate: "2025-08-01",
          supplies: ["16x25x1 filter", " "],
        }),
        task({
          id: "b",
          name: "Replace upstairs filter",
          dueDate: "2025-07-01",
          interval: { every: 6, unit: "month" },
          supplies: ["16X25X1 Filter", "Zip ties"],
        }),
      ],
      today,
      12,
    );
    expect(forecast.supplies).toEqual([
      {
        name: "16X25X1 Filter",
        count: 6,
        firstNeeded: "2025-07-01",
        taskNames: ["Replace upstairs filter", "Replace HVAC filter"],
      },
      {
        name: "Zip ties",
        count: 2,
        firstNeeded: "2025-07-01",
        taskNames: ["Replace upstairs filter"],
      },
    ]);
  });

  it("is empty without tasks", () => {
    const forecast = buildForecast([], today, 6);
    expect(forecast.items).toEqual([]);
    expect(forecast.supplies).toEqual([]);
    expect(forecast.totalCost).toBe(0);
    expect(forecast.months).toHaveLength(7);
  });
});

describe("suppliesToText", () => {
  it("lists supplies with quantities", () => {
    expect(
      suppliesToText([
        { name: "Filter", count: 4, firstNeeded: "2025-07-01", taskNames: [] },
        { name: "9V battery", count: 1, firstNeeded: "2025-08-01", taskNames: [] },
      ]),
    ).toBe("- Filter (×4)\n- 9V battery");
  });
});
