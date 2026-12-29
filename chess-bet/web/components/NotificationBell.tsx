"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ApkDownloadLink from "./ApkDownloadLink";
import { useApp } from "@/lib/ctx";
import { DM_SYNC_EVENT, dmList, type DmChat } from "@/lib/dm";
import { callUser, callsInProgress, getMissedCalls, markMissedCallSeen, useCallState, type MissedCall } from "@/lib/calls";
import { BellIcon } from "./HeaderIcons";
import Avatar from "./Avatar";

type Win = Window & {
  __hmReloadAfterCall?: boolean;
  __hmCallActive?: boolean;
  Capacitor?: { getPlatform?: () => string; isNativePlatform?: () => boolean };
  androidBridge?: unknown;
};
type ApkManifest = { build?: string; versionName?: string; url?: string };
type ApkUpdate = { build: string; versionName: string; url: string };

const APK_MANIFEST_URL = "https://himeet.online/downloads/himeet.json";
const APK_DOWNLOAD_PAGE = "https://himeet.online/download/";
const APK_UPDATE_KEY = "hm-apk-update";
const APP_BUILD = process.env.NEXT_PUBLIC_APP_BUILD || "";

function isNativeAndroid() {
  const w = window as Win;
  return w.Capacitor?.getPlatform?.() === "android" || (!!w.androidBridge && w.Capacitor?.isNativePlatform?.() !== false);
}

