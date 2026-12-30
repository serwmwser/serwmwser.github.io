"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useApp } from "@/lib/ctx";
import {
  hideLocalAlarmNotification, installAlarmAudioUnlock, isAlarmRinging, isMelodyId, melodyForAlertTag,
  showLocalAlarmNotification, startAlarmRing, stopAlarmRing, unlockAlarmAudio, type MelodyId,
} from "@/lib/alarmSound";
import {
  getNativeDiaryAlarmRing, getNativeDiaryAlarmStatus, isNativeDiaryApp, stopNativeDiaryAlarmRing,
} from "@/lib/diaryNativeAlarms";

type AlarmInfo = { tag: string; title: string; body: string; note: string; melody: MelodyId };
type NativeAlarmInfo = { id: string; label: string };

const overlayStyle: CSSProperties = {
  position: "fixed", inset: 0, zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center",
  padding: 20, background: "rgba(4, 18, 44, 0.82)", backdropFilter: "blur(6px)",
};
const cardStyle: CSSProperties = {
  width: "100%", maxWidth: 420, borderRadius: 24, padding: 28, textAlign: "center",
  background: "#071A3A", color: "#FFFFFF", border: "2px solid #FFA05C",
  boxShadow: "0 24px 80px rgba(0,0,0,0.55)",
};
const primaryButtonStyle: CSSProperties = {
  width: "100%", minHeight: 56, borderRadius: 16, border: 0, cursor: "pointer",
  background: "#FFA05C", color: "#071A3A", fontSize: 18, fontWeight: 800,
};
const secondaryButtonStyle: CSSProperties = {
  width: "100%", minHeight: 44, marginTop: 10, borderRadius: 14, cursor: "pointer",
  background: "transparent", color: "#FFFFFF", border: "1px solid rgba(255,255,255,0.35)", fontSize: 15,
};

/** Глобальный слой будильника: звучит на любом разделе HiMeet, пока вкладка открыта, и показывает кнопку «Отключить звук». */
export default function DiaryAlarmRuntime() {
  const { lang } = useApp();
  const isRu = lang === "ru";
  const [alarm, setAlarm] = useState<AlarmInfo | null>(null);
  const [ringing, setRinging] = useState(false);
  const [nativeAlarm, setNativeAlarm] = useState<NativeAlarmInfo | null>(null);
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
    const defaultTitle = isRu ? "Будильник HiMeet" : "HiMeet alarm";
    const onState = (event: Event) => {
      const detail = (event as CustomEvent<{ ringing?: boolean; tag?: string; title?: string; body?: string; note?: string; melody?: string }>).detail;
      setRinging(Boolean(detail?.ringing));
      if (!detail?.ringing) {
        alarmRef.current = null;
        setAlarm(null);
        return;
      }
      // Звук мог запустить сам ежедневник (таймер/будильник на его странице) — показываем общий оверлей.
      const tag = detail.tag || alarmRef.current?.tag || "diary-alert-" + Date.now();
      const info: AlarmInfo = {
        tag,
        title: detail.title || defaultTitle,
        body: detail.body || "",
        note: detail.note || detail.body || "",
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
        title: data.title || defaultTitle,
        body: data.body || "",
        note: data.body || "",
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
        title: params.get("title") || defaultTitle,
        body: params.get("body") || "",
        note: params.get("body") || "",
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

  // Свёрнутая вкладка продолжает звенеть: показываем системное уведомление будильника с кнопкой «Отключить звук».
  useEffect(() => {
    if (!ringing || !alarm || isNativeDiaryApp()) return;
    const { tag, title } = alarm;
    const body = alarm.note || alarm.body;
    const showWhenHidden = () => {
      if (document.visibilityState !== "visible") void showLocalAlarmNotification(tag, title, body);
    };
    showWhenHidden();
    const onVisibility = () => {
      if (document.visibilityState === "visible") hideLocalAlarmNotification(tag);
      else showWhenHidden();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      hideLocalAlarmNotification(tag);
    };
  }, [alarm, ringing]);

  const stopNativeAlarm = useCallback(async () => {
    await stopNativeDiaryAlarmRing();
    setNativeAlarm(null);
  }, []);

  // Нативный будильник (Android) звенит и вне приложения. Пока приложение открыто, оно показывает свою кнопку
  // «Отключить звук» — она останавливает звонок так же, как кнопка на экране будильника или в уведомлении.
  useEffect(() => {
    if (!isNativeDiaryApp()) return;
    let cancelled = false;
    let timer = 0;
    const refresh = async () => {
      const info = await getNativeDiaryAlarmRing();
      if (cancelled) return;
      setNativeAlarm(current => {
        const next = info ? { id: info.id, label: info.label } : null;
        if (!current && !next) return current;
        if (current && next && current.id === next.id && current.label === next.label) return current;
        return next;
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void getNativeDiaryAlarmStatus().then(status => {
      if (cancelled || !status?.stopRingingSupported) return;
      void refresh();
      timer = window.setInterval(() => void refresh(), 1200);
      document.addEventListener("visibilitychange", onVisible);
      window.addEventListener("focus", onVisible);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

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

  if (nativeAlarm) {
    return (
      <div role="alertdialog" aria-modal="true" aria-label={isRu ? "Звонок будильника" : "Alarm ringing"} style={overlayStyle}>
        <div style={cardStyle}>
          <div style={{ fontSize: 52, lineHeight: 1 }} aria-hidden="true">⏰</div>
          <h2 style={{ margin: "14px 0 6px", fontSize: 24, fontWeight: 800 }}>{nativeAlarm.label || (isRu ? "Будильник HiMeet" : "HiMeet alarm")}</h2>
          <p style={{ margin: "0 0 20px", fontSize: 17, opacity: 0.9 }}>
            {isRu ? "Будильник звенит. Нажмите, чтобы отключить звук." : "The alarm is ringing. Tap to mute the sound."}
          </p>
          <button type="button" onClick={() => void stopNativeAlarm()} style={primaryButtonStyle}>
            {isRu ? "Отключить звук" : "Mute sound"}
          </button>
        </div>
      </div>
    );
  }

  if (!alarm) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-label={isRu ? "Звонок будильника" : "Alarm ringing"} style={overlayStyle}>
      <div style={cardStyle}>
        <div style={{ fontSize: 52, lineHeight: 1 }} aria-hidden="true">⏰</div>
        <h2 style={{ margin: "14px 0 6px", fontSize: 24, fontWeight: 800 }}>{alarm.title}</h2>
        {alarm.body && <p style={{ margin: "0 0 20px", fontSize: 17, opacity: 0.9 }}>{alarm.body}</p>}
        {ringing ? (
          <button
            type="button"
            onClick={() => { stopAlarmRing(); setAlarm(null); setRinging(false); }}
            style={primaryButtonStyle}
          >
            {isRu ? "Отключить звук" : "Mute sound"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void ring(alarm, true)}
            style={primaryButtonStyle}
          >
            {isRu ? "Включить громкий звук" : "Play loud sound"}
          </button>
        )}
        <button
          type="button"
          onClick={() => { stopAlarmRing(); setAlarm(null); setRinging(false); }}
          style={secondaryButtonStyle}
        >
          {isRu ? "Закрыть" : "Close"}
        </button>
      </div>
    </div>
  );
}
