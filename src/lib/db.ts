/**
 * A small promise wrapper around IndexedDB. Everything Hearthwise stores lives
 * in this one database in the user's browser; nothing is ever sent anywhere.
 */
import type { Appliance, Completion, HearthwiseData, Task } from "./types";

const DB_NAME = "hearthwise";
const DB_VERSION = 1;

interface StoreTypes {
  tasks: Task;
  completions: Completion;
  appliances: Appliance;
}
export type StoreName = keyof StoreTypes;
const STORES: StoreName[] = ["tasks", "completions", "appliances"];

function promisify<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("Transaction aborted"));
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("tasks")) db.createObjectStore("tasks", { keyPath: "id" });
      if (!db.objectStoreNames.contains("appliances")) {
        db.createObjectStore("appliances", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("completions")) {
        const store = db.createObjectStore("completions", { keyPath: "id" });
        store.createIndex("taskId", "taskId");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

export async function loadAll(): Promise<HearthwiseData> {
  const db = await openDB();
  const tx = db.transaction(STORES, "readonly");
  const [tasks, completions, appliances] = await Promise.all([
    promisify<Task[]>(tx.objectStore("tasks").getAll()),
    promisify<Completion[]>(tx.objectStore("completions").getAll()),
    promisify<Appliance[]>(tx.objectStore("appliances").getAll()),
  ]);
  return { tasks, completions, appliances };
}

export async function putMany<S extends StoreName>(store: S, items: StoreTypes[S][]) {
  const db = await openDB();
  const tx = db.transaction(store, "readwrite");
  for (const item of items) tx.objectStore(store).put(item);
  await done(tx);
}

export async function put<S extends StoreName>(store: S, item: StoreTypes[S]) {
  await putMany(store, [item]);
}

/** Deletes records by id from one or more stores in a single transaction. */
export async function remove(ids: Partial<Record<StoreName, string[]>>) {
  const db = await openDB();
  const names = STORES.filter((s) => ids[s]?.length);
  if (names.length === 0) return;
  const tx = db.transaction(names, "readwrite");
  for (const name of names) for (const id of ids[name]!) tx.objectStore(name).delete(id);
  await done(tx);
}

/** Replaces everything (used by restore and "erase all data"). */
export async function replaceAll(data: HearthwiseData) {
  const db = await openDB();
  const tx = db.transaction(STORES, "readwrite");
  for (const name of STORES) {
    const store = tx.objectStore(name);
    store.clear();
    for (const item of data[name]) store.put(item);
  }
  await done(tx);
}
