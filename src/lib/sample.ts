import { addDays, addMonths, addYears, type ISODate } from "./dates";
import { TEMPLATES } from "./templates";
import type { Appliance, Completion, HearthwiseData, Task } from "./types";

/** Demo data relative to `today`, so the app shows a realistic mix of statuses. */
export function buildSampleData(today: ISODate, makeId: () => string, now: Date): HearthwiseData {
  const createdAt = now.toISOString();
  const appliance = (a: Omit<Appliance, "id" | "createdAt">): Appliance => ({
    ...a,
    id: makeId(),
    createdAt,
  });

  const furnace = appliance({
    name: "Furnace",
    brand: "Carrier",
    model: "59SC5A",
    serialNumber: "2419A31872",
    purchaseDate: addYears(today, -3),
    warrantyEnd: addYears(today, 7),
    manualUrl: "",
    notes: "Filter size 16x25x1.",
  });
  const fridge = appliance({
    name: "Refrigerator",
    brand: "LG",
    model: "LRMVS3006S",
    serialNumber: "309KRWH4F112",
    purchaseDate: addDays(addYears(today, -1), 40),
    warrantyEnd: addDays(today, 40),
    manualUrl: "",
    notes: "Water filter: LT1000P.",
  });
  const dryer = appliance({
    name: "Dryer",
    brand: "Whirlpool",
    model: "WED5000DW",
    serialNumber: "C81203445",
    purchaseDate: addYears(today, -6),
    warrantyEnd: addYears(today, -5),
    manualUrl: "",
    notes: "",
  });
  const appliances = [furnace, fridge, dryer];

  // [template id, days since last done (null = never), linked appliance, cost]
  const plan: [string, number | null, Appliance | null, number | null][] = [
    ["hvac-filter", 97, furnace, 18],
    ["smoke-test", 27, null, null],
    ["fridge-water-filter", 176, fridge, 49.99],
    ["gutters", 160, null, 150],
    ["smoke-batteries", 200, null, 24],
    ["water-heater-flush", 300, null, null],
    ["dryer-vent", 330, dryer, 0],
    ["gfci-test", 12, null, null],
  ];

  // Specific part numbers, as a user would fill them in.
  const supplies: Record<string, string[]> = {
    "hvac-filter": ["16x25x1 MERV 11 filter"],
    "fridge-water-filter": ["LT1000P water filter"],
    "smoke-batteries": ["9V batteries (4-pack)"],
  };

  const tasks: Task[] = [];
  const completions: Completion[] = [];
  for (const [templateId, daysAgo, linked, cost] of plan) {
    const template = TEMPLATES.find((t) => t.id === templateId)!;
    const task: Task = {
      id: makeId(),
      name: template.name,
      area: template.area,
      interval: template.interval,
      startDate: today,
      notes: template.notes,
      supplies: supplies[templateId] ?? template.supplies,
      applianceId: linked?.id ?? null,
      templateId,
      createdAt,
    };
    tasks.push(task);
    if (daysAgo !== null) {
      const last = addDays(today, -daysAgo);
      completions.push({ id: makeId(), taskId: task.id, date: last, cost, note: "" });
      if (template.interval.unit === "month" && template.interval.every >= 3) {
        const earlier = addMonths(last, -template.interval.every);
        completions.push({ id: makeId(), taskId: task.id, date: earlier, cost, note: "" });
      }
    }
  }
  return { tasks, completions, appliances };
}
