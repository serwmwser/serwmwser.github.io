"use client";
// Превью ролика: холст ровно с тем же кадром, что уйдёт в экспорт, плюс проигрывание обрезанного клипа с озвучкой.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { aspectSize, drawTimeline, loadBitmaps, type BitmapOverlay } from "./render";
import { clipLength, type VideoProject } from "./types";
import { fmtTime } from "./meta";

export type PreviewHandle = {
  /** Кадр превью в текущей позиции как JPEG (для обложки) */
  capture: () => Promise<Blob | null>;
  /** Перейти к секунде t обрезанного клипа (только на паузе) */
  seek: (t: number) => void;
};

export default function Preview({ project, ru, handleRef }: {
  project: VideoProject; ru: boolean; handleRef?: MutableRefObject<PreviewHandle | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const voiceRef = useRef<HTMLAudioElement>(null);
  const rafRef = useRef(0);
  const tRef = useRef(0);
  const projRef = useRef(project);
  projRef.current = project;
  const bitmapsRef = useRef<BitmapOverlay[]>([]);
  const playingRef = useRef(false);
  const readyRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const total = clipLength(project);
  const { W, H } = aspectSize(project);

  const srcUrl = useMemo(() => (project.source ? URL.createObjectURL(project.source.blob) : ""), [project.source]);
  const voiceUrl = useMemo(() => (project.voice ? URL.createObjectURL(project.voice.blob) : ""), [project.voice]);
  useEffect(() => () => { if (srcUrl) URL.revokeObjectURL(srcUrl); }, [srcUrl]);
  useEffect(() => () => { if (voiceUrl) URL.revokeObjectURL(voiceUrl); }, [voiceUrl]);

  const draw = useCallback((tt: number) => {
    const c = canvasRef.current, v = videoRef.current, p = projRef.current;
    if (!c || !v) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const size = aspectSize(p);
    if (c.width !== size.W) c.width = size.W;
    if (c.height !== size.H) c.height = size.H;
    drawTimeline(ctx, size.W, size.H, v, p, tt, bitmapsRef.current);
  }, []);

  /** Показать кадр на секунде tt (на паузе): переводит исходник в нужное место и перерисовывает по событию seeked */
  const drawAt = useCallback((tt: number) => {
    const p = projRef.current, v = videoRef.current;
    const clamped = Math.max(0, Math.min(clipLength(p), tt));
    tRef.current = clamped;
    setT(clamped);
    draw(clamped);
    if (v && v.readyState >= 1) {
      const target = p.trimStart + clamped;
      if (Math.abs(v.currentTime - target) > 0.02) { try { v.currentTime = target; } catch { /* */ } }
    }
  }, [draw]);

  const stop = useCallback(() => {
    playingRef.current = false;
    cancelAnimationFrame(rafRef.current);
    setPlaying(false);
    videoRef.current?.pause();
    voiceRef.current?.pause();
  }, []);

  const play = useCallback(() => {
    const p = projRef.current, v = videoRef.current;
    if (!v || playingRef.current || !p.source) return;
    const tot = clipLength(p);
    if (tot < 0.2) return;
    let start = tRef.current;
    if (start >= tot - 0.05) { start = 0; tRef.current = 0; }
    const a0 = voiceRef.current;
    if (a0) a0.pause();
    try { v.currentTime = p.trimStart + start; } catch { /* */ }
    v.muted = p.videoVolume <= 0.001;
    v.volume = Math.max(0, Math.min(1, p.videoVolume));
    void v.play().catch(() => undefined);
    const wall0 = performance.now();
    playingRef.current = true;
    setPlaying(true);
    const loop = () => {
      if (!playingRef.current) return;
      const pr = projRef.current;
      const dur = clipLength(pr);
      let tt = start + (performance.now() - wall0) / 1000;
      if (tt >= dur) {
        tRef.current = dur;
        setT(dur);
        draw(dur);
        stop();
        return;
      }
      // исходник держим рядом с часами; если отстал (буферизация) — перескакиваем
      const want = pr.trimStart + tt;
      if (Math.abs(v.currentTime - want) > 0.3) { try { v.currentTime = want; } catch { /* */ } }
      v.volume = Math.max(0, Math.min(1, pr.videoVolume));
      v.muted = pr.videoVolume <= 0.001;
      const a = voiceRef.current;
      if (a) {
        if (pr.voice) {
          const vt = tt - pr.voice.start;
          a.volume = Math.max(0, Math.min(1, pr.voice.volume));
          if (vt >= 0 && vt < pr.voice.duration) {
            if (a.paused) { try { a.currentTime = vt; } catch { /* */ } void a.play().catch(() => undefined); }
            else if (Math.abs(a.currentTime - vt) > 0.3) { try { a.currentTime = vt; } catch { /* */ } }
          } else if (!a.paused) a.pause();
        } else if (!a.paused) a.pause();
      }
      tRef.current = tt;
      setT(tt);
      draw(tt);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, [draw, stop]);

  // новый исходник — в начало
  useEffect(() => {
    const v = videoRef.current;
    playingRef.current = false;
    cancelAnimationFrame(rafRef.current);
    setPlaying(false);
    readyRef.current = false;
    setReady(false);
    setErr("");
    tRef.current = 0;
    setT(0);
    if (!v || !srcUrl) return;
    const onData = () => {
      readyRef.current = true;
      setReady(true);
      try { v.currentTime = projRef.current.trimStart; } catch { /* */ }
      draw(tRef.current);
    };
    const onErr = () => setErr(ru ? "Браузер не может прочитать это видео. Загрузите MP4 или WebM." : "This browser cannot read this video. Upload an MP4 or WebM.");
    v.addEventListener("loadeddata", onData);
    v.addEventListener("error", onErr);
    return () => { v.removeEventListener("loadeddata", onData); v.removeEventListener("error", onErr); };
  }, [srcUrl, ru, draw]);

  // перемотка исходника (наша или браузера) на паузе — перерисовать кадр
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    let r = 0;
    const onSeeked = () => {
      if (playingRef.current) return;
      cancelAnimationFrame(r);
      r = requestAnimationFrame(() => draw(tRef.current));
    };
    v.addEventListener("seeked", onSeeked);
    return () => { cancelAnimationFrame(r); v.removeEventListener("seeked", onSeeked); };
  }, [draw]);

  // наклейки-картинки: растровые копии для холста
  useEffect(() => {
    let dead = false;
    loadBitmaps(project.images).then((bs) => {
      if (dead) { bs.forEach((b) => b.bitmap.close()); return; }
      bitmapsRef.current.forEach((b) => b.bitmap.close());
      bitmapsRef.current = bs;
      if (!playingRef.current) draw(tRef.current);
    }).catch(() => undefined);
    return () => { dead = true; };
  }, [project.images, draw]);

  // правки (обрезка, формат, титры, громкость) на паузе — сразу в превью
  useEffect(() => {
    if (playingRef.current) return;
    drawAt(Math.min(tRef.current, clipLength(project)));
  }, [project.trimStart, project.trimEnd, project.aspect, project.fit, project.texts, project.images, project.videoVolume, drawAt]);

  useEffect(() => () => {
    playingRef.current = false;
    cancelAnimationFrame(rafRef.current);
    bitmapsRef.current.forEach((b) => b.bitmap.close());
    bitmapsRef.current = [];
  }, []);

  useEffect(() => {
    if (!handleRef) return;
    handleRef.current = {
      capture: () => new Promise<Blob | null>((resolve) => {
        const c = canvasRef.current;
        if (!c || !readyRef.current) { resolve(null); return; }
        try { c.toBlob((b) => resolve(b), "image/jpeg", 0.9); } catch { resolve(null); }
      }),
      seek: (tt: number) => { if (!playingRef.current) drawAt(tt); },
    };
    return () => { handleRef.current = null; };
  }, [handleRef, drawAt]);

  return (
    <div className="space-y-3">
      {!project.source ? (
        <div className="grid min-h-[160px] place-items-center rounded-2xl border border-dashed p-6 text-center text-sm opacity-70">
          {ru ? "Запишите или загрузите видео — здесь появится превью." : "Record or upload a video — the preview will appear here."}
        </div>
      ) : (
        <div className="relative mx-auto w-fit max-w-full overflow-hidden rounded-2xl bg-black">
          <canvas ref={canvasRef} width={W} height={H} aria-label={ru ? "Превью ролика" : "Video preview"} className="block h-auto max-h-[58vh] w-auto max-w-full rounded-2xl" />
          {!ready && !err && (
            <div className="absolute inset-0 grid place-items-center p-4 text-center text-sm text-white/80">{ru ? "Загружаем видео…" : "Loading video…"}</div>
          )}
          {err && <div className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-red-300">{err}</div>}
        </div>
      )}
      <video ref={videoRef} src={srcUrl || undefined} playsInline preload="auto" className="hidden" />
      <audio ref={voiceRef} src={voiceUrl || undefined} preload="auto" className="hidden" />

      <div className="flex items-center gap-2">
        <button type="button" onClick={() => (playing ? stop() : play())} disabled={!ready} className="btn btn-primary shrink-0 px-4">
          {playing ? (ru ? "⏸ Пауза" : "⏸ Pause") : (ru ? "▶ Смотреть" : "▶ Play")}
        </button>
        <input
          type="range" min={0} max={Math.max(0.1, total)} step={0.01} value={Math.min(t, total)}
          onChange={(e) => { if (playingRef.current) stop(); tRef.current = Math.min(Number(e.target.value), total); drawAt(Number(e.target.value)); }}
          className="h-8 w-full min-w-0 accent-emerald-500" aria-label={ru ? "Позиция в ролике" : "Playhead"}
        />
        <span className="w-[88px] shrink-0 text-right text-xs tabular-nums opacity-75">{fmtTime(t)} / {fmtTime(total)}</span>
      </div>
    </div>
  );
}
