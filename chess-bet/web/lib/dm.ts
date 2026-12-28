"use client";
// Запросы сайта к личным сообщениям на сервере (вход общий с сайтом: токен «адрес|токен» из useSocial).
// Без интернета список и открытые переписки берутся из локального кэша, а новые сообщения ждут в очереди исходящих.
import { useEffect, useState } from "react";
import { API_URL } from "./config";
import { errText } from "./social";
import { getToken } from "./session";

export type DmMsg = { id: number; mine: boolean; text: string; created: number; read: boolean; pending?: boolean; failed?: boolean };
export type DmChat = { name: string; avatar: string; unread: number; last: DmMsg };
export type DmThread = { peer: { name: string; avatar: string }; messages: DmMsg[]; more: boolean; blockedByMe: boolean; canSend: boolean };

export const DM_SYNC_EVENT = "hm-dm-sync";
const LIST_KEY = "hm_dm_list_v1:";
const THREAD_KEY = "hm_dm_thread_v1:";
const OUT_KEY = "hm_dm_outbox_v1";
type OutItem = { id: string; wallet: string; peer: string; text: string; created: number; tempId: number; token?: string; error?: string; retryAt?: number };
type CachedThread = DmThread & { ok?: boolean };

const walletOf = (token: string) => token.split("|")[0].toLowerCase();
const threadKey = (token: string, name: string) => `${THREAD_KEY}${walletOf(token)}:${name.toLowerCase()}`;
const listKey = (token: string) => `${LIST_KEY}${walletOf(token)}`;
const isOffline = () => typeof navigator !== "undefined" && navigator.onLine === false;
const notify = () => { try { window.dispatchEvent(new Event(DM_SYNC_EVENT)); } catch { /* вне браузера */ } };

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* хранилище переполнено или недоступно */ }
}
function readOutbox(): OutItem[] {
  const q = readJson<OutItem[]>(OUT_KEY, []);
  return Array.isArray(q) ? q : [];
}
function writeOutbox(q: OutItem[]) { writeJson(OUT_KEY, q); }
function pendingFor(wallet: string, peer?: string) {
  const w = wallet.toLowerCase();
  const p = peer?.toLowerCase();
  return readOutbox().filter((i) => i.wallet === w && (!p || i.peer.toLowerCase() === p));
}
function pendingMsg(item: OutItem): DmMsg {
  return { id: item.tempId, mine: true, text: item.text, created: item.created, read: false, pending: !item.error, failed: !!item.error };
}
function sortMsgs(a: DmMsg[]) {
  return [...a].sort((x, y) => (x.created - y.created) || (x.id - y.id));
}
function mergeMsgs(a: DmMsg[], b: DmMsg[]) {
  const seen = new Set(a.map((m) => m.id));
  return sortMsgs([...a, ...b.filter((m) => !seen.has(m.id))]);
}

async function call<T>(path: string, token: string, post?: unknown): Promise<T> {
  const [wallet, tok] = token.split("|");
  let r: Response;
  try {
    r = await fetch(`${API_URL}${path}`, {
      method: post !== undefined ? "POST" : "GET",
      cache: "no-store",
      headers: {
        ...(post !== undefined ? { "content-type": "application/json" } : {}),
        ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}),
      },
      body: post !== undefined ? JSON.stringify(post) : undefined,
    });
  } catch { throw new Error("network"); }
  const raw = await r.text().catch(() => "");
  let j: { ok?: boolean; error?: string } & T;
  try { j = JSON.parse(raw); } catch { j = {} as { ok?: boolean; error?: string } & T; }
  if (!j.ok) throw new Error(j.error || (r.status === 401 ? "auth" : `http_${r.status}`));
  return j;
}

function mergePendingIntoList(chats: DmChat[], token: string): DmChat[] {
  const list = chats.map((c) => ({ ...c, last: { ...c.last } }));
  for (const item of pendingFor(walletOf(token))) {
    const idx = list.findIndex((c) => c.name.toLowerCase() === item.peer.toLowerCase());
    const msg = pendingMsg(item);
    if (idx >= 0) {
      if (!list[idx].last || item.created >= list[idx].last.created) list[idx].last = msg;
    } else {
      list.unshift({ name: item.peer, avatar: "", unread: 0, last: msg });
    }
  }
  return list.sort((a, b) => (b.last?.created || 0) - (a.last?.created || 0));
}

export async function dmList(token: string): Promise<DmChat[]> {
  const key = listKey(token);
  if (isOffline()) return mergePendingIntoList(readJson<DmChat[]>(key, []), token);
  try {
    const chats = await call<{ chats: DmChat[] }>("/api/dm/list", token).then((r) => r.chats);
    const merged = mergePendingIntoList(chats, token);
    writeJson(key, chats); // в кэше только серверные данные; исходящие накладываются при чтении
    return merged;
  } catch (e) {
    if ((e as Error).message !== "network") throw e;
    return mergePendingIntoList(readJson<DmChat[]>(key, []), token);
  }
}

