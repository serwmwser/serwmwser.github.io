"use client";
// Превью ролика: холст ровно с тем же кадром, что уйдёт в экспорт, плюс проигрывание склейки отрезков с наложенным звуком.
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { aspectSize, drawTimeline, loadBitmaps, type BitmapOverlay } from "./render";
import { clipLength, locate, trackAt, type TimelineSeg, type VideoProject } from "./types";
import { fmtTime } from "./meta";

export type PreviewHandle = {
  /** Кадр превью в текущей позиции как JPEG (для обложки) */
  capture: () => Promise<Blob | null>;
  /** Перейти к секунде t готового ролика (только на паузе) */
  seek: (t: number) => void;
};

export default function Preview({ project, ru, handleRef }: {
  project: VideoProject; ru: boolean; handleRef?: MutableRefObject<PreviewHandle | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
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
  const audioOnly = project.kind === "audio";
  const { W, H } = aspectSize(project);

  const srcUrl = useMemo(() => (project.source ? URL.createObjectURL(project.source.blob) : ""), [project.source]);
  useEffect(() => () => { if (srcUrl) URL.revokeObjectURL(srcUrl); }, [srcUrl]);

  const audios = project.audios;
  const audioList = useMemo(() => audios.map((a) => ({ id: a.id, url: URL.createObjectURL(a.blob) })), [audios]);
  useEffect(() => () => { for (const a of audioList) URL.revokeObjectURL(a.url); }, [audioList]);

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

  const pauseAll = useCallback(() => {
    videoRef.current?.pause();
    audioRefs.current.forEach((a) => a.pause());
  }, []);

  /** Показать кадр на секунде tt (на паузе): переводит исходник в нужное место отрезка и перерисовывает по событию seeked */
  const drawAt = useCallback((tt: number) => {
    const p = projRef.current, v = videoRef.current;
    const clamped = Math.max(0, Math.min(clipLength(p), tt));
    tRef.current = clamped;
    setT(clamped);
    draw(clamped);
    if (v && v.readyState >= 1) {
      const at = locate(p, clamped);
      if (at) {
        const target = at.src;
        if (Math.abs(v.currentTime - target) > 0.02) { try { v.currentTime = target; } catch { /* */ } }
      }
    }
  }, [draw]);

  const stop = useCallback(() => {
    playingRef.current = false;
    cancelAnimationFrame(rafRef.current);
    setPlaying(false);
    pauseAll();
  }, [pauseAll]);

  const play = useCallback(() => {
    const p = projRef.current, v = videoRef.current;
    if (!v || playingRef.current || (!p.source && p.kind !== "audio")) return;
    const tot = clipLength(p);
    if (tot < 0.2) return;
    let start = tRef.current;
    if (start >= tot - 0.05) { start = 0; tRef.current = 0; }
    audioRefs.current.forEach((a) => a.pause());
    let curSeg: TimelineSeg | null = locate(p, start)?.seg ?? null;
    const at0 = locate(p, start);
    try { v.currentTime = at0 ? at0.src : 0; } catch { /* */ }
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
      const at = locate(pr, tt);
      if (at) {
        if (at.seg !== curSeg) {
          // склейка: переходим к следующему отрезку исходника
          curSeg = at.seg;
          try { v.currentTime = at.src; } catch { /* */ }
        } else if (Math.abs(v.currentTime - at.src) > 0.3) {
          // исходник отстал (буферизация) — догоняем, но остаёмся внутри текущего отрезка
          try { v.currentTime = Math.min(at.src, at.seg.clip.end - 0.02); } catch { /* */ }
        }
      }
      v.volume = Math.max(0, Math.min(1, pr.videoVolume));
      v.muted = pr.videoVolume <= 0.001;
      audioRefs.current.forEach((a, id) => {
        const tr = pr.audios.find((x) => x.id === id);
        if (!tr) { if (!a.paused) a.pause(); return; }
        const w = trackAt(tr, tt);
        a.volume = Math.max(0, Math.min(1, tr.volume));
        if (w.active) {
          if (a.paused) { try { a.currentTime = w.at; } catch { /* */ } void a.play().catch(() => undefined); }
          else if (Math.abs(a.currentTime - w.at) > 0.3) { try { a.currentTime = w.at; } catch { /* */ } }
        } else if (!a.paused) a.pause();
      });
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
    pauseAll();
    readyRef.current = false;
    setReady(false);
    setErr("");
    tRef.current = 0;
    setT(0);
    if (audioOnly) { readyRef.current = true; setReady(true); return; }
    if (!v || !srcUrl) return;
    const onData = () => {
      readyRef.current = true;
      setReady(true);
      const at = locate(projRef.current, 0);
      try { v.currentTime = at ? at.src : 0; } catch { /* */ }
      draw(tRef.current);
    };
    const onErr = () => setErr(ru ? "Браузер не может прочитать это видео. Загрузите MP4 или WebM." : "This browser cannot read this video. Upload an MP4 or WebM.");
    v.addEventListener("loadeddata", onData);
    v.addEventListener("error", onErr);
    return () => { v.removeEventListener("loadeddata", onData); v.removeEventListener("error", onErr); };
  }, [srcUrl, ru, draw, pauseAll, audioOnly]);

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

  // правки (отрезки, формат, титры, ссылки, наклейки, громкость) на паузе — сразу в превью
  useEffect(() => {
    if (playingRef.current) return;
    drawAt(Math.min(tRef.current, clipLength(project)));
  }, [project.clips, project.audios, project.aspect, project.fit, project.texts, project.images, project.links, project.videoVolume, drawAt]);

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
      {audioOnly && project.audios.length > 0 ? (
        <div className="grid min-h-[160px] place-items-center rounded-2xl border bg-black/5 p-6 text-center dark:bg-white/5">
          <div>
            <div aria-hidden="true" className="text-4xl">🎵</div>
            <p className="mt-2 text-sm font-semibold">{ru ? "Аудио-проект" : "Audio project"}</p>
            <p className="mt-1 text-xs opacity-70">
              {ru ? `${project.audios.length} дорожк. · ${fmtTime(total)} · соберётся в один файл при экспорте` : `${project.audios.length} track(s) · ${fmtTime(total)} · rendered into one file on export`}
            </p>
          </div>
        </div>
      ) : !project.source ? (
        <div className="grid min-h-[160px] place-items-center rounded-2xl border border-dashed p-6 text-center text-sm opacity-70">
          {audioOnly
            ? (ru ? "Запишите или загрузите звук во вкладке «Звук» — тогда проект можно будет проиграть и экспортировать." : "Record or upload audio in the Audio tab — then the project can be played and exported.")
            : (ru ? "Запишите или загрузите видео — здесь появится превью." : "Record or upload a video — the preview will appear here.")}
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
      {audioList.map((a) => (
        <audio
          key={a.id} src={a.url} preload="auto" className="hidden"
          ref={(el) => { if (el) audioRefs.current.set(a.id, el); else audioRefs.current.delete(a.id); }}
        />
      ))}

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
