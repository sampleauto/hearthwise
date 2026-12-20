import { useState } from "react";
import { formatCost, formatDate } from "../lib/dates";
import { describeDue, describeInterval, type TaskStatus } from "../lib/recurrence";
import { AREAS, type Area } from "../lib/types";
import { useStore, type TaskView } from "../store";
import { AreaBadge, StatusPill } from "./Badges";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { MarkDoneForm, TaskForm, TemplatePicker } from "./TaskForms";

type Dialog =
  | { kind: "new" }
  | { kind: "templates" }
  | { kind: "done"; taskId: string }
  | { kind: "detail"; taskId: string }
  | { kind: "edit"; taskId: string };

type StatusFilter = TaskStatus | "all";

export function TasksView({ notify }: { notify(message: string): void }) {
  const { tasks, data } = useStore();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [areaFilter, setAreaFilter] = useState<Area | "all">("all");

  const counts = { overdue: 0, "due-soon": 0, ok: 0 };
  for (const t of tasks) counts[t.status]++;

  const visible = tasks.filter(
    (t) =>
      (statusFilter === "all" || t.status === statusFilter) &&
      (areaFilter === "all" || t.area === areaFilter),
  );
  const current = dialog && "taskId" in dialog ? tasks.find((t) => t.id === dialog.taskId) : null;
  const close = () => setDialog(null);
  const applianceName = (id: string | null) =>
    id ? data.appliances.find((a) => a.id === id)?.name : undefined;

  const stats: { key: TaskStatus; label: string }[] = [
    { key: "overdue", label: "Overdue" },
    { key: "due-soon", label: "Due soon" },
    { key: "ok", label: "On track" },
  ];

  return (
    <section aria-labelledby="tasks-heading">
      <div className="section-head">
        <div>
          <h1 id="tasks-heading">Maintenance</h1>
          <p className="muted">
            {tasks.length === 1 ? "1 recurring task" : `${tasks.length} recurring tasks`}, sorted by
            due date
          </p>
        </div>
        <div className="actions">
          <button className="button" onClick={() => setDialog({ kind: "templates" })}>
            <Icon name="sparkles" /> From templates
          </button>
          <button className="button primary" onClick={() => setDialog({ kind: "new" })}>
            <Icon name="plus" /> New task
          </button>
        </div>
      </div>

      <div className="stats" role="group" aria-label="Filter by status">
        {stats.map(({ key, label }) => (
          <button
            key={key}
            className={`stat stat-${key}`}
            aria-pressed={statusFilter === key}
            onClick={() => setStatusFilter(statusFilter === key ? "all" : key)}
          >
            <span className="stat-value">{counts[key]}</span>
            <span className="stat-label">{label}</span>
          </button>
        ))}
      </div>

      <div className="filters">
        <label className="inline-field">
          <span>Area</span>
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value as Area | "all")}
          >
            <option value="all">All areas</option>
            {AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {(statusFilter !== "all" || areaFilter !== "all") && (
          <button
            className="button ghost small"
            onClick={() => {
              setStatusFilter("all");
              setAreaFilter("all");
            }}
          >
            Clear filters
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="empty">No tasks match these filters.</p>
      ) : (
        <ul className="task-list" role="list">
          {visible.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              applianceName={applianceName(task.applianceId)}
              onDone={() => setDialog({ kind: "done", taskId: task.id })}
              onOpen={() => setDialog({ kind: "detail", taskId: task.id })}
            />
          ))}
        </ul>
      )}

      {dialog?.kind === "new" && (
        <Modal title="New task" onClose={close}>
          <TaskForm onDone={close} />
        </Modal>
      )}
      {dialog?.kind === "templates" && (
        <Modal
          title="Starter tasks"
          description="Common jobs most homes need. Pick the ones that apply to yours."
          onClose={close}
          size="lg"
        >
          <TemplatePicker onDone={close} />
        </Modal>
      )}
      {dialog?.kind === "done" && current && (
        <Modal title={`Mark “${current.name}” done`} onClose={close}>
          <MarkDoneForm
            task={current}
            onCancel={close}
            onSaved={() => {
              close();
              notify(`Logged “${current.name}”`);
            }}
          />
        </Modal>
      )}
      {dialog?.kind === "edit" && current && (
        <Modal title="Edit task" onClose={close}>
          <TaskForm
            task={current}
            onDone={() => setDialog({ kind: "detail", taskId: current.id })}
          />
        </Modal>
      )}
      {dialog?.kind === "detail" && current && (
        <Modal title={current.name} onClose={close} size="lg">
          <TaskDetail
            task={current}
            applianceName={applianceName(current.applianceId)}
            onEdit={() => setDialog({ kind: "edit", taskId: current.id })}
            onMarkDone={() => setDialog({ kind: "done", taskId: current.id })}
            onDeleted={() => {
              close();
              notify(`Deleted “${current.name}”`);
            }}
          />
        </Modal>
      )}
    </section>
  );
}