export async function dmUnread(token: string): Promise<number> {
  if (isOffline()) return readJson<DmChat[]>(listKey(token), []).reduce((n, c) => n + (c.unread || 0), 0);
  try { return await call<{ n: number }>("/api/dm/unread", token).then((r) => r.n); }
  catch (e) {
    if ((e as Error).message !== "network") throw e;
    return readJson<DmChat[]>(listKey(token), []).reduce((n, c) => n + (c.unread || 0), 0);
  }
}

function readCachedThread(token: string, name: string): CachedThread | null {
  const t = readJson<CachedThread | null>(threadKey(token, name), null);
  return t && t.peer && Array.isArray(t.messages) ? t : null;
}
function writeCachedThread(token: string, name: string, t: DmThread) {
  writeJson(threadKey(token, name), t);
}

function reconcileDelivered(token: string, name: string, serverMsgs: DmMsg[]) {
  const wallet = walletOf(token);
  const peer = name.toLowerCase();
  const q = readOutbox();
  const unmatched = [...serverMsgs];
  const keep = q.filter((item) => {
    if (item.wallet !== wallet || item.peer.toLowerCase() !== peer) return true;
    const idx = unmatched.findIndex((m) => m.mine && m.text === item.text && Math.abs(m.created - item.created) < 180_000);
    if (idx < 0) return true;
    unmatched.splice(idx, 1); // одно доставленное сообщение закрывает только одну запись из очереди
    return false;
  });
  if (keep.length !== q.length) writeOutbox(keep);
}

function cacheSentMessage(token: string, name: string, m: DmMsg) {
  const key = threadKey(token, name);
  const cached = readCachedThread(token, name);
  if (cached) writeCachedThread(token, name, { ...cached, messages: mergeMsgs(cached.messages, [m]) });
  const lk = listKey(token);
  const chats = readJson<DmChat[]>(lk, []);
  if (!Array.isArray(chats)) return;
  const idx = chats.findIndex((c) => c.name.toLowerCase() === name.toLowerCase());
  if (idx >= 0) {
    const prev = chats[idx];
    if (!prev.last || m.created >= prev.last.created) chats[idx] = { ...prev, last: m, unread: 0 };
  } else {
    chats.unshift({ name, avatar: "", unread: 0, last: m });
  }
  chats.sort((a, b) => (b.last?.created || 0) - (a.last?.created || 0));
  writeJson(lk, chats);
  // если нитей ещё не было в кэше, сохраняем хотя бы оболочку переписки для офлайн-открытия
  if (!cached) {
    writeCachedThread(token, name, { peer: { name, avatar: "" }, messages: [m], more: false, blockedByMe: false, canSend: true });
  }
}

/** Переписка с игроком: последние 50 сообщений, либо только новые после номера after (для обновления) */
export async function dmThread(token: string, name: string, o: { after?: number; before?: number } = {}): Promise<CachedThread> {
  const wallet = walletOf(token);
  const pending = () => pendingFor(wallet, name).map(pendingMsg);
  if (isOffline()) {
    const c = readCachedThread(token, name);
    if (c) return { ...c, messages: mergeMsgs(c.messages, pending()) };
    const p = pending();
    if (p.length) return { peer: { name, avatar: "" }, messages: p, more: false, blockedByMe: false, canSend: true };
    throw new Error("network");
  }
  try {
    const t = await call<DmThread & { ok: boolean }>(`/api/dm/thread?name=${encodeURIComponent(name)}${o.after ? `&after=${o.after}` : ""}${o.before ? `&before=${o.before}` : ""}`, token);
    reconcileDelivered(token, name, t.messages);
    let baseMsgs = t.messages;
    if (o.after || o.before) {
      const c = readCachedThread(token, name);
      if (c) {
        baseMsgs = o.after ? mergeMsgs(c.messages, t.messages) : mergeMsgs(c.messages, t.messages);
        // при подгрузке старых сообщений t.more относится к самому началу истории
        const merged: CachedThread = { ...t, messages: baseMsgs, more: o.before ? t.more : c.more };
        writeCachedThread(token, name, { peer: merged.peer, messages: merged.messages, more: merged.more, blockedByMe: merged.blockedByMe, canSend: merged.canSend });
      } else if (!o.before) {
        writeCachedThread(token, name, { peer: t.peer, messages: t.messages, more: t.more, blockedByMe: t.blockedByMe, canSend: t.canSend });
      }
    } else {
      writeCachedThread(token, name, { peer: t.peer, messages: t.messages, more: t.more, blockedByMe: t.blockedByMe, canSend: t.canSend });
    }
    return { ...t, messages: mergeMsgs(baseMsgs, pending()) };
  } catch (e) {
    if ((e as Error).message !== "network") throw e;
    const c = readCachedThread(token, name);
    if (c) return { ...c, messages: mergeMsgs(c.messages, pending()) };
    const p = pending();
    if (p.length) return { peer: { name, avatar: "" }, messages: p, more: false, blockedByMe: false, canSend: true };
    throw e;
  }
}

