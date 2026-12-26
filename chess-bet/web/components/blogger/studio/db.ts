// Черновики роликов в IndexedDB: браузер хранит исходное видео, отрезки, звуковые дорожки и обложку. Ничего не уходит на сервер, пока автор не нажмёт «Опубликовать».
import { migrateProject, type VideoProject } from "./types";

const DB_NAME = "hm-blogger-studio";
const STORE = "projects";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("no_idb")); return; }
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: "id" }); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error || new Error("idb_error"));
    r.onblocked = () => reject(new Error("idb_blocked"));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error || new Error("idb_error")); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error("idb_full")); };
  }));
}

/** Все черновики, свежие сверху */
export async function listProjects(): Promise<VideoProject[]> {
  const all = await run<VideoProject[]>("readonly", (s) => s.getAll() as IDBRequest<VideoProject[]>);
  // Черновики, сохранённые до появления склейки отрезков (trimStart/trimEnd + voice), читаются в новой модели
  return all.map(migrateProject).sort((a, b) => b.updatedAt - a.updatedAt);
}

export const getProject = async (id: string) => {
  const p = await run<VideoProject | undefined>("readonly", (s) => s.get(id) as IDBRequest<VideoProject | undefined>);
  return p ? migrateProject(p) : undefined;
};
export const saveProject = (p: VideoProject) => run<IDBValidKey>("readwrite", (s) => s.put({ ...p, updatedAt: Date.now() })).then(() => undefined);
export const removeProject = (id: string) => run<undefined>("readwrite", (s) => s.delete(id));

/** Понятный текст ошибки хранилища */
export function storageError(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message || "";
  if (m === "no_idb") return ru ? "Браузер не поддерживает сохранение черновиков (IndexedDB). Работать можно, но после закрытия вкладки проект пропадёт." : "This browser cannot store drafts (IndexedDB). You can still work, but the project will be lost when the tab closes.";
  if (typeof DOMException !== "undefined" && e instanceof DOMException && e.name === "QuotaExceededError") return ru ? "В браузере закончилось место для черновиков. Удалите старые проекты в списке." : "The browser is out of space for drafts. Delete old projects from the list.";
  return ru ? "Не удалось сохранить черновик в браузере." : "Could not save the draft in this browser.";
}
