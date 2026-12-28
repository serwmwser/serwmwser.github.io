"use client";
// Офлайн-кэш и очередь изменений дневника: записи, заметки и календарь сохраняются на устройстве,
// а при появлении интернета очередь сама повторяет запросы на сервер.
import { API_URL } from "../config";
import { getToken } from "../session";

export type OfflineEntry = { id: string; [key: string]: unknown };
export type DiaryCache = {
  entries: OfflineEntry[];
  categories?: unknown[];
  tags?: unknown[];
  settings?: Record<string, unknown> | null;
  tools?: unknown[];
  updatedAt: number;
};
type BaseOp = { uid: string; created: number; token: string; error?: string; retryAt?: number };
type DiaryOp =
  | (BaseOp & { op: "save"; id: string; editingId?: string; payload: Record<string, unknown>; localEntry: OfflineEntry })
  | (BaseOp & { op: "patch"; id: string; patch: Record<string, unknown> })
  | (BaseOp & { op: "delete"; id: string })
  | (BaseOp & { op: "categories"; data: unknown[] })
  | (BaseOp & { op: "settings"; data: Record<string, unknown> });
type NewOp = DiaryOp extends infer U ? (U extends DiaryOp ? Omit<U, "uid" | "created" | "token"> : never) : never;
type QueueMap = Record<string, DiaryOp[]>;

export const DIARY_SYNC_EVENT = "hm-diary-sync";
const CACHE_PREFIX = "hm_diary_cache_v1:";
const ALIAS_PREFIX = "hm_diary_id_alias_v1:";
const QUEUE_KEY = "hm_diary_queue_v1";

const walletOf = (token: string) => token.split("|")[0].toLowerCase();
const cacheKey = (token: string) => `${CACHE_PREFIX}${walletOf(token)}`;
export const isOfflineNow = () => typeof navigator !== "undefined" && navigator.onLine === false;

export function isNetworkError(e: unknown): boolean {
  if (isOfflineNow()) return true;
  if (typeof navigator !== "undefined" && e instanceof TypeError) return true;
  const m = String((e as Error)?.message || e || "");
  return /network|failed to fetch|load failed|fetch|aborted|timeout|ERR_INTERNET/i.test(m);
}