function queueDm(token: string, name: string, text: string): DmMsg {
  const wallet = walletOf(token);
  const item: OutItem = {
    id: `dm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    wallet, peer: name, text, created: Date.now(),
    tempId: -(Date.now() * 1000 + Math.floor(Math.random() * 1000)),
    token,
  };
  const q = readOutbox(); q.push(item); writeOutbox(q);
  return pendingMsg(item);
}

/** Отменяет ещё не отправленное сообщение (id у таких сообщений отрицательный). */
export function dmCancelPending(tempId: number) {
  const q = readOutbox();
  if (!q.some((i) => i.tempId === tempId)) return;
  writeOutbox(q.filter((i) => i.tempId !== tempId));
  notify();
}

export async function dmSend(token: string, name: string, text: string): Promise<DmMsg> {
  if (isOffline()) return queueDm(token, name, text);
  try {
    const message = await call<{ message: DmMsg }>("/api/dm/send", token, { name, text }).then((r) => r.message);
    cacheSentMessage(token, name, message);
    return message;
  } catch (e) {
    if ((e as Error).message !== "network") throw e;
    return queueDm(token, name, text);
  }
}

let dmFlush: Promise<void> | null = null;
/** Отправляет очередь исходящих сообщений, как только появилась сеть. Повторный одновременный вызов ждёт тот же процесс. */
export function flushDmOutbox(): Promise<void> {
  if (dmFlush) return dmFlush;
  dmFlush = (async () => {
    if (typeof window === "undefined" || isOffline()) return;
    let q = readOutbox();
    if (!q.length) return;
    let changed = false;
    for (const item of [...q]) {
      if (item.retryAt && item.retryAt > Date.now()) continue;
      if (isOffline()) break;
      const fresh = getToken(item.wallet);
      const tok = fresh || (item.token ? item.token.split("|")[1] : "");
      if (!tok) continue; // войдём — и отправим позже
      const token = `${item.wallet}|${tok}`;
      try {
        const message = await call<{ message: DmMsg }>("/api/dm/send", token, { name: item.peer, text: item.text }).then((r) => r.message);
        q = readOutbox().filter((x) => x.id !== item.id);
        writeOutbox(q);
        cacheSentMessage(token, item.peer, message);
        changed = true;
      } catch (e) {
        const m = (e as Error).message;
        if (m === "network") break;
        q = readOutbox();
        const idx = q.findIndex((x) => x.id === item.id);
        if (idx >= 0) {
          q[idx] = { ...q[idx], error: dmErr(e, true), retryAt: Date.now() + 60_000 };
          writeOutbox(q);
        }
        changed = true;
        if (m === "auth") break;
      }
    }
    if (changed) notify();
  })();
  dmFlush.finally(() => { dmFlush = null; });
  return dmFlush;
}

export const dmDelete = (token: string, id: number) => call<unknown>("/api/dm/delete", token, { id });
export const dmBlock = (token: string, name: string, on: boolean) => call<{ blockedByMe: boolean }>("/api/dm/block", token, { name, on }).then((r) => r.blockedByMe);
export const dmReport = (token: string, id: number, reason = "") => call<unknown>("/api/dm/report", token, { id, reason });

/** Текст ошибки для сообщений */
export function dmErr(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message;
  if (m === "network") return ru ? "Нет соединения. Сообщение сохранено и отправится, когда появится интернет" : "No connection. The message is saved and will be sent when the internet returns";
  if (m === "you_blocked") return ru ? "Вы заблокировали этого игрока. Разблокируйте, чтобы написать" : "You blocked this player. Unblock to write";
  if (m === "cannot_send") return ru ? "Этот игрок не принимает ваши сообщения" : "This player does not accept your messages";
  return errText(e, ru);
}

/** Число непрочитанных сообщений (обновляется раз в 30 секунд, пока вкладка открыта) */
export function useUnread(token: string): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!token) { setN(0); return; }
    let alive = true;
    const tick = () => { if (document.visibilityState === "visible") dmUnread(token).then((v) => { if (alive) setN(v); }).catch(() => {}); };
    const sync = () => { void flushDmOutbox(); tick(); };
    const onVisible = () => { if (document.visibilityState === "visible") sync(); };
    tick();
    sync();
    const i = setInterval(sync, 30_000);
    const onSync = () => tick();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(DM_SYNC_EVENT, onSync);
    window.addEventListener("online", sync);
    return () => { alive = false; clearInterval(i); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener(DM_SYNC_EVENT, onSync); window.removeEventListener("online", sync); };
  }, [token]);
  return n;
}
