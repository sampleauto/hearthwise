import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as db from "./lib/db";
import { maxISODate, todayISO, type ISODate } from "./lib/dates";
import { nextDueDate, taskStatus, type TaskStatus } from "./lib/recurrence";
import { buildSampleData } from "./lib/sample";
import {
  newId,
  type Appliance,
  type Completion,
  type HearthwiseData,
  type Task,
} from "./lib/types";

export interface TaskView extends Task {
  dueDate: ISODate;
  lastDone: ISODate | null;
  status: TaskStatus;
  history: Completion[];
}

export interface CompletionInput {
  date: ISODate;
  cost: number | null;
  note: string;
}

interface Store {
  ready: boolean;
  error: string | null;
  today: ISODate;
  data: HearthwiseData;
  tasks: TaskView[];
  addTasks(tasks: Task[], completions?: Completion[]): Promise<void>;
  updateTask(task: Task): Promise<void>;
  deleteTask(id: string): Promise<void>;
  markDone(taskId: string, input: CompletionInput): Promise<void>;
  deleteCompletion(id: string): Promise<void>;
  saveAppliance(appliance: Appliance): Promise<void>;
  deleteAppliance(id: string): Promise<void>;
  replaceAll(data: HearthwiseData): Promise<void>;
  loadSample(): Promise<void>;
}

const EMPTY: HearthwiseData = { tasks: [], completions: [], appliances: [] };
const StoreContext = createContext<Store | null>(null);

function useToday(): ISODate {
  const [today, setToday] = useState(() => todayISO());
  useEffect(() => {
    // Refresh statuses when the date changes, e.g. a tab left open overnight.
    const tick = () => setToday(todayISO());
    const timer = window.setInterval(tick, 60_000);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return today;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<HearthwiseData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = useToday();

  useEffect(() => {
    db.loadAll()
      .then((loaded) => {
        // Records saved before a field existed get its default.
        setData({
          ...loaded,
          tasks: loaded.tasks.map((t) => ({ ...t, supplies: t.supplies ?? [] })),
        });
        setReady(true);
      })
      .catch((err: unknown) => {
        console.error(err);
        setError(
          "Hearthwise could not open its storage. Private browsing modes sometimes block IndexedDB.",
        );
        setReady(true);
      });
  }, []);

  const tasks = useMemo<TaskView[]>(() => {
    const byTask = new Map<string, Completion[]>();
    for (const c of data.completions) {
      const list = byTask.get(c.taskId) ?? [];
      list.push(c);
      byTask.set(c.taskId, list);
    }
    return data.tasks
      .map((task) => {
        const history = (byTask.get(task.id) ?? []).toSorted((a, b) =>
          b.date.localeCompare(a.date),
        );
        const dates = history.map((c) => c.date);
        const dueDate = nextDueDate(task, dates);
        return {
          ...task,
          history,
          dueDate,
          lastDone: maxISODate(dates),
          status: taskStatus(dueDate, today, task.interval),
        };
      })
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
  }, [data, today]);

  const addTasks = useCallback(async (newTasks: Task[], completions: Completion[] = []) => {
    await db.putMany("tasks", newTasks);
    await db.putMany("completions", completions);
    setData((d) => ({
      ...d,
      tasks: [...d.tasks, ...newTasks],
      completions: [...d.completions, ...completions],
    }));
  }, []);

  const updateTask = useCallback(async (task: Task) => {
    await db.put("tasks", task);
    setData((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === task.id ? task : t)) }));
  }, []);

  const deleteTask = useCallback(
    async (id: string) => {
      const completionIds = data.completions.filter((c) => c.taskId === id).map((c) => c.id);
      await db.remove({ tasks: [id], completions: completionIds });
      setData((d) => ({
        ...d,
        tasks: d.tasks.filter((t) => t.id !== id),
        completions: d.completions.filter((c) => c.taskId !== id),
      }));
    },
    [data.completions],
  );

  const markDone = useCallback(async (taskId: string, input: CompletionInput) => {
    const completion: Completion = { id: newId(), taskId, ...input };
    await db.put("completions", completion);
    setData((d) => ({ ...d, completions: [...d.completions, completion] }));
  }, []);

  const deleteCompletion = useCallback(async (id: string) => {
    await db.remove({ completions: [id] });
    setData((d) => ({ ...d, completions: d.completions.filter((c) => c.id !== id) }));
  }, []);

  const saveAppliance = useCallback(async (appliance: Appliance) => {
    await db.put("appliances", appliance);
    setData((d) => {
      const exists = d.appliances.some((a) => a.id === appliance.id);
      return {
        ...d,
        appliances: exists
          ? d.appliances.map((a) => (a.id === appliance.id ? appliance : a))
          : [...d.appliances, appliance],
      };
    });
  }, []);

  const deleteAppliance = useCallback(
    async (id: string) => {
      const unlinked = data.tasks
        .filter((t) => t.applianceId === id)
        .map((t) => ({ ...t, applianceId: null }));
      await db.putMany("tasks", unlinked);
      await db.remove({ appliances: [id] });
      setData((d) => ({
        ...d,
        appliances: d.appliances.filter((a) => a.id !== id),
        tasks: d.tasks.map((t) => (t.applianceId === id ? { ...t, applianceId: null } : t)),
      }));
    },
    [data.tasks],
  );

  const replaceAll = useCallback(async (next: HearthwiseData) => {
    await db.replaceAll(next);
    setData(next);
  }, []);

  const loadSample = useCallback(async () => {
    await replaceAll(buildSampleData(todayISO(), newId, new Date()));
  }, [replaceAll]);

  const store: Store = {
    ready,
    error,
    today,
    data,
    tasks,
    addTasks,
    updateTask,
    deleteTask,
    markDone,
    deleteCompletion,
    saveAppliance,
    deleteAppliance,
    replaceAll,
    loadSample,
  };
  return <StoreContext value={store}>{children}</StoreContext>;
}

// oxlint-disable-next-line react/only-export-components
export function useStore(): Store {
  const store = use(StoreContext);
  if (!store) throw new Error("useStore must be used inside <StoreProvider>");
  return store;
}
