import { describe, expect, it } from "vitest";
import {
  addInterval,
  approxIntervalDays,
  describeDue,
  describeInterval,
  dueSoonWindow,
  isValidInterval,
  nextDueDate,
  taskStatus,
  warrantyStatus,
  type Interval,
} from "./recurrence";

const monthly: Interval = { every: 1, unit: "month" };
const quarterly: Interval = { every: 3, unit: "month" };
const yearly: Interval = { every: 1, unit: "year" };

describe("isValidInterval", () => {
  it("accepts positive whole numbers with a known unit", () => {
    expect(isValidInterval({ every: 1, unit: "day" })).toBe(true);
    expect(isValidInterval({ every: 2, unit: "week" })).toBe(true);
    expect(isValidInterval({ every: 6, unit: "month" })).toBe(true);
    expect(isValidInterval({ every: 999, unit: "year" })).toBe(true);
  });

  it.each([
    { every: 0, unit: "day" },
    { every: -1, unit: "day" },
    { every: 1.5, unit: "month" },
    { every: 1000, unit: "year" },
    { every: "3", unit: "month" },
    { every: 1, unit: "fortnight" },
    { every: Number.NaN, unit: "day" },
    null,
    "monthly",
    {},
  ])("rejects %j", (value) => {
    expect(isValidInterval(value)).toBe(false);
  });
});

describe("addInterval", () => {
  it("adds days and weeks", () => {
    expect(addInterval("2025-01-01", { every: 10, unit: "day" })).toBe("2025-01-11");
    expect(addInterval("2025-01-01", { every: 2, unit: "week" })).toBe("2025-01-15");
    expect(addInterval("2025-12-25", { every: 1, unit: "week" })).toBe("2026-01-01");
    expect(addInterval("2024-02-22", { every: 1, unit: "week" })).toBe("2024-02-29");
  });

  it("adds months with month-end clamping", () => {
    expect(addInterval("2025-01-31", monthly)).toBe("2025-02-28");
    expect(addInterval("2024-01-31", monthly)).toBe("2024-02-29");
    expect(addInterval("2025-11-30", quarterly)).toBe("2026-02-28");
    expect(addInterval("2025-08-31", { every: 6, unit: "month" })).toBe("2026-02-28");
  });

  it("adds years with leap-day handling", () => {
    expect(addInterval("2024-02-29", yearly)).toBe("2025-02-28");
    expect(addInterval("2024-02-29", { every: 4, unit: "year" })).toBe("2028-02-29");
    expect(addInterval("2025-06-01", { every: 2, unit: "year" })).toBe("2027-06-01");
  });
});

describe("nextDueDate", () => {
  const task = { interval: quarterly, startDate: "2025-05-01" };

  it("uses the start date when the task was never done", () => {
    expect(nextDueDate(task, [])).toBe("2025-05-01");
  });

  it("adds the interval to the only completion", () => {
    expect(nextDueDate(task, ["2025-01-15"])).toBe("2025-04-15");
  });

  it("uses the latest completion regardless of order", () => {
    expect(nextDueDate(task, ["2025-06-10", "2025-01-15", "2025-03-20"])).toBe("2025-09-10");
  });

  it("restarts the cycle from the completion date, not the old due date", () => {
    // Due Jan 31, done late on Feb 10: next due is a month after Feb 10.
    expect(nextDueDate({ interval: monthly, startDate: "2025-01-31" }, ["2025-02-10"])).toBe(
      "2025-03-10",
    );
  });

  it("handles month-end and leap-year completions", () => {
    expect(nextDueDate({ interval: monthly, startDate: "2025-01-01" }, ["2025-01-31"])).toBe(
      "2025-02-28",
    );
    expect(nextDueDate({ interval: monthly, startDate: "2024-01-01" }, ["2024-01-31"])).toBe(
      "2024-02-29",
    );
    expect(nextDueDate({ interval: yearly, startDate: "2024-01-01" }, ["2024-02-29"])).toBe(
      "2025-02-28",
    );
  });
});

