"use client";
// Запись ролика с камеры (и микрофона) прямо в браузере. Возвращает готовый Blob (MP4 или WebM), не дольше max секунд.
import { useEffect, useRef, useState } from "react";
import { cameraError, fmtTime, recorderFormat } from "./meta";

export default function Recorder({ ru, max, onDone, onCancel }: {
  ru: boolean; max: number;
  onDone: (blob: Blob, meta: { duration: number; width: number; height: number }) => void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const t0Ref = useRef(0);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [camKey, setCamKey] = useState(0);
  const [ready, setReady] = useState(false);
  const [rec, setRec] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [err, setErr] = useState("");

  // камера: открываем при входе и при смене front/back; при уходе — выключаем
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    setReady(false);
    setErr("");
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setErr(ru ? "Браузер не даёт доступ к камере на этой странице." : "This browser does not allow camera access on this page.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: true,
        });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch (e) {
        if (!cancelled) setErr(cameraError(e, ru));
      }
    })();
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing, camKey, ru]);

  // секундомер во время записи + автостоп на max секундах
  useEffect(() => {
    if (!rec) return;
    const id = window.setInterval(() => {
      const s = (performance.now() - t0Ref.current) / 1000;
      setElapsed(Math.min(max, s));
      if (s >= max) recRef.current?.stop();
    }, 200);
    return () => window.clearInterval(id);
  }, [rec, max]);

  const start = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const fmt = recorderFormat();
    if (!fmt) { setErr(ru ? "Браузер не умеет записывать видео." : "This browser cannot record video."); return; }
    let r: MediaRecorder;
    try { r = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 128_000 }); }
    catch { try { r = new MediaRecorder(stream, { mimeType: fmt.mime }); } catch { setErr(ru ? "Браузер не умеет записывать видео." : "This browser cannot record video."); return; } }
    chunksRef.current = [];
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
    r.onerror = () => { setRec(false); setErr(ru ? "Запись прервалась. Попробуйте ещё раз." : "Recording failed. Try again."); };
    r.onstop = () => {
      const duration = Math.min(max, (performance.now() - t0Ref.current) / 1000);
      const type = r.mimeType || fmt.mime;
      const blob = new Blob(chunksRef.current, { type });
      chunksRef.current = [];
      setRec(false);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (!blob.size || duration < 0.3) {
        setErr(ru ? "Запись получилась слишком короткой. Нажмите «Записать» и подождите пару секунд." : "The recording is too short. Press Record and wait a couple of seconds.");
        setCamKey((k) => k + 1); // камеру закрыли — открываем заново
        return;
      }
      const track = stream.getVideoTracks()[0];
      const st = track?.getSettings?.() || {};
      onDone(blob, { duration, width: Number(st.width) || 1280, height: Number(st.height) || 720 });
    };
    recRef.current = r;
    t0Ref.current = performance.now();
    setElapsed(0);
    setErr("");
    r.start(1000);
    setRec(true);
  };

  const stop = () => { try { recRef.current?.stop(); } catch { /* уже остановлен */ } };

  const close = () => {
    try { if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop(); } catch { /* уже остановлен */ }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    onCancel();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={ru ? "Запись с камеры" : "Camera recording"} className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3" onClick={(e) => { if (e.target === e.currentTarget && !rec) close(); }}>
      <div className="w-full max-w-2xl rounded-3xl border bg-white p-4 shadow-xl dark:bg-slate-950 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold">{ru ? "Запись с камеры" : "Record from camera"}</h3>
          <button type="button" onClick={close} disabled={rec} className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Закрыть" : "Close"}</button>
        </div>

        <div className="relative mt-3 overflow-hidden rounded-2xl bg-black" style={{ aspectRatio: "16 / 9" }}>
          {/* превью камеры: при записи с фронтальной камеры зеркалим, как в зеркале */}
          <video ref={videoRef} muted playsInline className={"absolute inset-0 h-full w-full object-cover " + (facing === "user" ? "-scale-x-100" : "")} />
          {!ready && !err && <p className="absolute inset-0 flex items-center justify-center text-sm text-white/80">{ru ? "Включаем камеру…" : "Starting camera…"}</p>}
          {rec && (
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white tabular-nums">
              <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              {fmtTime(elapsed)} / {fmtTime(max)}
            </div>
          )}
        </div>

        {/* прогресс до автостопа */}
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10" aria-hidden="true">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[#2fce8c] transition-[width] duration-200" style={{ width: `${Math.min(100, (elapsed / max) * 100)}%` }} />
        </div>

        {err && <p role="alert" className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))} disabled={rec || !ready} className="btn btn-ghost px-3 py-2 text-xs" title={ru ? "Сменить камеру (фронтальная / основная)" : "Switch camera (front / back)"}>
              {ru ? "Сменить камеру" : "Switch camera"}
            </button>
            <span className="text-xs opacity-65">{ru ? `До ${fmtTime(max)}, камера и микрофон` : `Up to ${fmtTime(max)}, camera and microphone`}</span>
          </div>
          <div className="flex items-center gap-2">
            {!rec
              ? <button type="button" onClick={start} disabled={!ready} className="btn btn-primary">{ru ? "● Записать" : "● Record"}</button>
              : <button type="button" onClick={stop} className="btn btn-danger">{ru ? "■ Остановить" : "■ Stop"}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
