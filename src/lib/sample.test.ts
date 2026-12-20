import { describe, expect, it } from "vitest";
import { nextDueDate, taskStatus, warrantyStatus } from "./recurrence";
import { buildSampleData } from "./sample";

describe("buildSampleData", () => {
  const today = "2025-06-15";
  let n = 0;
  const data = buildSampleData(today, () => `id-${++n}`, new Date("2025-06-15T00:00:00Z"));

  it("shows a mix of task statuses", () => {
    const statuses = data.tasks.map((task) => {
      const dates = data.completions.filter((c) => c.taskId === task.id).map((c) => c.date);
      return taskStatus(nextDueDate(task, dates), today, task.interval);
    });
    expect(statuses).toContain("overdue");
    expect(statuses).toContain("due-soon");
    expect(statuses).toContain("ok");
  });

  it("shows a mix of warranty statuses", () => {
    const statuses = data.appliances.map((a) => warrantyStatus(a.warrantyEnd, today));
    expect(statuses).toEqual(expect.arrayContaining(["active", "ending-soon", "expired"]));
  });

  it("only links tasks to existing appliances", () => {
    const ids = new Set(data.appliances.map((a) => a.id));
    for (const task of data.tasks)
      if (task.applianceId) expect(ids.has(task.applianceId)).toBe(true);
  });
});