describe("approxIntervalDays", () => {
  it("approximates interval lengths", () => {
    expect(approxIntervalDays({ every: 3, unit: "day" })).toBe(3);
    expect(approxIntervalDays({ every: 2, unit: "week" })).toBe(14);
    expect(approxIntervalDays(monthly)).toBeCloseTo(30.44);
    expect(approxIntervalDays(yearly)).toBeCloseTo(365.25);
  });
});

describe("describeInterval", () => {
  it.each([
    [{ every: 1, unit: "day" }, "Daily"],
    [{ every: 1, unit: "week" }, "Weekly"],
    [{ every: 1, unit: "month" }, "Monthly"],
    [{ every: 1, unit: "year" }, "Yearly"],
    [{ every: 3, unit: "day" }, "Every 3 days"],
    [{ every: 2, unit: "week" }, "Every 2 weeks"],
    [{ every: 6, unit: "month" }, "Every 6 months"],
    [{ every: 5, unit: "year" }, "Every 5 years"],
  ] as [Interval, string][])("%j -> %s", (interval, label) => {
    expect(describeInterval(interval)).toBe(label);
  });
});

describe("dueSoonWindow", () => {
  it("scales with the interval and stays between 1 and 14 days", () => {
    expect(dueSoonWindow({ every: 1, unit: "day" })).toBe(1);
    expect(dueSoonWindow({ every: 1, unit: "week" })).toBe(1);
    expect(dueSoonWindow({ every: 2, unit: "week" })).toBe(3);
    expect(dueSoonWindow(monthly)).toBe(6);
    expect(dueSoonWindow(quarterly)).toBe(14);
    expect(dueSoonWindow(yearly)).toBe(14);
  });
});

describe("taskStatus", () => {
  const today = "2025-06-15";

  it("is overdue once the due date has passed", () => {
    expect(taskStatus("2025-06-14", today, monthly)).toBe("overdue");
    expect(taskStatus("2024-06-14", today, yearly)).toBe("overdue");
  });

  it("is due soon on the due date and inside the window", () => {
    expect(taskStatus("2025-06-15", today, monthly)).toBe("due-soon");
    expect(taskStatus("2025-06-21", today, monthly)).toBe("due-soon");
    expect(taskStatus("2025-06-29", today, yearly)).toBe("due-soon");
  });

  it("is ok beyond the window", () => {
    expect(taskStatus("2025-06-22", today, monthly)).toBe("ok");
    expect(taskStatus("2025-06-30", today, yearly)).toBe("ok");
  });

  it("works across a year boundary", () => {
    expect(taskStatus("2025-12-31", "2026-01-01", monthly)).toBe("overdue");
    expect(taskStatus("2026-01-05", "2025-12-31", monthly)).toBe("due-soon");
  });
});

describe("describeDue", () => {
  const today = "2025-06-15";

  it.each([
    ["2025-06-15", "Due today"],
    ["2025-06-16", "Due tomorrow"],
    ["2025-06-14", "1 day overdue"],
    ["2025-06-05", "10 days overdue"],
    ["2025-06-25", "Due in 10 days"],
    ["2025-08-13", "Due in 59 days"],
    ["2025-08-14", "Due in 2 months"],
    ["2026-06-15", "Due in 12 months"],
    ["2027-06-15", "Due in 2 years"],
  ])("%s -> %s", (due, label) => {
    expect(describeDue(due, today)).toBe(label);
  });
});

describe("warrantyStatus", () => {
  const today = "2025-06-15";

  it("is none without an end date", () => {
    expect(warrantyStatus(null, today)).toBe("none");
  });

  it("is expired after the end date", () => {
    expect(warrantyStatus("2025-06-14", today)).toBe("expired");
  });

  it("is ending soon within 60 days by default, including the last day", () => {
    expect(warrantyStatus("2025-06-15", today)).toBe("ending-soon");
    expect(warrantyStatus("2025-08-14", today)).toBe("ending-soon");
    expect(warrantyStatus("2025-08-15", today)).toBe("active");
  });

  it("accepts a custom window", () => {
    expect(warrantyStatus("2025-07-15", today, 30)).toBe("ending-soon");
    expect(warrantyStatus("2025-07-16", today, 30)).toBe("active");
  });
});