function notify() { try { window.dispatchEvent(new Event(DIARY_SYNC_EVENT)); } catch { /* вне браузера */ } }
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* хранилище переполнено или недоступно */ }
}
function readQueue(): QueueMap {
  const q = readJson<QueueMap>(QUEUE_KEY, {});
  return q && typeof q === "object" ? q : {};
}
function writeQueue(q: QueueMap) { writeJson(QUEUE_KEY, q); }
function queueWallet(token: string): DiaryOp[] {
  const w = walletOf(token);
  return readQueue()[w] || [];
}
function saveWalletQueue(token: string, list: DiaryOp[]) {
  const all = readQueue();
  all[walletOf(token)] = list;
  writeQueue(all);
}
function nextUid() { return `d_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; }
function enqueue(token: string, op: NewOp, coalesce = false) {
  const list = queueWallet(token);
  const item = { ...op, uid: nextUid(), created: Date.now(), token } as DiaryOp;
  if (coalesce) {
    const idx = list.findIndex((x) => x.op === op.op);
    if (idx >= 0) list[idx] = item; else list.push(item);
  } else {
    list.push(item);
  }
  saveWalletQueue(token, list);
}

export function readDiaryCache(token: string): DiaryCache | null {
  const c = readJson<DiaryCache | null>(cacheKey(token), null);
  if (!c || !Array.isArray(c.entries)) return null;
  return c;
}
export function writeDiaryCache(token: string, patch: Partial<DiaryCache>) {
  const cur = readDiaryCache(token) || { entries: [], updatedAt: 0 };
  writeJson(cacheKey(token), { ...cur, ...patch, updatedAt: Date.now() });
}
export function diaryPendingOps(token: string): DiaryOp[] { return queueWallet(token); }

function upsertCacheEntry(token: string, localEntry: OfflineEntry, oldId?: string) {
  const cur = readDiaryCache(token) || { entries: [], updatedAt: 0 };
  const entries = cur.entries.filter((e) => e.id !== localEntry.id && (!oldId || e.id !== oldId));
  writeDiaryCache(token, { entries: [localEntry, ...entries] });
}
export function queueEntrySave(token: string, o: { id: string; editingId?: string; payload: Record<string, unknown>; localEntry: OfflineEntry }) {
  const list = queueWallet(token);
  // Правка ещё не отправленной новой записи обновляет её же POST, а не создаёт дубль.
  const pendingNew = o.editingId && o.editingId.startsWith("local-")
    ? [...list].reverse().find((x) => x.op === "save" && x.id === o.editingId)
    : undefined;
  if (pendingNew && pendingNew.op === "save") {
    pendingNew.payload = o.payload;
    pendingNew.localEntry = { ...pendingNew.localEntry, ...o.localEntry, id: pendingNew.id };
    saveWalletQueue(token, list);
    upsertCacheEntry(token, pendingNew.localEntry);
  } else {
    enqueue(token, { op: "save", id: o.id, editingId: o.editingId, payload: o.payload, localEntry: o.localEntry });
    upsertCacheEntry(token, o.localEntry, o.editingId);
  }
  notify();
}
export function queueEntryPatch(token: string, id: string, patch: Record<string, unknown>): OfflineEntry | null {
  enqueue(token, { op: "patch", id, patch });
  const cur = readDiaryCache(token) || { entries: [], updatedAt: 0 };
  let updated: OfflineEntry | null = null;
  const entries = cur.entries.map((e) => {
    if (e.id !== id) return e;
    updated = { ...e, ...patch };
    return updated;
  });
  writeDiaryCache(token, { entries });
  notify();
  return updated;
}
export function queueEntryDelete(token: string, id: string) {
  enqueue(token, { op: "delete", id });
  const cur = readDiaryCache(token);
  if (cur) writeDiaryCache(token, { entries: cur.entries.filter((e) => e.id !== id) });
  notify();
}
export function queueCategories(token: string, categories: unknown[]) {
  enqueue(token, { op: "categories", data: categories }, true);
  writeDiaryCache(token, { categories });
  notify();
}
export function queueSettings(token: string, settings: Record<string, unknown>) {
  enqueue(token, { op: "settings", data: settings }, true);
  writeDiaryCache(token, { settings });
  notify();
}

/** Накладывает ещё не отправленные локальные изменения на список с сервера. */
export function applyDiaryPending<T extends { id: string }>(token: string, entries: T[]): T[] {
  const ops = queueWallet(token);
  if (!ops.length) return entries;
  const cache = readDiaryCache(token);
  let out = [...entries];
  for (const op of ops) {
    if (op.op === "save") {
      const local = (cache?.entries.find((e) => e.id === op.id) || op.localEntry) as unknown as T;
      const idx = out.findIndex((e) => e.id === local.id);
      if (idx >= 0) out[idx] = { ...out[idx], ...local }; else out = [local, ...out];
    } else if (op.op === "patch") {
      out = out.map((e) => e.id === op.id ? { ...e, ...op.patch } as T : e);
    } else if (op.op === "delete") {
      out = out.filter((e) => e.id !== op.id);
    }
  }
  return out;
}

function readAliases(wallet: string): Record<string, string> {
  const a = readJson<Record<string, string>>(ALIAS_PREFIX + wallet, {});
  return a && typeof a === "object" ? a : {};
}
/** Возвращает серверный id записи, если локальный временный id уже был отправлен. */
export function resolveDiaryId(token: string, id: string): string {
  if (!id || !id.startsWith("local-")) return id;
  return readAliases(walletOf(token))[id] || id;
}
function remapDiaryId(wallet: string, oldId: string, newId: string) {
  if (!oldId || !newId || oldId === newId) return;
  const aliases = readAliases(wallet);
  aliases[oldId] = newId;
  writeJson(ALIAS_PREFIX + wallet, aliases);
  const all = readQueue();
  const list = all[wallet] || [];
  all[wallet] = list.map((op) => {
    if (op.op === "save" || op.op === "patch" || op.op === "delete") {
      return { ...op, id: op.id === oldId ? newId : op.id, ...(op.op === "save" && op.editingId === oldId ? { editingId: newId } : {}) } as DiaryOp;
    }
    return op;
  });
  writeQueue(all);
  const token = `${wallet}|`;
  const cur = readDiaryCache(token);
  if (cur) writeDiaryCache(token, { entries: cur.entries.map((e) => e.id === oldId ? { ...e, id: newId } : e) });
}

async function api(path: string, token: string, method: string, body?: unknown): Promise<Record<string, unknown>> {
  const [wallet, bearer] = token.split("|");
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      cache: "no-store",
      headers: {
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
        ...(bearer ? { authorization: `Bearer ${bearer}`, "x-wallet": wallet } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch { throw new Error("network"); }
  let j: Record<string, unknown> = {};
  try { j = await res.json(); } catch { /* пустой ответ */ }
  if (!res.ok || !j.ok) throw new Error(String(j.error || (res.status === 401 ? "auth" : `http_${res.status}`)));
  return j;
}

async function replayOp(token: string, op: DiaryOp): Promise<Record<string, unknown>> {
  if (op.op === "save") {
    const serverId = op.editingId && !op.editingId.startsWith("local-") ? op.editingId : "";
    if (serverId) return api(`/api/diary/entries/${encodeURIComponent(serverId)}`, token, "PATCH", op.payload);
    return api("/api/diary/entries", token, "POST", op.payload);
  }
  if (op.op === "patch") return api(`/api/diary/entries/${encodeURIComponent(op.id)}`, token, "PATCH", op.patch);
  if (op.op === "delete") return api(`/api/diary/entries/${encodeURIComponent(op.id)}`, token, "DELETE");
  if (op.op === "categories") return api("/api/diary/categories", token, "PUT", { categories: op.data });
  return api("/api/diary/settings", token, "PUT", op.data);
}

let diaryFlush: Promise<void> | null = null;
/** Отправляет очередь изменений дневника. Повторный одновременный вызов ждёт тот же процесс. */
export function flushDiaryQueue(): Promise<void> {
  if (diaryFlush) return diaryFlush;
  diaryFlush = (async () => {
    if (typeof window === "undefined" || isOfflineNow()) return;
    let changed = false;
    const wallets = Object.keys(readQueue());
    for (const wallet of wallets) {
      if (isOfflineNow()) break;
      const list = readQueue()[wallet] || [];
      const first = list[0];
      if (!first) continue;
      const fresh = getToken(wallet);
      const tok = fresh || (first.token ? first.token.split("|")[1] : "");
      if (!tok) continue;
      const token = `${wallet}|${tok}`;
      for (let guard = 0; guard < 200; guard++) {
        if (isOfflineNow()) break;
        const op = (readQueue()[wallet] || [])[0];
        if (!op || (op.retryAt && op.retryAt > Date.now())) break;
        try {
          const result = await replayOp(token, op);
          const all = readQueue();
          all[wallet] = (all[wallet] || []).filter((x) => x.uid !== op.uid);
          writeQueue(all);
          if (op.op === "save" && result.id) {
            const newId = String(result.id);
            if (newId) {
              const oldId = op.id;
              remapDiaryId(wallet, oldId, newId);
              // Если локальная запись создана с временным id, заменяем id и в кэше.
              const t = `${wallet}|`;
              const cur = readDiaryCache(t);
              if (cur) writeDiaryCache(t, { entries: cur.entries.map((e) => e.id === oldId ? { ...e, id: newId } : e) });
            }
          }
          changed = true;
        } catch (e) {
          const msg = (e as Error).message || "sync_failed";
          if (msg === "network" || isNetworkError(e)) break;
          const all = readQueue();
          const list = all[wallet] || [];
          const idx = list.findIndex((x) => x.uid === op.uid);
          if (idx >= 0) { list[idx] = { ...list[idx], error: msg, retryAt: Date.now() + 60_000 } as DiaryOp; writeQueue(all); }
          changed = true;
          break; // сохраняем порядок операций для этой записи
        }
      }
    }
    if (changed) notify();
  })();
  diaryFlush.then(() => { diaryFlush = null; }, () => { diaryFlush = null; });
  return diaryFlush;
}
