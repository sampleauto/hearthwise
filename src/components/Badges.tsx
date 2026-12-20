import type { TaskStatus, WarrantyStatus } from "../lib/recurrence";
import type { Area } from "../lib/types";

export function AreaBadge({ area }: { area: Area }) {
  return <span className={`area-badge area-${area.toLowerCase()}`}>{area}</span>;
}

const STATUS_LABEL: Record<TaskStatus, string> = {
  overdue: "Overdue",
  "due-soon": "Due soon",
  ok: "OK",
};

export function StatusPill({ status }: { status: TaskStatus }) {
  return <span className={`pill pill-${status}`}>{STATUS_LABEL[status]}</span>;
}

const WARRANTY_LABEL: Record<WarrantyStatus, string> = {
  none: "No warranty info",
  expired: "Warranty expired",
  "ending-soon": "Warranty ends soon",
  active: "Under warranty",
};

export function WarrantyPill({ status }: { status: WarrantyStatus }) {
  const tone = { none: "muted", expired: "muted", "ending-soon": "due-soon", active: "ok" }[status];
  return <span className={`pill pill-${tone}`}>{WARRANTY_LABEL[status]}</span>;
}
