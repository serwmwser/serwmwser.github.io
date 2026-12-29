"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { AUTO_OFF, SESSION_EVENT, useSocial } from "@/lib/social";
import {
  acceptCall, callError, callsInProgress, callUser, canSwitchCallSpeaker, clearCallError, declineCall, fmtSecs,
  getMissedCalls, markMissedCallSeen, hangup, setCallVolume, setCallSpeaker, startCalls,
  stopCalls, toggleCam, toggleMute, useCallState, getCallState, type MissedCall
} from "@/lib/calls";
import Avatar from "./Avatar";
import { enablePush, pushState, type PushState } from "@/lib/push";
import { goTo } from "@/lib/nav";
import { BASE } from "@/lib/urls";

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

function CtrlButton({ onClick, label, icon, tone = "dark", pressed }: {
  onClick: () => void;
  label: string;
  icon: string;
  tone?: "dark" | "blue" | "red" | "green";
  pressed?: boolean;
}) {
  const tones = {
    dark: "border-white/10 bg-white/10 text-white hover:bg-white/15",
    blue: "border-sky-300/40 bg-sky-600 text-white shadow-lg shadow-sky-950/30",
    red: "border-red-300/40 bg-gradient-to-br from-red-500 to-rose-700 text-white shadow-lg shadow-red-950/40",
    green: "border-emerald-300/40 bg-gradient-to-br from-emerald-500 to-green-700 text-white shadow-lg shadow-emerald-950/40",
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={"hm-call-btn flex min-h-[68px] min-w-0 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2 text-xs font-semibold transition active:scale-95 " + tones[tone]}
    >
      <span className="hm-call-ico text-2xl leading-none" aria-hidden="true">{icon}</span>
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

export default function CallWindow() {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const c = useCallState();

  const [secs, setSecs] = useState(0);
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
    if (getCallState().status !== "idle" && getCallState().status !== "off") setCallCollapsed(true);
  }, [pathname]);
  // новый входящий или исходящий звонок открывается целиком; сохранённое «свёрнуто» от прошлого звонка не действует
  useEffect(() => {
    if (c.status === "incoming" || c.status === "calling" || c.status === "idle") { setCallCollapsed(false); }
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

  // Новая версия сайта применилась во время звонка — перезагружаем страницу только после его окончания.
  useEffect(() => {
    if (callsInProgress()) return;
    const w = window as unknown as { __hmReloadAfterCall?: boolean };
    if (w.__hmReloadAfterCall) {
      w.__hmReloadAfterCall = false;
      window.location.reload();
    }
  }, [c.status]);

  // Идущий звонок не должен оборваться из-за случайной полной перезагрузки страницы при переходе в раздел.
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (!callsInProgress()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, []);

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
    setCallCollapsed(false);
    if (c.ended.reason === "hangup" && c.ended.secs > 0) {
      toast((ru ? "Звонок завершён · " : "Call ended · ") + fmtSecs(c.ended.secs), "info");
    } else {
      toast(callError(c.ended.reason, ru), "info");
    }
  }, [c.ended, ru, toast]);

  // Идущий звонок важнее временно пустого токена: окно и соединение не пропадают при переходах
  if (!token && !callsInProgress()) return null;

  if (!c.peer || !["incoming", "calling", "connecting", "active"].includes(c.status)) {
    const missedShown = missedCalls.filter((item) => !item.seen && Date.now() - item.created < 24 * 3600 * 1000);
    if (!missedShown.length && pushStatus !== "off") return null;

    const unread = missedShown.filter((item) => !item.seen).length;

    return (
      <div className="fixed bottom-3 left-3 right-3 z-[90] mx-auto flex max-w-md flex-col gap-2 text-sm">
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

  const audioHint = incoming
    ? (ru ? "Хочет поговорить с вами" : "Wants to talk to you")
    : calling
      ? (c.reach === "push" || c.reach === "tg"
          ? (ru ? "Не в сети — отправили уведомление, ждём…" : "Offline — notification sent, waiting…")
          : c.reach === "none"
            ? (ru ? "Не в сети, уведомления выключены — может не ответить" : "Offline, notifications off — may not answer")
            : (ru ? "Ожидаем ответа…" : "Waiting for an answer…"))
      : connecting
        ? (ru ? "Устанавливаем соединение…" : "Establishing connection…")
        : (ru ? "Голосовой звонок" : "Voice call");

  const openChat = () => {
    if (!c.peer) return;
    setCallCollapsed(true);
    // если чат уже открыт, ChatPanel переключится на собеседника по этому событию
    try { window.dispatchEvent(new CustomEvent("hm:open-chat", { detail: c.peer.name })); } catch { /* необязательно */ }
    goTo(`${BASE}/messages/?with=${encodeURIComponent(c.peer.name)}`);
  };

  // кнопку «Громкая связь» показываем только там, где браузер действительно умеет переключать вывод
  const canSpeaker = active && canSwitchCallSpeaker();

  const onSpeaker = async () => {
    const ok = await setCallSpeaker(!c.speaker);
    if (!ok) toast(ru ? "Этот браузер не умеет переключать на разговорный динамик — звук остаётся в громкой связи" : "This browser cannot switch to the earpiece — sound stays on the loudspeaker", "info");
  };

  if (collapsed) {
    return (
      <div className="fixed bottom-20 right-3 z-[100] pointer-events-auto max-w-[calc(100vw-24px)] sm:bottom-4">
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
      className="fixed inset-0 z-[100] flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0b0e14] text-white"
      role="dialog"
      aria-live="assertive"
      aria-label={statusText}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(16,185,129,0.22),transparent_60%)]" />

      {showVideo && (
        <>
          {showRemote
            ? <VideoEl stream={c.remoteVideo} className="absolute inset-0 h-full w-full bg-black object-cover" />
            : <div className="absolute inset-0 grid place-items-center bg-black text-center text-sm text-white/70">{ru ? "Ожидаем видео собеседника…" : "Waiting for remote video…"}</div>}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />
        </>
      )}

      {showVideo && showLocal && (
        <div
          className="hm-call-pip absolute right-3 z-20 h-36 w-28 overflow-hidden rounded-2xl border border-white/50 bg-black shadow-2xl"
          style={{ top: "calc(env(safe-area-inset-top, 0px) + 64px)" }}
        >
          <VideoEl stream={c.localVideo} mirror className="h-full w-full object-cover" />
        </div>
      )}

      <div className="relative z-10 flex shrink-0 items-center gap-3 px-4 pb-2" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}>
        {!showVideo && (
          <span className="relative shrink-0">
            <Avatar name={c.peer.name} src={c.peer.avatar} size={44} />
            {active && <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#0b0e14] bg-emerald-500" />}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">@{c.peer.name}</div>
          <div className="text-xs font-medium text-white/70">
            {statusText}{active ? (ru ? " · идёт звонок" : " · in call") : ""}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCallCollapsed(true)}
          aria-label={ru ? "Свернуть в плашку" : "Minimize to a chip"}
          title={ru ? "Свернуть в плашку" : "Minimize to a chip"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur transition hover:bg-white/20 active:scale-95"
        >
          <Svg d={ICON_MINIMIZE} />
        </button>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-hidden px-6">
        {!showVideo && (
          <div className="hm-call-mid flex flex-col items-center gap-4 text-center">
            <div className="hm-call-avatar relative">
              <div className="hm-call-ring absolute -inset-7 animate-pulse rounded-full bg-gradient-to-br from-emerald-400/30 to-cyan-400/10 blur-xl" />
              <div className="relative rounded-full p-1 ring-2 ring-emerald-400/40 shadow-[0_0_60px_rgba(16,185,129,0.28)]">
                <Avatar name={c.peer.name} src={c.peer.avatar} size={150} />
              </div>
            </div>
            <div className="hm-call-hint text-sm text-white/70">{audioHint}</div>
            {active && <div className="hm-call-timer text-3xl font-semibold tabular-nums">{fmtSecs(secs)}</div>}
          </div>
        )}
      </div>

      <div
        className="hm-call-actions relative z-10 shrink-0 px-3 pt-1"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)" }}
      >
        {active && (
          <div className="mx-auto mb-3 flex w-full max-w-md items-center gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-1.5 backdrop-blur">
            <span aria-hidden="true" className="text-base">🔈</span>
            <input
              aria-label={ru ? "Громкость собеседника" : "Call volume"}
              type="range"
              min="0.1"
              max="1"
              step="0.05"
              value={c.volume}
              onChange={(e) => setCallVolume(Number(e.target.value))}
              className="h-8 w-full cursor-pointer accent-emerald-400"
            />
            <span className="min-w-10 text-right text-xs tabular-nums text-white/80">{Math.round(Math.min(1, c.volume) * 100)}%</span>
          </div>
        )}

        <div className="mx-auto w-full max-w-md">
          {incoming ? (
            <div className="grid grid-cols-2 gap-3">
              <CtrlButton tone="red" icon="✕" label={ru ? "Отклонить" : "Decline"} onClick={declineCall} />
              <CtrlButton tone="green" icon="📞" label={ru ? "Принять" : "Accept"} onClick={() => void acceptCall()} />
            </div>
          ) : active ? (
            <>
              <div className={"grid gap-2 sm:gap-3 " + (canSpeaker ? "grid-cols-3" : "grid-cols-2")}>
                <CtrlButton
                  icon={c.muted ? "🔇" : "🎙️"}
                  pressed={c.muted}
                  tone={c.muted ? "blue" : "dark"}
                  label={c.muted ? (ru ? "Без микрофона" : "Muted") : (ru ? "Микрофон" : "Mute")}
                  onClick={toggleMute}
                />
                {canSpeaker && (
                  <CtrlButton
                    icon={c.speaker ? "🔊" : "📱"}
                    pressed={!c.speaker}
                    tone={c.speaker ? "dark" : "blue"}
                    label={c.speaker ? (ru ? "Громкая связь" : "Speaker") : (ru ? "Динамик телефона" : "Earpiece")}
                    onClick={() => void onSpeaker()}
                  />
                )}
                <CtrlButton
                  icon={c.cam ? "📷" : "🚫"}
                  pressed={c.cam}
                  tone={c.cam ? "blue" : "dark"}
                  label={c.cam ? (ru ? "Камера вкл." : "Camera on") : (ru ? "Камера выкл." : "Camera off")}
                  onClick={() => void toggleCam()}
                />
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:gap-3">
                <CtrlButton icon="💬" tone="dark" label={ru ? "Написать" : "Message"} onClick={openChat} />
                <CtrlButton icon="📵" tone="red" label={ru ? "Завершить" : "End call"} onClick={hangup} />
              </div>
              <p className="mt-2 text-center text-[11px] leading-tight text-white/50">
                {ru ? "Звонок не прервётся, если открыть другой раздел или свернуть окно" : "The call keeps going if you open another section or minimize this window"}
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={hangup}
              className="flex min-h-[60px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 to-rose-700 px-4 py-4 font-semibold text-white shadow-lg shadow-red-900/30 transition hover:brightness-110 active:scale-[0.98]"
            >
              <span className="text-xl" aria-hidden="true">✕</span>
              {ru ? "Отменить вызов" : "Cancel call"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
