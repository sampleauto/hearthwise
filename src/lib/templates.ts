import type { Interval } from "./recurrence";
import type { Area } from "./types";

export interface TaskTemplate {
  id: string;
  name: string;
  area: Area;
  interval: Interval;
  notes: string;
  supplies: string[];
}

export const TEMPLATES: readonly TaskTemplate[] = [
  {
    id: "hvac-filter",
    name: "Replace HVAC filter",
    area: "HVAC",
    interval: { every: 3, unit: "month" },
    notes: "Check the filter size printed on the frame before buying. Monthly if you have pets.",
    supplies: ["HVAC filter (check size)"],
  },
  {
    id: "smoke-test",
    name: "Test smoke detectors",
    area: "Safety",
    interval: { every: 1, unit: "month" },
    notes: "Press and hold the test button on every detector until it sounds.",
    supplies: [],
  },
  {
    id: "smoke-batteries",
    name: "Replace smoke detector batteries",
    area: "Safety",
    interval: { every: 1, unit: "year" },
    notes: "Replace the whole detector if it is more than 10 years old.",
    supplies: ["Smoke detector batteries"],
  },
  {
    id: "water-heater-flush",
    name: "Flush water heater",
    area: "Plumbing",
    interval: { every: 1, unit: "year" },
    notes: "Turn off power or gas first, then drain a few gallons to clear sediment.",
    supplies: [],
  },
  {
    id: "dryer-vent",
    name: "Clean dryer vent",
    area: "Appliances",
    interval: { every: 1, unit: "year" },
    notes: "Clean the duct all the way to the outside flap, not just the lint trap.",
    supplies: [],
  },
  {
    id: "gutters",
    name: "Clean gutters",
    area: "Exterior",
    interval: { every: 6, unit: "month" },
    notes: "Late spring and late fall work well. Check that downspouts drain freely.",
    supplies: [],
  },
  {
    id: "fridge-water-filter",
    name: "Replace fridge water filter",
    area: "Appliances",
    interval: { every: 6, unit: "month" },
    notes: "Run a few liters of water through a new filter before drinking.",
    supplies: ["Fridge water filter (check model)"],
  },
  {
    id: "gfci-test",
    name: "Test GFCI outlets",
    area: "Safety",
    interval: { every: 1, unit: "month" },
    notes: "Press TEST (power should cut), then RESET.",
    supplies: [],
  },
  {
    id: "fire-extinguisher",
    name: "Check fire extinguisher",
    area: "Safety",
    interval: { every: 1, unit: "year" },
    notes: "The gauge needle should be in the green. Check the pin and hose too.",
    supplies: [],
  },
  {
    id: "fridge-coils",
    name: "Clean fridge coils",
    area: "Appliances",
    interval: { every: 1, unit: "year" },
    notes: "Unplug the fridge and vacuum the coils at the back or under the front grille.",
    supplies: [],
  },
  {
    id: "outdoor-faucets",
    name: "Winterize outdoor faucets",
    area: "Plumbing",
    interval: { every: 1, unit: "year" },
    notes: "Shut off the inside valve, open the outside tap to drain, and disconnect hoses.",
    supplies: [],
  },
  {
    id: "mower-service",
    name: "Service lawn mower",
    area: "Yard",
    interval: { every: 1, unit: "year" },
    notes: "Change the oil, sharpen the blade and replace the air filter before the season.",
    supplies: ["Mower oil", "Air filter", "Spark plug"],
  },
];
