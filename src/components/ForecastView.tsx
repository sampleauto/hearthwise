import { useMemo, useState } from "react";
import { formatCost, formatDate, parseISODate } from "../lib/dates";
import { buildForecast, monthKey, suppliesToText, type MonthTotal } from "../lib/forecast";
import type { Area } from "../lib/types";
import { useStore } from "../store";
import { AreaBadge } from "./Badges";
import { Icon } from "./Icon";

const HORIZONS = [3, 6, 12] as const;
type Horizon = (typeof HORIZONS)[number];

function monthLabel(month: string, style: "short" | "long" = "short"): string {
  const { year, month: m } = parseISODate(`${month}-01`);
  return new Intl.DateTimeFormat(undefined, {
    month: style,
    year: style === "long" ? "numeric" : "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, m - 1, 1)));
}

export function ForecastView({ notify }: { notify(message: string): void }) {
  const { tasks, today } = useStore();
  const [horizon, setHorizon] = useState<Horizon>(12);
  const forecast = useMemo(() => buildForecast(tasks, today, horizon), [tasks, today, horizon]);

  const byMonth = new Map<string, typeof forecast.items>();
  for (const item of forecast.items) {
    const key = monthKey(item.date);
    byMonth.set(key, [...(byMonth.get(key) ?? []), item]);
  }

  async function copyList() {
    try {
      await navigator.clipboard.writeText(suppliesToText(forecast.supplies));
      notify("Shopping list copied");
    } catch {
      notify("Couldn't copy. Select the list and copy it instead.");
    }
  }

  return (
    <section aria-labelledby="forecast-heading">
      <div className="section-head">
        <div>
          <h1 id="forecast-heading">What's coming up</h1>
          <p className="muted">
            Jobs, expected spending and supplies through{" "}
            <time dateTime={forecast.end}>{formatDate(forecast.end)}</time>, based on your history.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Forecast range">
          {HORIZONS.map((h) => (
            <button key={h} aria-pressed={horizon === h} onClick={() => setHorizon(h)}>
              {h} months
            </button>
          ))}
        </div>
      </div>

      <div className="stats stats-static">
        <div className="stat stat-accent" data-testid="forecast-total">
          <span className="stat-value">{formatCost(forecast.totalCost)}</span>
          <span className="stat-label">Expected spend</span>
        </div>
        <div className="stat stat-accent">
          <span className="stat-value">{forecast.items.length}</span>
          <span className="stat-label">{forecast.items.length === 1 ? "Job" : "Jobs"}</span>
        </div>
        <div className="stat stat-accent">
          <span className="stat-value">{forecast.supplies.length}</span>
          <span className="stat-label">Supplies to buy</span>
        </div>
      </div>
      {forecast.unpricedTasks.length > 0 && (
        <p className="hint forecast-note">
          Not in the estimate because no cost has been logged yet:{" "}
          {forecast.unpricedTasks.join(", ")}.
        </p>
      )}

      <div className="forecast-grid">
        <div className="forecast-main">
          <article className="panel">
            <h2 className="panel-title">
              <Icon name="chart" size={18} /> Spending by month
            </h2>
            <SpendBars months={forecast.months} />
          </article>

          <article className="panel">
            <h2 className="panel-title">
              <Icon name="calendar" size={18} /> Upcoming jobs
            </h2>
            {forecast.items.length === 0 ? (
              <p className="muted">Nothing is due in this period.</p>
            ) : (
              <div className="timeline">
                {[...byMonth.entries()].map(([month, items]) => (
                  <section key={month} aria-label={monthLabel(month, "long")}>
                    <h3 className="timeline-month">{monthLabel(month, "long")}</h3>
                    <ul role="list" className="timeline-list">
                      {items.map((item) => (
                        <li key={`${item.taskId}-${item.date}`} className="timeline-item">
                          <time dateTime={item.date} className="timeline-date">
                            {formatDate(item.date)}
                          </time>
                          <span className="timeline-name">
                            {item.name}
                            {item.overdue && <span className="pill pill-overdue">Overdue</span>}
                          </span>
                          <AreaBadge area={item.area as Area} />
                          <span className="timeline-cost">
                            {item.cost === null ? "—" : formatCost(item.cost)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </article>
        </div>

        <article className="panel shopping" aria-labelledby="shopping-heading">
          <div className="panel-head">
            <h2 className="panel-title" id="shopping-heading">
              <Icon name="cart" size={18} /> Shopping list
            </h2>
            {forecast.supplies.length > 0 && (
              <button className="button small" onClick={copyList}>
                Copy
              </button>
            )}
          </div>
          {forecast.supplies.length === 0 ? (
            <p className="muted">
              Add supplies to a task, like a filter size or battery type, and they'll be listed here
              before the task is due.
            </p>
          ) : (
            <ul role="list" className="supply-list" data-testid="supply-list">
              {forecast.supplies.map((s) => (
                <li key={s.name} className="supply-item">
                  <div className="supply-main">
                    <span className="supply-name">{s.name}</span>
                    <span className="supply-qty" aria-label={`quantity ${s.count}`}>
                      ×{s.count}
                    </span>
                  </div>
                  <span className="supply-meta">
                    First needed <time dateTime={s.firstNeeded}>{formatDate(s.firstNeeded)}</time>
                    {" · "}
                    {s.taskNames.join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}

function SpendBars({ months }: { months: MonthTotal[] }) {
  const max = Math.max(...months.map((m) => m.cost), 0);
  if (max === 0) {
    return (
      <p className="muted">No costs yet. Log a cost when you mark a task done to see estimates.</p>
    );
  }
  return (
    <table className="spend-table">
      <caption className="visually-hidden">Expected spending by month</caption>
      <thead className="visually-hidden">
        <tr>
          <th scope="col">Month</th>
          <th scope="col">Expected spend</th>
          <th scope="col">Jobs</th>
        </tr>
      </thead>
      <tbody>
        {months.map((m) => (
          <tr
            key={m.month}
            title={`${monthLabel(m.month, "long")}: ${formatCost(m.cost)}, ${m.jobs} jobs`}
          >
            <th scope="row">{monthLabel(m.month)}</th>
            <td className="spend-bar-cell">
              <span
                className="spend-bar"
                style={{ width: m.cost > 0 ? `max(4px, ${(m.cost / max) * 100}%)` : 0 }}
              />
              <span className="spend-value">{m.cost > 0 ? formatCost(m.cost) : "—"}</span>
            </td>
            <td className="spend-jobs">
              {m.jobs > 0 ? `${m.jobs} ${m.jobs === 1 ? "job" : "jobs"}` : ""}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
