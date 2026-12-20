import { isValidISODate } from "./dates";
import { isValidInterval } from "./recurrence";
import {
  AREAS,
  type Appliance,
  type Area,
  type Completion,
  type HearthwiseData,
  type Task,
} from "./types";

export const BACKUP_FORMAT = "hearthwise-backup";
export const BACKUP_VERSION = 1;

export interface Backup extends HearthwiseData {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
}

export class BackupError extends Error {
  override name = "BackupError";
}

export function createBackup(data: HearthwiseData, now: Date): Backup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    tasks: data.tasks,
    completions: data.completions,
    appliances: data.appliances,
  };
}

type Raw = Record<string, unknown>;

function isObject(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(obj: Raw, key: string, where: string): string {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new BackupError(`${where}: "${key}" must be a non-empty string.`);
  }
  return value;
}

function optionalString(obj: Raw, key: string): string {
  const value = obj[key];
  return typeof value === "string" ? value : "";
}

function optionalStringList(obj: Raw, key: string, where: string): string[] {
  const value = obj[key];
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
    throw new BackupError(`${where}: "${key}" must be a list of text.`);
  }
  return value.map((v: string) => v.trim()).filter(Boolean);
}

function optionalDate(obj: Raw, key: string, where: string): string | null {
  const value = obj[key];
  if (value === undefined || value === null || value === "") return null;
  if (!isValidISODate(value))
    throw new BackupError(`${where}: "${key}" must be a YYYY-MM-DD date.`);
  return value;
}

function requireDate(obj: Raw, key: string, where: string): string {
  const value = optionalDate(obj, key, where);
  if (value === null) throw new BackupError(`${where}: "${key}" is required.`);
  return value;
}

function parseTask(raw: unknown, index: number): Task {
  const where = `Task ${index + 1}`;
  if (!isObject(raw)) throw new BackupError(`${where} is not an object.`);
  const area = raw.area;
  if (!AREAS.includes(area as Area))
    throw new BackupError(`${where}: unknown area "${String(area)}".`);
  if (!isValidInterval(raw.interval)) throw new BackupError(`${where}: invalid repeat interval.`);
  const { every, unit } = raw.interval;
  return {
    id: requireString(raw, "id", where),
    name: requireString(raw, "name", where),
    area: area as Area,
    interval: { every, unit },
    startDate: requireDate(raw, "startDate", where),
    notes: optionalString(raw, "notes"),
    supplies: optionalStringList(raw, "supplies", where),
    applianceId: typeof raw.applianceId === "string" ? raw.applianceId : null,
    templateId: typeof raw.templateId === "string" ? raw.templateId : null,
    createdAt: optionalString(raw, "createdAt") || new Date(0).toISOString(),
  };
}

function parseCompletion(raw: unknown, index: number): Completion {
  const where = `Completion ${index + 1}`;
  if (!isObject(raw)) throw new BackupError(`${where} is not an object.`);
  const cost = raw.cost;
  if (
    cost !== undefined &&
    cost !== null &&
    (typeof cost !== "number" || !Number.isFinite(cost) || cost < 0)
  ) {
    throw new BackupError(`${where}: "cost" must be a positive number or empty.`);
  }
  return {
    id: requireString(raw, "id", where),
    taskId: requireString(raw, "taskId", where),
    date: requireDate(raw, "date", where),
    cost: typeof cost === "number" ? cost : null,
    note: optionalString(raw, "note"),
  };
}

function parseAppliance(raw: unknown, index: number): Appliance {
  const where = `Appliance ${index + 1}`;
  if (!isObject(raw)) throw new BackupError(`${where} is not an object.`);
  return {
    id: requireString(raw, "id", where),
    name: requireString(raw, "name", where),
    brand: optionalString(raw, "brand"),
    model: optionalString(raw, "model"),
    serialNumber: optionalString(raw, "serialNumber"),
    purchaseDate: optionalDate(raw, "purchaseDate", where),
    warrantyEnd: optionalDate(raw, "warrantyEnd", where),
    manualUrl: optionalString(raw, "manualUrl"),
    notes: optionalString(raw, "notes"),
    createdAt: optionalString(raw, "createdAt") || new Date(0).toISOString(),
  };
}

function parseList<T>(raw: Raw, key: string, parse: (item: unknown, i: number) => T): T[] {
  const value = raw[key];
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new BackupError(`"${key}" must be a list.`);
  return value.map(parse);
}

function assertUniqueIds(items: { id: string }[], label: string) {
  const seen = new Set<string>();
  for (const { id } of items) {
    if (seen.has(id)) throw new BackupError(`Two ${label} share the id "${id}".`);
    seen.add(id);
  }
}

/**
 * Validates a backup file's text and returns clean data. Links to missing
 * appliances are dropped, and completions of missing tasks are skipped.
 */
export function parseBackup(text: string): HearthwiseData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError("This file is not valid JSON.");
  }
  if (!isObject(raw) || raw.format !== BACKUP_FORMAT) {
    throw new BackupError("This file is not a Hearthwise backup.");
  }
  if (typeof raw.version !== "number" || raw.version > BACKUP_VERSION) {
    throw new BackupError(
      "This backup was made by a newer version of Hearthwise. Update and try again.",
    );
  }

  const appliances = parseList(raw, "appliances", parseAppliance);
  const applianceIds = new Set(appliances.map((a) => a.id));
  const tasks = parseList(raw, "tasks", parseTask).map((t) =>
    t.applianceId && !applianceIds.has(t.applianceId) ? { ...t, applianceId: null } : t,
  );
  const taskIds = new Set(tasks.map((t) => t.id));
  const completions = parseList(raw, "completions", parseCompletion).filter((c) =>
    taskIds.has(c.taskId),
  );

  assertUniqueIds(tasks, "tasks");
  assertUniqueIds(completions, "completions");
  assertUniqueIds(appliances, "appliances");
  return { tasks, completions, appliances };
}
