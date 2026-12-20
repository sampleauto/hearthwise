import { describe, expect, it } from "vitest";
import { BackupError, createBackup, parseBackup } from "./backup";
import { buildSampleData } from "./sample";
import type { HearthwiseData } from "./types";

let counter = 0;
const makeId = () => `id-${++counter}`;
const now = new Date("2025-06-15T00:00:00Z");

function sample(): HearthwiseData {
  return buildSampleData("2025-06-15", makeId, now);
}

function backupText(data: unknown) {
  return JSON.stringify(data);
}

describe("backup round trip", () => {
  it("restores exactly what was exported", () => {
    const data = sample();
    const text = JSON.stringify(createBackup(data, now));
    expect(parseBackup(text)).toEqual(data);
  });

  it("stamps the format, version and export time", () => {
    const backup = createBackup({ tasks: [], completions: [], appliances: [] }, now);
    expect(backup.format).toBe("hearthwise-backup");
    expect(backup.version).toBe(1);
    expect(backup.exportedAt).toBe("2025-06-15T00:00:00.000Z");
  });
});

describe("parseBackup", () => {
  const base = () => createBackup(sample(), now);

  it("rejects non-JSON", () => {
    expect(() => parseBackup("{nope")).toThrow("not valid JSON");
  });

  it("rejects other JSON files", () => {
    expect(() => parseBackup("[]")).toThrow("not a Hearthwise backup");
    expect(() => parseBackup('{"tasks": []}')).toThrow("not a Hearthwise backup");
  });

  it("rejects backups from newer versions", () => {
    expect(() => parseBackup(backupText({ ...base(), version: 2 }))).toThrow("newer version");
  });

  it("treats missing lists as empty", () => {
    expect(parseBackup('{"format":"hearthwise-backup","version":1}')).toEqual({
      tasks: [],
      completions: [],
      appliances: [],
    });
  });

  it("reports which record is broken", () => {
    const b = base();
    b.tasks[1] = { ...b.tasks[1], startDate: "2025-02-30" };
    expect(() => parseBackup(backupText(b))).toThrow(/Task 2: "startDate"/);
  });

  it("rejects bad areas, intervals and costs", () => {
    const b1 = base();
    (b1.tasks[0] as { area: string }).area = "Garage";
    expect(() => parseBackup(backupText(b1))).toThrow(BackupError);

    const b2 = base();
    b2.tasks[0] = { ...b2.tasks[0], interval: { every: 0, unit: "month" } };
    expect(() => parseBackup(backupText(b2))).toThrow("invalid repeat interval");

    const b3 = base();
    b3.completions[0] = { ...b3.completions[0], cost: -5 };
    expect(() => parseBackup(backupText(b3))).toThrow('"cost"');
  });

  it("drops links to missing appliances and history of missing tasks", () => {
    const b = base();
    b.tasks[0] = { ...b.tasks[0], applianceId: "gone" };
    b.completions.push({ id: "orphan", taskId: "gone", date: "2025-01-01", cost: null, note: "" });
    const data = parseBackup(backupText(b));
    expect(data.tasks[0].applianceId).toBeNull();
    expect(data.completions.find((c) => c.id === "orphan")).toBeUndefined();
  });

  it("fills in optional fields", () => {
    const text = backupText({
      format: "hearthwise-backup",
      version: 1,
      tasks: [
        {
          id: "t",
          name: "Task",
          area: "Other",
          interval: { every: 1, unit: "week" },
          startDate: "2025-01-01",
        },
      ],
      appliances: [{ id: "a", name: "Washer" }],
      completions: [{ id: "c", taskId: "t", date: "2025-01-02" }],
    });
    const data = parseBackup(text);
    expect(data.tasks[0]).toMatchObject({ notes: "", applianceId: null, templateId: null });
    expect(data.appliances[0]).toMatchObject({ brand: "", warrantyEnd: null, purchaseDate: null });
    expect(data.completions[0]).toMatchObject({ cost: null, note: "" });
  });

  it("rejects duplicate ids", () => {
    const b = base();
    b.tasks[1] = { ...b.tasks[1], id: b.tasks[0].id };
    expect(() => parseBackup(backupText(b))).toThrow("share the id");
  });
});
