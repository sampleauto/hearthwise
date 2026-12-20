import { useCallback, useEffect, useRef, useState } from "react";
import { AppliancesView } from "./components/AppliancesView";
import { DataView } from "./components/DataView";
import { ForecastView } from "./components/ForecastView";
import { Icon, type IconName } from "./components/Icon";
import { Modal } from "./components/Modal";
import { TaskForm, TemplatePicker } from "./components/TaskForms";
import { TasksView } from "./components/TasksView";
import { useStore } from "./store";

type Route = "tasks" | "forecast" | "appliances" | "data";
const ROUTES: { id: Route; label: string; icon: IconName }[] = [
  { id: "tasks", label: "Tasks", icon: "clipboard" },
  { id: "forecast", label: "Forecast", icon: "chart" },
  { id: "appliances", label: "Appliances", icon: "box" },
  { id: "data", label: "Data", icon: "database" },
];

function readRoute(): Route {
  const id = window.location.hash.replace(/^#\/?/, "");
  return ROUTES.some((r) => r.id === id) ? (id as Route) : "tasks";
}

function useRoute(): Route {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const onHash = () => setRoute(readRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

type Theme = "system" | "light" | "dark";
const THEME_KEY = "hearthwise:theme";

function useTheme(): [Theme, () => void] {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? "system",
  );
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") {
      delete root.dataset.theme;
      localStorage.removeItem(THEME_KEY);
    } else {
      root.dataset.theme = theme;
      localStorage.setItem(THEME_KEY, theme);
    }
  }, [theme]);
  const cycle = useCallback(
    () => setTheme((t) => (t === "system" ? "light" : t === "light" ? "dark" : "system")),
    [],
  );
  return [theme, cycle];
}

function useToast(): [string | null, (message: string) => void] {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const notify = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    timer.current = window.setTimeout(() => setMessage(null), 3500);
  }, []);
  return [message, notify];
}

export default function App() {
  const { ready, error, data, tasks } = useStore();
  const route = useRoute();
  const [theme, cycleTheme] = useTheme();
  const [toast, notify] = useToast();

  const isEmpty = data.tasks.length === 0 && data.appliances.length === 0;
  const overdue = tasks.filter((t) => t.status === "overdue").length;
  const themeIcon: IconName = theme === "light" ? "sun" : theme === "dark" ? "moon" : "monitor";

  return (
    <div className="app">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="#/tasks" aria-label="Hearthwise home">
            <span className="brand-mark">
              <Icon name="house" size={20} />
            </span>
            <span className="brand-name">Hearthwise</span>
          </a>
          <nav aria-label="Main">
            <ul className="nav" role="list">
              {ROUTES.map((r) => (
                <li key={r.id}>
                  <a
                    href={`#/${r.id}`}
                    className="nav-link"
                    aria-current={route === r.id ? "page" : undefined}
                  >
                    <Icon name={r.icon} size={17} />
                    <span>{r.label}</span>
                    {r.id === "tasks" && overdue > 0 && (
                      <span className="nav-count" aria-label={`${overdue} overdue`}>
                        {overdue}
                      </span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <button
            className="icon-button theme-toggle"
            onClick={cycleTheme}
            aria-label={`Theme: ${theme}. Switch theme`}
            title={`Theme: ${theme}`}
          >
            <Icon name={themeIcon} />
          </button>
        </div>
      </header>

      <main id="main" className="main" tabIndex={-1}>
        {!ready ? (
          <p className="muted loading">Loading…</p>
        ) : error ? (
          <div className="empty-card" role="alert">
            <Icon name="alert" size={28} />
            <p>{error}</p>
          </div>
        ) : route === "data" ? (
          <DataView notify={notify} />
        ) : route === "forecast" ? (
          <ForecastView notify={notify} />
        ) : route === "appliances" ? (
          <AppliancesView notify={notify} />
        ) : isEmpty ? (
          <Welcome />
        ) : (
          <TasksView notify={notify} />
        )}
      </main>

      <footer className="footer">
        <p>
          <Icon name="lock" size={14} /> Your data never leaves your device. Hearthwise has no
          server, no accounts and no tracking.
        </p>
      </footer>

      <div className="toast-region" role="status" aria-live="polite">
        {toast && <div className="toast">{toast}</div>}
      </div>
    </div>
  );
}

function Welcome() {
  const { loadSample } = useStore();
  const [dialog, setDialog] = useState<"templates" | "new" | null>(null);
  return (
    <section className="welcome" aria-labelledby="welcome-heading">
      <div className="welcome-mark" aria-hidden="true">
        <Icon name="house" size={34} />
      </div>
      <h1 id="welcome-heading">Keep your home in good shape</h1>
      <p className="welcome-lead">
        Track filters, detectors, gutters and every other recurring chore. See what's overdue at a
        glance, log what you spent, and keep appliance warranties in one place.
      </p>
      <p className="privacy-note">
        <Icon name="lock" size={16} /> Your data never leaves your device.
      </p>
      <div className="welcome-actions">
        <button className="button primary large" onClick={() => setDialog("templates")}>
          <Icon name="sparkles" /> Choose starter tasks
        </button>
        <button className="button large" onClick={() => setDialog("new")}>
          <Icon name="plus" /> Create a task
        </button>
      </div>
      <button className="text-button" onClick={() => void loadSample()}>
        or explore with sample data
      </button>

      {dialog === "templates" && (
        <Modal
          title="Starter tasks"
          description="Common jobs most homes need. Pick the ones that apply to yours."
          onClose={() => setDialog(null)}
          size="lg"
        >
          <TemplatePicker onDone={() => setDialog(null)} />
        </Modal>
      )}
      {dialog === "new" && (
        <Modal title="New task" onClose={() => setDialog(null)}>
          <TaskForm onDone={() => setDialog(null)} />
        </Modal>
      )}
    </section>
  );
}