function cachedApkUpdate(): ApkUpdate | null {
  try {
    const raw = window.localStorage.getItem(APK_UPDATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ApkUpdate>;
    if (typeof parsed.build !== "string" || typeof parsed.url !== "string" || !parsed.url.startsWith("https://himeet.online/")) return null;
    return { build: parsed.build, versionName: typeof parsed.versionName === "string" ? parsed.versionName : "", url: parsed.url };
  } catch {
    return null;
  }
}

function saveApkUpdate(update: ApkUpdate | null) {
  try {
    if (update) window.localStorage.setItem(APK_UPDATE_KEY, JSON.stringify(update));
    else window.localStorage.removeItem(APK_UPDATE_KEY);
  } catch { /* хранилище недоступно */ }
}

/** Колокольчик в шапке: сообщения, звонки и служебные уведомления (например, обновление приложения). */
export default function NotificationBell({ token }: { token: string }) {
  const { lang, toast } = useApp();
  const call = useCallState();
  const ru = lang === "ru";
  const locale = ru ? "ru-RU" : "en-US";
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<DmChat[]>([]);
  const [missed, setMissed] = useState<MissedCall[]>([]);
  const [updateReady, setUpdateReady] = useState(false);
  const [apkUpdate, setApkUpdate] = useState<ApkUpdate | null>(null);
  const [loaded, setLoaded] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    if (!token) { setChats([]); setMissed([]); setLoaded(true); return; }
    const [list, calls] = await Promise.all([
      dmList(token).catch(() => [] as DmChat[]),
      getMissedCalls(token),
    ]);
    setChats(list);
    setMissed(calls.filter((c) => !c.seen));
    setLoaded(true);
  }, [token]);

  useEffect(() => {
    setLoaded(false);
    void load();
    const events = [DM_SYNC_EVENT, "cb-session", "hm-dm-sync", "hm-call-missed"];
    const onSync = () => { void load(); };
    events.forEach((name) => window.addEventListener(name, onSync));
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 30_000);
    const onVisible = () => { if (document.visibilityState === "visible") void load(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onSync);
    return () => {
      events.forEach((name) => window.removeEventListener(name, onSync));
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onSync);
    };
  }, [load]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let alive = true;
    const check = async () => {
      let waiting = false;
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        waiting = !!(reg && (reg.waiting || reg.installing));
      } catch { /* service worker недоступен */ }
      if (!alive) return;
      setUpdateReady(waiting || !!(window as Win).__hmReloadAfterCall);
    };
    void check();
    const onWaiting = () => setUpdateReady(true);
    window.addEventListener("hm-update-waiting", onWaiting);
    return () => { alive = false; window.removeEventListener("hm-update-waiting", onWaiting); };
  }, []);

  useEffect(() => {
    if (!isNativeAndroid()) return;
    let alive = true;
    const cached = cachedApkUpdate();
    if (cached && cached.build !== APP_BUILD) setApkUpdate(cached);
    const check = async () => {
      try {
        const res = await fetch(APK_MANIFEST_URL, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as ApkManifest;
        if (!alive || !data || typeof data.build !== "string" || !data.build) return;
        if (data.build === APP_BUILD) {
          setApkUpdate(null);
          saveApkUpdate(null);
          return;
        }
        const next: ApkUpdate = {
          build: data.build,
          versionName: typeof data.versionName === "string" ? data.versionName : "",
          url: APK_DOWNLOAD_PAGE,
        };
        setApkUpdate(next);
        saveApkUpdate(next);
      } catch { /* нет сети — показываем последнее известное обновление */ }
    };
    void check();
    const timer = window.setInterval(() => { if (!document.hidden) void check(); }, 60_000);
    const onVisible = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", check);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", check);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const unreadChats = chats.filter((c) => c.unread > 0);
  const unreadMessages = unreadChats.reduce((n, c) => n + c.unread, 0);
  const callLive = call.status === "calling" || call.status === "incoming" || call.status === "connecting" || call.status === "active";
  const hasUpdate = updateReady || !!apkUpdate;
  const badge = unreadMessages + missed.length + (hasUpdate ? 1 : 0) + (call.status === "incoming" ? 1 : 0);

  const openBell = () => {
    setOpen((v) => !v);
    if (!open) void load();
  };

  const applyUpdate = () => {
    const w = window as Win;
    if (callsInProgress()) {
      w.__hmReloadAfterCall = true;
      w.__hmCallActive = true;
      toast(ru ? "Обновление установится после окончания звонка" : "The update will apply after your call ends", "ok");
      setOpen(false);
      return;
    }
    w.__hmReloadAfterCall = false;
    window.location.reload();
  };

  const hideMissed = async (id: string) => {
    if (token) await markMissedCallSeen(token, id);
    setMissed((list) => list.filter((m) => m.id !== id));
  };

  const callBack = (m: MissedCall) => {
    setOpen(false);
    void hideMissed(m.id);
    void callUser(m.name);
  };

  const time = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
  const callLabel = call.status === "incoming"
    ? (ru ? "Входящий звонок" : "Incoming call")
    : call.status === "active"
      ? (ru ? "Звонок идёт" : "Call in progress")
      : (ru ? "Соединение звонка" : "Call connecting");

  return (
    <div className="hm-notif" ref={rootRef}>
      <button
        type="button"
        className="hm-icon-button hm-notif-button"
        onClick={openBell}
        aria-label={ru ? "Уведомления" : "Notifications"}
        title={ru ? "Уведомления" : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <BellIcon />
        {badge > 0 && <span className="hm-notif-badge" aria-hidden="true">{badge > 99 ? "99+" : badge}</span>}
      </button>
      {open && (
        <div className="hm-notif-panel" role="dialog" aria-label={ru ? "Уведомления" : "Notifications"}>
          <div className="hm-notif-head">
            <b>{ru ? "Уведомления" : "Notifications"}</b>
            <button type="button" className="hm-notif-close" onClick={() => setOpen(false)} aria-label={ru ? "Закрыть" : "Close"}>✕</button>
          </div>
          <div className="hm-notif-body">
            {callLive && call.peer && (
              <div className="hm-notif-row hm-notif-call">
                <span className="hm-notif-ico" aria-hidden="true">☎</span>
                <span className="hm-notif-copy">
                  <b>{callLabel}</b>
                  <small>@{call.peer.name}</small>
                </span>
                {call.status === "active" && call.secs > 0 && <span className="hm-notif-time">{Math.floor(call.secs / 60)}:{String(call.secs % 60).padStart(2, "0")}</span>}
              </div>
            )}

            {apkUpdate && (
              <div className="hm-notif-row hm-notif-update hm-notif-apk">
                <span className="hm-notif-ico" aria-hidden="true">⤓</span>
                <span className="hm-notif-copy">
                  <b>{ru ? "Доступно обновление приложения" : "App update available"}</b>
                  <small>{apkUpdate.versionName ? (ru ? `Версия ${apkUpdate.versionName} — скачайте и установите поверх старой` : `Version ${apkUpdate.versionName} — download and install over the old version`) : (ru ? "Скачайте новую версию и установите поверх старой" : "Download the new version and install it over the old one")}</small>
                  <ApkDownloadLink className="hm-notif-apk-link" href={APK_DOWNLOAD_PAGE} target="_system" rel="noopener noreferrer">{APK_DOWNLOAD_PAGE.replace(/^https?:\/\//, "")}</ApkDownloadLink>
                </span>
                <ApkDownloadLink className="hm-notif-action" href={APK_DOWNLOAD_PAGE} target="_system" rel="noopener noreferrer">{ru ? "Скачать" : "Download"}</ApkDownloadLink>
              </div>
            )}

            {updateReady && (
              <div className="hm-notif-row hm-notif-update">
                <span className="hm-notif-ico" aria-hidden="true">↻</span>
                <span className="hm-notif-copy">
                  <b>{ru ? "Доступно обновление приложения" : "App update available"}</b>
                  <small>{callsInProgress() ? (ru ? "Установится после звонка, связь не прервётся" : "Applies after the call, without dropping it") : (ru ? "Обновите страницу, чтобы получить новую версию" : "Reload to get the new version")}</small>
                </span>
                <button type="button" className="hm-notif-action" onClick={applyUpdate}>{ru ? "Обновить" : "Update"}</button>
              </div>
            )}

            {!token && (
              <p className="hm-notif-empty">{ru ? "Войдите, чтобы получать уведомления о сообщениях и пропущенных звонках." : "Sign in to get notifications about messages and missed calls."}</p>
            )}

            {token && !loaded && <p className="hm-notif-empty">{ru ? "Загружаем…" : "Loading…"}</p>}

            {token && loaded && unreadChats.length > 0 && (
              <div className="hm-notif-group">
                <p className="hm-notif-group-title">{ru ? "Сообщения" : "Messages"}</p>
                {unreadChats.slice(0, 8).map((c) => (
                  <Link key={c.name} className="hm-notif-row hm-notif-link" href={`/messages/?with=${encodeURIComponent(c.name)}`} prefetch={false} onClick={() => setOpen(false)}>
                    <Avatar name={c.name} src={c.avatar} size={34} />
                    <span className="hm-notif-copy">
                      <b>@{c.name}</b>
                      <small>{c.last?.text || (ru ? "Новое сообщение" : "New message")}</small>
                    </span>
                    <span className="hm-notif-meta">
                      <span className="hm-notif-count">{c.unread > 99 ? "99+" : c.unread}</span>
                      {c.last?.created ? <span className="hm-notif-time">{time(c.last.created)}</span> : null}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            {token && missed.length > 0 && (
              <div className="hm-notif-group">
                <p className="hm-notif-group-title">{ru ? "Пропущенные звонки" : "Missed calls"}</p>
                {missed.slice(0, 6).map((m) => (
                  <div key={m.id} className="hm-notif-row hm-notif-missed">
                    <span className="hm-notif-ico hm-notif-ico-orange" aria-hidden="true">☎</span>
                    <button type="button" className="hm-notif-copy hm-notif-callbtn" onClick={() => callBack(m)} title={ru ? "Перезвонить" : "Call back"}>
                      <b>@{m.name}</b>
                      <small>{ru ? "Пропущенный звонок · нажмите, чтобы перезвонить" : "Missed call · tap to call back"}</small>
                    </button>
                    <span className="hm-notif-meta">
                      <span className="hm-notif-time">{time(m.created)}</span>
                      <button type="button" className="hm-notif-dismiss" onClick={() => void hideMissed(m.id)} aria-label={ru ? "Скрыть уведомление" : "Dismiss notification"} title={ru ? "Скрыть" : "Dismiss"}>✕</button>
                    </span>
                  </div>
                ))}
              </div>
            )}

            {token && loaded && unreadChats.length === 0 && missed.length === 0 && !hasUpdate && !callLive && (
              <p className="hm-notif-empty">{ru ? "Новых уведомлений нет." : "No new notifications."}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
