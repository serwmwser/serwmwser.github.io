"use client";

import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import {
  acceptCall, callError, callUser, clearCallError, declineCall, fmtSecs,
  getMissedCalls, markMissedCallSeen, hangup, setCallVolume, startCalls,
  stopCalls, toggleCam, toggleMute, useCallState, type MissedCall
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
    const v = ref.current;
    if (!v) return;
    v.srcObject = stream;
    if (stream) void v.play().catch(() => {});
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

export default function CallWindow() {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const c = useCallState();

  const [secs, setSecs] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const base = useRef({ at: 0, secs: 0 });
  const lastEnded = useRef(0);
  const [pushStatus, setPushStatus] = useState<PushState>("unsupported");
  const [missedCalls, setMissedCalls] = useState<MissedCall[]>([]);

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
    startCalls(token || "");
    return () => { if (!token) stopCalls(); };
  }, [token]);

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
    const t = setInterval(() => {
      setSecs(base.current.secs + Math.floor((Date.now() - base.current.at) / 1000));
    }, 1000);
    return () => clearInterval(t);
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
    setCollapsed(false);
    if (c.ended.reason === "hangup" && c.ended.secs > 0) {
      toast((ru ? "Звонок завершён · " : "Call ended · ") + fmtSecs(c.ended.secs), "info");
    } else {
      toast(callError(c.ended.reason, ru), "info");
    }
  }, [c.ended, ru, toast]);

  if (!token) return null;

  if (!c.peer || !["incoming", "calling", "connecting", "active"].includes(c.status)) {
    if (!missedCalls.length && pushStatus !== "off") return null;

    const unread = missedCalls.filter((item) => !item.seen).length;

    return (
      <div className="fixed bottom-3 left-3 right-3 z-[90] mx-auto flex max-w-md flex-col gap-2 text-sm">
        {!!missedCalls.length && (
          <div className="rounded-2xl border border-amber-400/40 bg-white p-3 text-gray-900 shadow-xl dark:bg-gray-900 dark:text-white">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="font-semibold">
                {ru ? "Пропущенные звонки" : "Missed calls"}
                {unread > 0 && <span className="ml-2 rounded-full bg-amber-500 px-2 py-0.5 text-xs text-white">{unread}</span>}
              </div>
              <span className="text-xs opacity-60">{missedCalls.length}</span>
            </div>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {missedCalls.slice(0, 10).map((item) => (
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

  const active = c.status === "active";
  const label =
    c.status === "incoming" ? (ru ? "Входящий звонок" : "Incoming call") :
    c.status === "calling" ? (ru ? "Вызываем…" : "Calling…") :
    c.status === "connecting" ? (ru ? "Соединяем…" : "Connecting…") :
    fmtSecs(secs);

  const showRemote = active && !!c.remoteVideo?.getVideoTracks().length;
  const showLocal = active && c.cam && !!c.localVideo;
  const showVideo = showRemote || showLocal;

  if (collapsed) {
    return (
      <div className="fixed bottom-3 right-3 z-[100] pointer-events-auto">
        <div className="card flex items-center gap-2 !p-2 shadow-2xl">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span className="max-w-32 truncate text-sm font-semibold">@{c.peer.name}</span>
          <span className="text-xs tabular-nums">{label}</span>
          <button className="btn btn-ghost !px-2" onClick={() => setCollapsed(false)} aria-label={ru ? "Развернуть" : "Expand"}>↗</button>
          <button className="btn btn-danger !px-2" onClick={hangup} aria-label={ru ? "Завершить" : "Hang up"}>✕</button>
        </div>
      </div>
    );
  }

  return (
    <div className={
      expanded
        ? "fixed inset-0 z-[100] pointer-events-none"
        : "fixed inset-x-0 bottom-4 z-[100] flex justify-center px-4 pointer-events-none"
    } role="dialog" aria-live="assertive" aria-label={label}>
      <div className={
        expanded
          ? "absolute inset-0 bg-black pointer-events-auto flex flex-col"
          : "card pointer-events-auto w-full !p-4 shadow-2xl " + (showVideo ? "max-w-lg" : "max-w-sm")
      }>
        <div className={
          expanded
            ? "flex items-center gap-3 p-3 text-white"
            : "flex items-center gap-3"
        }>
          {!expanded && <Avatar name={c.peer.name} src={c.peer.avatar} size={showVideo ? 40 : 56} />}
          <div className="min-w-0 flex-1">
            <div className={"truncate font-semibold " + (expanded ? "text-white" : "")}>@{c.peer.name}</div>
            <div className={"text-sm " + (active ? "text-emerald-500 font-semibold" : "opacity-70")}>{label}</div>
          </div>
          <button className={expanded ? "text-white px-3 py-2" : "btn btn-ghost !px-2"} onClick={() => setCollapsed(true)} title={ru ? "Свернуть" : "Minimize"}>－</button>
          {showVideo && (
            <button className={expanded ? "text-white px-3 py-2" : "btn btn-ghost !px-2"} onClick={() => setExpanded(!expanded)} title={expanded ? (ru ? "Свернуть видео" : "Exit fullscreen") : (ru ? "На весь экран" : "Fullscreen")}>
              {expanded ? "⤢" : "⛶"}
            </button>
          )}
        </div>

        {showVideo && (
          <div className={
            expanded
              ? "relative flex-1 min-h-0 overflow-hidden bg-black"
              : "relative mt-3 aspect-[4/3] w-full overflow-hidden rounded-xl bg-black"
          }>
            {showRemote
              ? <VideoEl stream={c.remoteVideo} className="absolute inset-0 h-full w-full object-contain" />
              : <div className="absolute inset-0 grid place-items-center text-center text-sm text-white/70">{ru ? "Ожидаем видео собеседника…" : "Waiting for remote video…"}</div>}
            {showLocal && (
              <VideoEl
                stream={c.localVideo}
                mirror
                className={expanded
                  ? "absolute bottom-4 right-4 h-32 w-auto max-w-[30%] rounded-xl border border-white/40 object-cover shadow-lg"
                  : "absolute bottom-2 right-2 h-24 w-auto rounded-lg border border-white/40 object-cover shadow-lg"
                }
              />
            )}
          </div>
        )}

        <div className={expanded ? "p-3 text-white" : ""}>
          {active && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-xs whitespace-nowrap">🔊</span>
              <input
                aria-label={ru ? "Громкость собеседника" : "Call volume"}
                type="range"
                min="0.5"
                max="3"
                step="0.1"
                value={c.volume}
                onChange={(e) => setCallVolume(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
              <span className="text-xs tabular-nums whitespace-nowrap">{Math.round(c.volume * 100)}%</span>
            </div>
          )}

          <div className={"mt-3 gap-2 " + (active ? "grid grid-cols-3" : "flex")}>
            {c.status === "incoming" ? (
              <>
                <button type="button" className="btn btn-primary flex-1" onClick={() => void acceptCall()}>📞 {ru ? "Принять" : "Accept"}</button>
                <button type="button" className="btn btn-danger flex-1" onClick={declineCall}>{ru ? "Отклонить" : "Decline"}</button>
              </>
            ) : (
              <>
                {active && (
                  <>
                    <button type="button" className={"btn " + (c.muted ? "btn-primary" : "btn-ghost")} onClick={toggleMute}>
                      {c.muted ? "🔇 " + (ru ? "Звук выкл." : "Muted") : "🎙 " + (ru ? "Микрофон" : "Mic")}
                    </button>
                    <button type="button" className={"btn " + (c.cam ? "btn-primary" : "btn-ghost")} onClick={() => void toggleCam()}>
                      {c.cam ? "📷 " + (ru ? "Камера вкл." : "Cam on") : "📷 " + (ru ? "Камера" : "Camera")}
                    </button>
                  </>
                )}
                <button type="button" className={"btn btn-danger " + (active ? "" : "flex-1")} onClick={hangup}>
                  {c.status === "calling" ? (ru ? "Отмена" : "Cancel") : (ru ? "Завершить" : "Hang up")}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
