"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { AUTO_OFF, SESSION_EVENT, useSocial } from "@/lib/social";
import {
  acceptCall, callError, callUser, clearCallError, declineCall, fmtSecs,
  getMissedCalls, markMissedCallSeen, hangup, setCallVolume, startCalls,
  stopCalls, toggleCam, toggleMute, useCallState, getCallState, type MissedCall
} from "@/lib/calls";
import Avatar from "./Avatar";
import { enablePush, pushState, type PushState } from "@/lib/push";

function VideoEl({ stream, mirror = false, className = "" }: {
  stream: MediaStream | null;
  mirror?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.srcObject = stream;
    if (stream) void video.play().catch(() => {});
  }, [stream]);

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      className={className}
      style={mirror ? { transform: "scaleX(-1)" } : undefined}
    />
  );
}

function Svg({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const ICON_FULL = "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5";       // четыре уголка наружу: на весь экран
const ICON_SHRINK = "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5";     // уголки внутрь: уменьшить
const ICON_MINIMIZE = "M5 12h14";                                  // чёрточка: свернуть в маленькую плашку
const ICON_RESTORE = "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7";   // стрелки по диагонали: развернуть

function BarBtn({ onClick, label, dark = false, showText = false, children }: {
  onClick: () => void; label: string; dark?: boolean; showText?: boolean; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={"flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 text-sm font-semibold shadow-sm transition duration-200 active:scale-95 " +
        (dark ? "bg-white/20 text-white hover:bg-white/30" : "bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700")}
    >
      {children}
      {showText && <span>{label}</span>}
    </button>
  );
}

function ActionButton({
  children, onClick, danger = false, primary = false, label
}: {
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  primary?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={
        "flex min-w-0 min-h-[88px] flex-col items-center justify-center gap-2 rounded-3xl border border-gray-200/70 px-3 py-4 text-sm font-semibold shadow-sm transition duration-200 hover:-translate-y-0.5 active:scale-95 dark:border-gray-700/70 " +
        (danger
          ? "bg-gradient-to-br from-red-500 to-rose-700 text-white shadow-lg shadow-red-600/20 hover:brightness-110"
          : primary
            ? "bg-gradient-to-br from-emerald-500 to-green-700 text-white shadow-lg shadow-emerald-600/20 hover:brightness-110"
            : "bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-gray-800 dark:text-white dark:hover:bg-gray-700")
      }
    >
      {children}
    </button>
  );
}

export default function CallWindow() {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const c = useCallState();

  const [secs, setSecs] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const setCallCollapsed = (value: boolean) => {
    setCollapsed(value);
    try { sessionStorage.setItem("himeet_call_collapsed", value ? "1" : "0"); } catch {}
  };
  // при переходе на другую страницу окно звонка уменьшается в плашку и не закрывает страницу
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (getCallState().status !== "idle" && getCallState().status !== "off") { setExpanded(false); setCallCollapsed(true); }
  }, [pathname]);
  // новый входящий или исходящий звонок открывается целиком; сохранённое «свёрнуто» от прошлого звонка не действует
  useEffect(() => {
    if (c.status === "incoming" || c.status === "calling" || c.status === "idle") { setExpanded(false); setCallCollapsed(false); }
  }, [c.status]);
  const base = useRef({ at: 0, secs: 0 });
  const lastEnded = useRef(0);
  const [pushStatus, setPushStatus] = useState<PushState>("unsupported");
  const [missedCalls, setMissedCalls] = useState<MissedCall[]>([]);
  useEffect(() => {
    try { setCollapsed(sessionStorage.getItem("himeet_call_collapsed") === "1"); } catch {}
  }, []);

  useEffect(() => {
    if (!token) {
      setMissedCalls([]);
      return;
    }
    let alive = true;
    const load = () => {
      void getMissedCalls(token).then((items) => {
        if (alive) setMissedCalls(items);
      });
    };
    load();
    const timer = setInterval(load, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [token]);

  useEffect(() => {
    if (token) startCalls(token);
  }, [token]);

  useEffect(() => {
    const onSession = () => {
      try {
        if (sessionStorage.getItem(AUTO_OFF) === "1") stopCalls();
      } catch {}
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, []);

  useEffect(() => {
    if (!token) {
      setPushStatus("unsupported");
      return;
    }
    let alive = true;
    const setup = async () => {
      const status = await pushState();
      if (!alive) return;
      setPushStatus(status);
      if (status === "off" && Notification.permission === "granted") {
        try {
          const next = await enablePush(token);
          if (alive) setPushStatus(next);
        } catch {
          if (alive) setPushStatus("off");
        }
      }
    };
    void setup();
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    base.current = { at: Date.now(), secs: c.secs };
    setSecs(c.secs);
  }, [c.secs]);

  useEffect(() => {
    if (c.status !== "active") return;
    const timer = setInterval(() => {
      setSecs(base.current.secs + Math.floor((Date.now() - base.current.at) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [c.status]);

  useEffect(() => {
    if (!c.error) return;
    toast(callError(c.error, ru), c.error === "other_tab" ? "info" : "err");
    clearCallError();
  }, [c.error, ru, toast]);

  useEffect(() => {
    if (!c.ended || c.ended.at === lastEnded.current) return;
    lastEnded.current = c.ended.at;
    setExpanded(false);
    setCallCollapsed(false);
    if (c.ended.reason === "hangup" && c.ended.secs > 0) {
      toast((ru ? "Звонок завершён · " : "Call ended · ") + fmtSecs(c.ended.secs), "info");
    } else {
      toast(callError(c.ended.reason, ru), "info");
    }
  }, [c.ended, ru, toast]);

  if (!token) return null;

  if (!c.peer || !["incoming", "calling", "connecting", "active"].includes(c.status)) {
    const missedShown = missedCalls.filter((item) => !item.seen && Date.now() - item.created < 24 * 3600 * 1000);
    if (!missedShown.length && pushStatus !== "off") return null;

    const unread = missedShown.filter((item) => !item.seen).length;

    return (
      <div className="hm-call-prompt fixed bottom-3 left-3 right-3 z-[90] mx-auto flex max-w-md flex-col gap-2 text-sm">
        {!!missedShown.length && (
          <div className="rounded-2xl border border-amber-400/40 bg-white p-3 text-gray-900 shadow-xl dark:bg-gray-900 dark:text-white">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="font-semibold">
                {ru ? "Пропущенные звонки" : "Missed calls"}
                {unread > 0 && <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs text-white">{unread}</span>}
              </div>
              <span className="text-xs opacity-60">{missedShown.length}</span>
            </div>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {missedShown.slice(0, 10).map((item) => (
                <div key={item.id} className="flex items-center gap-2 rounded-xl bg-gray-100 p-2 dark:bg-gray-800">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">
                      {item.name ? `@${item.name}` : (ru ? "Пользователь" : "User")}
                      {!item.seen && <span className="ml-2 text-xs text-amber-600">{ru ? "Новый" : "New"}</span>}
                    </div>
                    <div className="text-xs opacity-60">
                      {new Date(item.created).toLocaleString(ru ? "ru-RU" : undefined)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary !px-3 !py-2"
                    disabled={!item.name}
                    onClick={async () => {
                      await markMissedCallSeen(token, item.id);
                      setMissedCalls((prev) => prev.map((x) => x.id === item.id ? { ...x, seen: true } : x));
                      if (item.name) void callUser(item.name, false);
                    }}
                  >
                    {ru ? "Перезвонить" : "Call back"}
                  </button>
                  {!item.seen && (
                    <button
                      type="button"
                      className="btn btn-ghost !px-2 !py-2"
                      title={ru ? "Отметить прочитанным" : "Mark as read"}
                      onClick={async () => {
                        await markMissedCallSeen(token, item.id);
                        setMissedCalls((prev) => prev.map((x) => x.id === item.id ? { ...x, seen: true } : x));
                      }}
                    >✓</button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {pushStatus === "off" && (
          <div className="rounded-2xl border border-violet-400/40 bg-white p-3 text-gray-900 shadow-xl dark:bg-gray-900 dark:text-white">
            <div className="font-semibold">{ru ? "Не пропускайте входящие звонки" : "Never miss incoming calls"}</div>
            <div className="mt-1 opacity-70">{ru ? "Включите уведомления, чтобы получать звонки, даже когда HiMeet закрыт." : "Enable notifications to receive calls when HiMeet is closed."}</div>
            <button
              type="button"
              className="btn btn-primary mt-2 w-full"
              onClick={async () => {
                try {
                  const next = await enablePush(token);
                  setPushStatus(next);
                  if (next === "on") toast(ru ? "Уведомления о звонках включены" : "Call notifications enabled", "ok");
                } catch {
                  toast(ru ? "Не удалось включить уведомления. Проверьте настройки браузера." : "Could not enable notifications. Check browser settings.", "err");
                }
              }}
            >
              {ru ? "🔔 Включить уведомления" : "🔔 Enable notifications"}
            </button>
          </div>
        )}
      </div>
    );
  }

  const incoming = c.status === "incoming";
  const calling = c.status === "calling";
  const connecting = c.status === "connecting";
  const active = c.status === "active";
  // показываем только собеседника, и только когда у него включена камера
  const remoteTracks = c.remoteVideo?.getVideoTracks().filter((track) => track.readyState === "live") ?? [];
  const localTracks = c.localVideo?.getVideoTracks().filter((track) => track.readyState === "live") ?? [];
  // Показываем реально полученную видеодорожку, не блокируя её флагом сигнализации.
  const showRemote = active && remoteTracks.length > 0;
  const showLocal = active && c.cam && localTracks.length > 0;
  const showVideo = active && (c.videoCall || c.peerCam || c.cam);

  const statusText = incoming
    ? (ru ? "Входящий звонок" : "Incoming call")
    : calling
      ? (ru ? "Вызов…" : "Calling…")
      : connecting
        ? (ru ? "Подключение…" : "Connecting…")
        : fmtSecs(secs);

  if (collapsed) {
    return (
      <div className="fixed bottom-4 right-4 z-[100] pointer-events-auto max-w-[calc(100vw-24px)]">
        <div className="flex items-center gap-3 rounded-3xl border border-gray-200/80 bg-white/95 p-3 shadow-2xl shadow-black/20 backdrop-blur-xl dark:border-gray-700 dark:bg-gray-900/95">
          <div className="relative">
            <Avatar name={c.peer.name} src={c.peer.avatar} size={42} />
            <span className={"absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white dark:border-gray-900 " + (active ? "bg-emerald-500" : "bg-amber-500")} />
          </div>
          <div className="min-w-0">
            <div className="max-w-28 truncate text-sm font-semibold">@{c.peer.name}</div>
            <div className="text-xs text-emerald-600">{statusText}</div>
          </div>
          <BarBtn onClick={() => setCallCollapsed(false)} label={ru ? "Развернуть" : "Expand"}>
            <Svg d={ICON_RESTORE} />
          </BarBtn>
          <button type="button" className="rounded-xl bg-red-600 px-3 py-2 text-white" onClick={hangup} aria-label={ru ? "Завершить звонок" : "End call"}>✕</button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={expanded
        ? "fixed inset-0 z-[100] pointer-events-none"
        : "fixed inset-x-0 bottom-3 z-[100] flex justify-center px-3 pointer-events-none"}
      role="dialog"
      aria-live="assertive"
      aria-label={statusText}
    >
      <div className={expanded
        ? "pointer-events-auto absolute inset-0 flex flex-col bg-[#10131b] text-white"
        : "pointer-events-auto w-full max-w-md overflow-hidden rounded-[30px] border border-gray-200/70 bg-white text-gray-900 shadow-[0_24px_90px_rgba(0,0,0,0.28)] dark:border-white/10 dark:bg-[#111722] dark:text-white"}
      >
        <div className={expanded ? "flex items-center gap-3 p-4" : "flex items-center gap-3 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white px-5 py-4 dark:border-white/5 dark:from-[#182231] dark:to-[#111722]"}>
          <div className="relative shrink-0">
            <Avatar name={c.peer.name} src={c.peer.avatar} size={expanded ? 44 : 58} />
            {(incoming || calling) && (
              <span className="absolute -inset-1 animate-ping rounded-full border-2 border-emerald-500/40" />
            )}
            {active && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 dark:border-gray-950" />}
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-bold">@{c.peer.name}</div>
            <div className={"mt-0.5 text-sm " + (active ? "font-semibold text-emerald-600" : "text-gray-500 dark:text-gray-400")}>
              {statusText}
            </div>
          </div>

          {showVideo && (
            <BarBtn
              dark={expanded}
              showText={expanded}
              onClick={() => setExpanded(!expanded)}
              label={expanded ? (ru ? "Уменьшить" : "Shrink") : (ru ? "На весь экран" : "Fullscreen")}
            >
              <Svg d={expanded ? ICON_SHRINK : ICON_FULL} />
            </BarBtn>
          )}
          <BarBtn
            dark={expanded}
            showText={expanded}
            onClick={() => setCallCollapsed(true)}
            label={ru ? "Свернуть" : "Minimize"}
          >
            <Svg d={ICON_MINIMIZE} />
          </BarBtn>
        </div>

        {showVideo ? (
          <div className={expanded
            ? "relative min-h-0 flex-1 overflow-hidden bg-black"
            : "relative mx-3 aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 bg-black shadow-xl"}
          >
            {showRemote
              ? <VideoEl stream={c.remoteVideo} className="absolute inset-0 h-full w-full object-contain" />
              : <div className="absolute inset-0 grid place-items-center text-center text-sm text-white/70">{ru ? "Ожидаем видео собеседника…" : "Waiting for remote video…"}</div>}
            {showLocal && (
              <div className="absolute bottom-3 right-3 z-10 h-24 w-20 overflow-hidden rounded-xl border border-white/70 bg-black shadow-xl sm:h-32 sm:w-28">
                <VideoEl stream={c.localVideo} mirror className="h-full w-full object-cover" />
              </div>
            )}
          </div>
        ) : (
          <div className={expanded
            ? "flex min-h-0 flex-1 flex-col items-center justify-center gap-5"
            : "flex flex-col items-center px-5 pt-8 pb-6"}
          >
            <div className="relative mb-5">
              <div className="absolute -inset-7 animate-pulse rounded-full bg-gradient-to-br from-emerald-400/20 to-cyan-400/10 blur-xl" />
              <div className="relative rounded-full p-1 ring-2 ring-emerald-400/30 shadow-[0_0_45px_rgba(16,185,129,0.18)]">
                <Avatar name={c.peer.name} src={c.peer.avatar} size={expanded ? 150 : 104} />
              </div>
            </div>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {incoming
                ? (ru ? "Хочет поговорить с вами" : "Wants to talk to you")
                : calling
                  ? (c.reach === "push" || c.reach === "tg"
                      ? (ru ? "Не в сети — отправили уведомление, ждём…" : "Offline — notification sent, waiting…")
                      : c.reach === "none"
                        ? (ru ? "Не в сети, уведомления выключены — может не ответить" : "Offline, notifications off — may not answer")
                        : (ru ? "Ожидаем ответа…" : "Waiting for an answer…"))
                  : connecting
                    ? (ru ? "Устанавливаем соединение…" : "Establishing connection…")
                    : (ru ? "Голосовой звонок" : "Voice call")}
            </div>
            {active && <div className="mt-1 text-3xl font-semibold tabular-nums">{fmtSecs(secs)}</div>}
          </div>
        )}

        <div className={expanded ? "shrink-0 p-4" : "border-t border-gray-100 px-5 pt-4 pb-5 dark:border-white/5"}>
          {active && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-gray-200/70 bg-gray-50 px-4 py-3 dark:border-white/5 dark:bg-[#1a2432]">
              <span aria-hidden="true">🔊</span>
              <input
                aria-label={ru ? "Громкость собеседника" : "Call volume"}
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={c.volume}
                onChange={(e) => setCallVolume(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
              <span className="min-w-10 text-right text-xs tabular-nums text-gray-500">{Math.round(Math.min(1, c.volume) * 100)}%</span>
            </div>
          )}

          {incoming ? (
            <div className="grid grid-cols-2 gap-3">
              <ActionButton danger onClick={declineCall} label={ru ? "Отклонить звонок" : "Decline call"}>
                <span className="text-2xl">✕</span>
                {ru ? "Отклонить" : "Decline"}
              </ActionButton>
              <ActionButton primary onClick={() => void acceptCall()} label={ru ? "Принять звонок" : "Accept call"}>
                <span className="text-2xl">📞</span>
                {ru ? "Принять" : "Accept"}
              </ActionButton>
            </div>
          ) : active ? (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <ActionButton onClick={toggleMute} primary={c.muted} label={c.muted ? (ru ? "Включить микрофон" : "Unmute") : (ru ? "Выключить микрофон" : "Mute")}>
                <span className="text-2xl">{c.muted ? "🔇" : "🎙️"}</span>
                {c.muted ? (ru ? "Выкл." : "Muted") : (ru ? "Микрофон" : "Mute")}
              </ActionButton>
              <ActionButton onClick={() => void toggleCam()} primary={c.cam} label={c.cam ? (ru ? "Выключить камеру" : "Turn camera off") : (ru ? "Включить камеру" : "Turn camera on")}>
                <span className="text-2xl">{c.cam ? "📷" : "🚫"}</span>
                {c.cam ? (ru ? "Камера" : "Camera") : (ru ? "Без видео" : "No video")}
              </ActionButton>
              <ActionButton danger onClick={hangup} label={ru ? "Завершить звонок" : "End call"}>
                <span className="text-2xl">📵</span>
                {ru ? "Завершить" : "End"}
              </ActionButton>
            </div>
          ) : (
            <button
              type="button"
              onClick={hangup}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 to-rose-700 px-4 py-4 font-semibold text-white shadow-lg shadow-red-600/20 transition hover:brightness-110 active:scale-[0.98]"
            >
              <span className="text-xl">✕</span>
              {ru ? "Отменить вызов" : "Cancel call"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