function TaskRow({
  task,
  applianceName,
  onDone,
  onOpen,
}: {
  task: TaskView;
  applianceName?: string;
  onDone(): void;
  onOpen(): void;
}) {
  const { today } = useStore();
  return (
    <li className={`task-row status-${task.status}`} data-testid="task-row">
      <span className="status-bar" aria-hidden="true" />
      <div className="task-main">
        <button className="task-name" onClick={onOpen}>
          {task.name}
        </button>
        <div className="task-meta">
          <AreaBadge area={task.area} />
          <span>{describeInterval(task.interval)}</span>
          {applianceName && (
            <span className="meta-item">
              <Icon name="box" size={14} /> {applianceName}
            </span>
          )}
          {task.lastDone && (
            <span className="meta-item">Last done {formatDate(task.lastDone)}</span>
          )}
        </div>
      </div>
      <div className="task-due">
        <StatusPill status={task.status} />
        <span className="due-text">{describeDue(task.dueDate, today)}</span>
        <time className="due-date" dateTime={task.dueDate} data-testid="due-date">
          {formatDate(task.dueDate)}
        </time>
      </div>
      <button className="button done-button" onClick={onDone} aria-label={`Mark ${task.name} done`}>
        <Icon name="check" /> <span className="done-label">Done</span>
      </button>
    </li>
  );
}

function TaskDetail({
  task,
  applianceName,
  onEdit,
  onMarkDone,
  onDeleted,
}: {
  task: TaskView;
  applianceName?: string;
  onEdit(): void;
  onMarkDone(): void;
  onDeleted(): void;
}) {
  const { today, deleteTask, deleteCompletion } = useStore();
  const total = task.history.reduce((sum, c) => sum + (c.cost ?? 0), 0);
  const hasCosts = task.history.some((c) => c.cost !== null);

  return (
    <div className="detail">
      <dl className="detail-grid">
        <div>
          <dt>Status</dt>
          <dd>
            <StatusPill status={task.status} /> {describeDue(task.dueDate, today)}
          </dd>
        </div>
        <div>
          <dt>Next due</dt>
          <dd>
            <time dateTime={task.dueDate}>{formatDate(task.dueDate)}</time>
          </dd>
        </div>
        <div>
          <dt>Repeats</dt>
          <dd>{describeInterval(task.interval)}</dd>
        </div>
        <div>
          <dt>Area</dt>
          <dd>
            <AreaBadge area={task.area} />
          </dd>
        </div>
        {applianceName && (
          <div>
            <dt>Appliance</dt>
            <dd>{applianceName}</dd>
          </div>
        )}
        {hasCosts && (
          <div>
            <dt>Total spent</dt>
            <dd>{formatCost(total)}</dd>
          </div>
        )}
      </dl>
      {task.notes && <p className="notes">{task.notes}</p>}
      {task.supplies.length > 0 && (
        <div>
          <h3 className="subheading">
            <Icon name="cart" size={16} /> Supplies
          </h3>
          <ul className="chip-list" role="list">
            {task.supplies.map((s) => (
              <li key={s} className="chip">
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="subheading">
        <Icon name="history" size={16} /> History
      </h3>
      {task.history.length === 0 ? (
        <p className="muted">Not done yet. Log a completion to start the schedule.</p>
      ) : (
        <ul className="history" role="list">
          {task.history.map((c) => (
            <li key={c.id}>
              <time dateTime={c.date}>{formatDate(c.date)}</time>
              <span className="history-note">
                {c.note || <span className="muted">No note</span>}
              </span>
              <span className="history-cost">{c.cost !== null ? formatCost(c.cost) : ""}</span>
              <button
                className="icon-button small"
                aria-label={`Delete completion from ${formatDate(c.date)}`}
                onClick={() => deleteCompletion(c.id)}
              >
                <Icon name="trash" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="form-actions spread">
        <button
          className="button danger ghost"
          onClick={async () => {
            if (confirm(`Delete “${task.name}” and its history?`)) {
              await deleteTask(task.id);
              onDeleted();
            }
          }}
        >
          <Icon name="trash" /> Delete
        </button>
        <div className="actions">
          <button className="button" onClick={onEdit}>
            <Icon name="edit" /> Edit
          </button>
          <button className="button primary" onClick={onMarkDone}>
            <Icon name="check" /> Mark done
          </button>
        </div>
      </div>
    </div>
  );
}
