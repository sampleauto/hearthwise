import { useId, useState, type FormEvent } from "react";
import { formatDate, isValidISODate, type ISODate } from "../lib/dates";
import {
  INTERVAL_UNITS,
  MAX_INTERVAL_EVERY,
  addInterval,
  type IntervalUnit,
} from "../lib/recurrence";
import { TEMPLATES } from "../lib/templates";
import { AREAS, newId, type Area, type Completion, type Task } from "../lib/types";
import { useStore, type TaskView } from "../store";
import { Icon } from "./Icon";
import { AreaBadge } from "./Badges";

interface TaskFormProps {
  task?: TaskView;
  onDone(): void;
}

export function TaskForm({ task, onDone }: TaskFormProps) {
  const { data, today, addTasks, updateTask } = useStore();
  const id = useId();
  const [name, setName] = useState(task?.name ?? "");
  const [area, setArea] = useState<Area>(task?.area ?? "Other");
  const [every, setEvery] = useState(String(task?.interval.every ?? 1));
  const [unit, setUnit] = useState<IntervalUnit>(task?.interval.unit ?? "month");
  const [lastDone, setLastDone] = useState("");
  const [startDate, setStartDate] = useState<ISODate>(task?.startDate ?? today);
  const [applianceId, setApplianceId] = useState(task?.applianceId ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [supplies, setSupplies] = useState((task?.supplies ?? []).join("\n"));
  const [error, setError] = useState<string | null>(null);

  const everyNum = Number(every);
  const neverDone = !task || task.history.length === 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Give the task a name.");
    if (!Number.isInteger(everyNum) || everyNum < 1 || everyNum > MAX_INTERVAL_EVERY) {
      return setError(`Repeat every 1 to ${MAX_INTERVAL_EVERY} ${unit}s.`);
    }
    if (lastDone && (!isValidISODate(lastDone) || lastDone > today)) {
      return setError("The last-done date can't be in the future.");
    }
    if (!isValidISODate(startDate)) return setError("Pick a valid first due date.");

    const saved: Task = {
      id: task?.id ?? newId(),
      name: name.trim(),
      area,
      interval: { every: everyNum, unit },
      startDate,
      notes: notes.trim(),
      supplies: supplies
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      applianceId: applianceId || null,
      templateId: task?.templateId ?? null,
      createdAt: task?.createdAt ?? new Date().toISOString(),
    };
    if (task) {
      await updateTask(saved);
    } else {
      const completions: Completion[] = lastDone
        ? [{ id: newId(), taskId: saved.id, date: lastDone, cost: null, note: "" }]
        : [];
      await addTasks([saved], completions);
    }
    onDone();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <label className="field">
        <span>Task name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Replace HVAC filter"
          required
          autoFocus
          maxLength={120}
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Area</span>
          <select value={area} onChange={(e) => setArea(e.target.value as Area)}>
            {AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <fieldset className="field">
          <legend>Repeats every</legend>
          <div className="input-group">
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_INTERVAL_EVERY}
              value={every}
              onChange={(e) => setEvery(e.target.value)}
              aria-label="Number of units"
              required
            />
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as IntervalUnit)}
              aria-label="Unit"
            >
              {INTERVAL_UNITS.map((u) => (
                <option key={u} value={u}>
                  {everyNum === 1 ? u : `${u}s`}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
      </div>

      {!task && (
        <label className="field">
          <span>Last done (optional)</span>
          <input
            type="date"
            value={lastDone}
            max={today}
            onChange={(e) => setLastDone(e.target.value)}
            aria-describedby={`${id}-last-hint`}
          />
          <small id={`${id}-last-hint`} className="hint">
            Leave empty if you don't know. The next due date is counted from here.
          </small>
        </label>
      )}
      {neverDone && !lastDone && (
        <label className="field">
          <span>First due date</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </label>
      )}

      <label className="field">
        <span>Appliance (optional)</span>
        <select value={applianceId} onChange={(e) => setApplianceId(e.target.value)}>
          <option value="">None</option>
          {data.appliances.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span>Supplies to buy (one per line)</span>
        <textarea
          value={supplies}
          onChange={(e) => setSupplies(e.target.value)}
          rows={2}
          placeholder={"e.g. 16x25x1 MERV 11 filter"}
          aria-describedby={`${id}-supplies-hint`}
        />
        <small id={`${id}-supplies-hint`} className="hint">
          These show up on the shopping list in Forecast before the task is due.
        </small>
      </label>

      <label className="field">
        <span>Notes</span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Filter size, part numbers, how-to tips…"
        />
      </label>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button ghost" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="button primary">
          {task ? "Save changes" : "Add task"}
        </button>
      </div>
    </form>
  );
}

export function MarkDoneForm({
  task,
  onCancel,
  onSaved,
}: {
  task: TaskView;
  onCancel(): void;
  onSaved(): void;
}) {
  const { today, markDone } = useStore();
  const [date, setDate] = useState<ISODate>(today);
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const validDate = isValidISODate(date) && date <= today;
  const latest = task.lastDone && task.lastDone > date ? task.lastDone : date;
  const preview = validDate ? addInterval(latest, task.interval) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!validDate) return setError("Pick a date that isn't in the future.");
    const costNum = cost.trim() === "" ? null : Number(cost);
    if (costNum !== null && (!Number.isFinite(costNum) || costNum < 0)) {
      return setError("Cost must be a positive number.");
    }
    await markDone(task.id, { date, cost: costNum, note: note.trim() });
    onSaved();
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="field-row">
        <label className="field">
          <span>Done on</span>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label className="field">
          <span>Cost (optional)</span>
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="0.00"
          />
        </label>
      </div>
      <label className="field">
        <span>Note (optional)</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Used MERV 11 filter"
          maxLength={500}
        />
      </label>
      {preview && (
        <p className="next-due-preview" data-testid="next-due-preview">
          <Icon name="calendar" size={16} />
          Next due{" "}
          <strong>
            <time dateTime={preview}>{formatDate(preview)}</time>
          </strong>
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="button ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button primary">
          <Icon name="check" /> Log completion
        </button>
      </div>
    </form>
  );
}

export function TemplatePicker({ onDone }: { onDone(): void }) {
  const { data, today, addTasks } = useStore();
  const added = new Set(data.tasks.map((t) => t.templateId).filter(Boolean));
  const available = TEMPLATES.filter((t) => !added.has(t.id));
  const [selected, setSelected] = useState<Set<string>>(() => new Set());

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const createdAt = new Date().toISOString();
    const tasks: Task[] = TEMPLATES.filter((t) => selected.has(t.id)).map((t) => ({
      id: newId(),
      name: t.name,
      area: t.area,
      interval: t.interval,
      startDate: today,
      notes: t.notes,
      supplies: t.supplies,
      applianceId: null,
      templateId: t.id,
      createdAt,
    }));
    await addTasks(tasks);
    onDone();
  }

  const allSelected = available.length > 0 && available.every((t) => selected.has(t.id));

  return (
    <form className="form" onSubmit={submit}>
      <div className="template-toolbar">
        <span className="muted" aria-live="polite">
          {selected.size} selected
        </span>
        {available.length > 0 && (
          <button
            type="button"
            className="button ghost small"
            onClick={() =>
              setSelected(allSelected ? new Set() : new Set(available.map((t) => t.id)))
            }
          >
            {allSelected ? "Clear all" : "Select all"}
          </button>
        )}
      </div>
      <ul className="template-grid" role="list">
        {TEMPLATES.map((t) => {
          const isAdded = added.has(t.id);
          return (
            <li key={t.id}>
              <label className={`template-card ${isAdded ? "is-added" : ""}`}>
                <input
                  type="checkbox"
                  checked={isAdded || selected.has(t.id)}
                  disabled={isAdded}
                  onChange={() => toggle(t.id)}
                />
                <span className="template-text">
                  <span className="template-name">{t.name}</span>
                  <span className="template-meta">
                    <AreaBadge area={t.area} />
                    <span>{isAdded ? "Already added" : describeEvery(t.interval)}</span>
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="hint">
        New tasks start as due today. Mark them done to set when you last did them.
      </p>
      <div className="form-actions">
        <button type="button" className="button ghost" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="button primary" disabled={selected.size === 0}>
          <Icon name="plus" />
          {selected.size === 1 ? "Add 1 task" : `Add ${selected.size} tasks`}
        </button>
      </div>
    </form>
  );
}

function describeEvery({ every, unit }: { every: number; unit: IntervalUnit }) {
  return every === 1 ? `Every ${unit}` : `Every ${every} ${unit}s`;
}
