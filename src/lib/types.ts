import type { ISODate } from "./dates";
import type { Interval } from "./recurrence";

export const AREAS = [
  "HVAC",
  "Plumbing",
  "Safety",
  "Appliances",
  "Exterior",
  "Yard",
  "Other",
] as const;
export type Area = (typeof AREAS)[number];

export interface Task {
  id: string;
  name: string;
  area: Area;
  interval: Interval;
  /** Due date until the first completion is logged. */
  startDate: ISODate;
  notes: string;
  /** Things to buy before doing the task, one item per entry. */
  supplies: string[];
  applianceId: string | null;
  templateId: string | null;
  createdAt: string;
}

export interface Completion {
  id: string;
  taskId: string;
  date: ISODate;
  cost: number | null;
  note: string;
}

export interface Appliance {
  id: string;
  name: string;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: ISODate | null;
  warrantyEnd: ISODate | null;
  manualUrl: string;
  notes: string;
  createdAt: string;
}

export interface HearthwiseData {
  tasks: Task[];
  completions: Completion[];
  appliances: Appliance[];
}

export function newId(): string {
  return crypto.randomUUID();
}
