import type { LineId } from "./lines.ts";

/** Daddy's own recorded voice lines, kept on this device in IndexedDB. Nothing is uploaded. */

export interface Recording {
  id: LineId;
  blob: Blob;
  mime: string;
  ms: number;
  savedAt: number;
}

const DB_NAME = "hit-daddys-hand";
const STORE = "recordings";
const memory = new Map<LineId, Recording>();
let persistent = true;
let dbPromise: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("IndexedDB unavailable"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB error"));
  });
  return dbPromise;
}

function request<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = run(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error ?? new Error("IndexedDB error"));
        tx.onabort = () => reject(tx.error ?? new Error("IndexedDB aborted"));
      }),
  );
}

/** False when recordings only live until the page closes (e.g. private browsing). */
export function isPersistent(): boolean {
  return persistent;
}

export async function loadAll(): Promise<Recording[]> {
  try {
    const all = await request<Recording[]>("readonly", (s) => s.getAll());
    for (const r of all) memory.set(r.id, r);
    return all;
  } catch {
    persistent = false;
    return [...memory.values()];
  }
}

export async function save(rec: Recording): Promise<void> {
  memory.set(rec.id, rec);
  try {
    await request("readwrite", (s) => s.put(rec));
  } catch {
    persistent = false;
  }
}

export async function remove(id: LineId): Promise<void> {
  memory.delete(id);
  try {
    await request("readwrite", (s) => s.delete(id));
  } catch {
    persistent = false;
  }
}
