"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import {
  installAlarmAudioUnlock, isAlarmRinging, isMelodyId, melodyForAlertTag,
  startAlarmRing, stopAlarmRing, unlockAlarmAudio, type MelodyId,
} from "@/lib/alarmSound";

type AlarmInfo = { tag: string; title: string; body: string; melody: MelodyId };

/** Глобальный слой будильника: звучит на любом разделе HiMeet, пока вкладка открыта, и показывает кнопку «Стоп». */
export default function DiaryAlarmRuntime() {
  const { lang } = useApp();
  const isRu = lang === "ru";
  const [alarm, setAlarm] = useState<AlarmInfo | null>(null);
  const [ringing, setRinging] = useState(false);
  const alarmRef = useRef<AlarmInfo | null>(null);

  const ring = useCallback(async (info: AlarmInfo, forceUnlock = false) => {
    alarmRef.current = info;
    setAlarm(info);
    if (forceUnlock) await unlockAlarmAudio();
    const started = await startAlarmRing(info.melody, info);
    setRinging(started || isAlarmRinging());
  }, []);

  useEffect(() => {
    const uninstall = installAlarmAudioUnlock();
    const onState = (event: Event) => {
      const detail = (event as CustomEvent<{ ringing?: boolean; tag?: string; title?: string; body?: string; melody?: string }>).detail;
      setRinging(Boolean(detail?.ringing));
      if (!detail?.ringing) {
        alarmRef.current = null;
        setAlarm(null);
        return;
      }
      // Звук мог запустить сам ежедневник (таймер/будильник на его странице) — показываем общий оверлей со «Стоп».
      const tag = detail.tag || alarmRef.current?.tag || "diary-alert-" + Date.now();
      const info: AlarmInfo = {
        tag,
        title: detail.title || (isRu ? "Будильник HiMeet" : "HiMeet alarm"),
        body: detail.body || "",
        melody: isMelodyId(detail.melody) ? detail.melody : melodyForAlertTag(tag),
      };
      alarmRef.current = info;
      setAlarm(current => current?.tag === tag && current.melody === info.melody ? current : info);
    };
    const onServiceWorkerMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; tag?: string; title?: string; body?: string; melody?: string } | null;
      if (data?.type === "himeet-alarm-stop") {
        stopAlarmRing(true);
        setRinging(false);
        setAlarm(null);
        return;
      }
      if (data?.type !== "himeet-diary-alert") return;
      const tag = data.tag || "diary-alert-" + Date.now();
      const melody = isMelodyId(data.melody) ? data.melody : melodyForAlertTag(tag);
      void ring({
        tag,
        melody,
        title: data.title || (isRu ? "Будильник HiMeet" : "HiMeet alarm"),
        body: data.body || "",
      });
    };
    window.addEventListener("himeet-alarm-state", onState);
    navigator.serviceWorker?.addEventListener("message", onServiceWorkerMessage);

    // Если сервис-воркер открыл /diary/?alarm=1&tag=... после нажатия на уведомление
    const params = new URLSearchParams(window.location.search);
    if (params.get("alarm") === "1") {
      const tag = params.get("tag") || "diary-alert-" + Date.now();
      const melody = isMelodyId(params.get("melody")) ? params.get("melody") as MelodyId : melodyForAlertTag(tag);
      const info: AlarmInfo = {
        tag,
        melody,
        title: params.get("title") || (isRu ? "Будильник HiMeet" : "HiMeet alarm"),
        body: params.get("body") || "",
      };
      void ring(info);
      params.delete("alarm"); params.delete("tag"); params.delete("title"); params.delete("body"); params.delete("melody");
      const next = window.location.pathname + (params.toString() ? "?" + params.toString() : "") + window.location.hash;
      window.history.replaceState(null, "", next);
    }

    return () => {
      uninstall();
      window.removeEventListener("himeet-alarm-state", onState);
      navigator.serviceWorker?.removeEventListener("message", onServiceWorkerMessage);
    };
  }, [isRu, ring]);

  useEffect(() => {
    if (!ringing || typeof navigator === "undefined" || !("vibrate" in navigator)) return;
    const buzz = () => { try { navigator.vibrate([900, 400, 900]); } catch { /* vibration is device-dependent */ } };
    buzz();
    const id = window.setInterval(buzz, 2200);
    return () => {
      window.clearInterval(id);
      try { navigator.vibrate(0); } catch { /* nothing to stop */ }
    };
  }, [ringing]);

  if (!alarm) return null;
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={isRu ? "Звонок будильника" : "Alarm ringing"}
      style={{
        position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center",
        padding: 20, background: "rgba(4, 18, 44, 0.82)", backdropFilter: "blur(6px)",
      }}
    >
      <div style={{
        width: "100%", maxWidth: 420, borderRadius: 24, padding: 28, textAlign: "center",
        background: "#071A3A", color: "#FFFFFF", border: "2px solid #FFA05C",
        boxShadow: "0 24px 80px rgba(0,0,0,0.55)",
      }}>
        <div style={{ fontSize: 52, lineHeight: 1 }} aria-hidden="true">⏰</div>
        <h2 style={{ margin: "14px 0 6px", fontSize: 24, fontWeight: 800 }}>{alarm.title}</h2>
        {alarm.body && <p style={{ margin: "0 0 20px", fontSize: 17, opacity: 0.9 }}>{alarm.body}</p>}
        {ringing ? (
          <button
            type="button"
            onClick={() => { stopAlarmRing(); setAlarm(null); setRinging(false); }}
            style={{
              width: "100%", minHeight: 56, borderRadius: 16, border: 0, cursor: "pointer",
              background: "#FFA05C", color: "#071A3A", fontSize: 18, fontWeight: 800,
            }}
          >
            {isRu ? "Выключить звук" : "Stop sound"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void ring(alarm, true)}
            style={{
              width: "100%", minHeight: 56, borderRadius: 16, border: 0, cursor: "pointer",
              background: "#FFA05C", color: "#071A3A", fontSize: 18, fontWeight: 800,
            }}
          >
            {isRu ? "Включить громкий звук" : "Play loud sound"}
          </button>
        )}
        <button
          type="button"
          onClick={() => { stopAlarmRing(); setAlarm(null); setRinging(false); }}
          style={{
            width: "100%", minHeight: 44, marginTop: 10, borderRadius: 14, cursor: "pointer",
            background: "transparent", color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.35)", fontSize: 15,
          }}
        >
          {isRu ? "Закрыть" : "Close"}
        </button>
      </div>
    </div>
  );
}
