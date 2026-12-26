"use client";
// Панели монтажа «Блогер-студии»: исходник, отрезки и склейка, кадр, титры, картинки, звуковые дорожки, ссылки, обложка, описание.
// Каждая панель меняет только свой кусок проекта через onPatch.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ASPECTS, MAX_IMAGES, MAX_LINKS, MAX_TEXTS, MIN_PART, clipEnd, clipFrom, clipLength, clipStart, clipsSpan, limitOf, windowEnd, windowStart, maxAudiosOf, maxClipsOf, overlayId, timelineOf, type AudioTrack, type Clip, type ImageOverlay, type LinkOverlay, type TextOverlay, type VideoProject } from "./types";
import { audioDuration, audioRecorderFormat, cameraError, fmtSize, fmtTime, isAudioFile } from "./meta";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { contextOf, generateAi, viaLabel, type AiKind } from "./ai";

type Patch = (p: Partial<VideoProject>) => void;

const INPUT = "w-full rounded-xl border bg-transparent px-3 py-2 text-sm";
const BTN_ON = "rounded-xl border border-emerald-400 bg-emerald-500/15 px-3 py-2 text-xs font-semibold";
const BTN_OFF = "rounded-xl border px-3 py-2 text-xs font-semibold opacity-75 hover:opacity-100";

function RangeField({ label, value, min, max, step, onChange, text }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; text?: string;
}) {
  const hi = Math.max(min, max);
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2 text-xs font-semibold opacity-70">
        <span>{label}</span>{text && <span className="font-normal tabular-nums">{text}</span>}
      </span>
      <input type="range" min={min} max={hi} step={step} value={Math.min(hi, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-8 w-full accent-emerald-500" />
    </label>
  );
}

/** Скрытый input[type=file] под видом кнопки */
function FilePick({ accept, onPick, disabled, children }: { accept: string; onPick: (f: File) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <label className={`btn btn-ghost ${disabled ? "pointer-events-none opacity-40" : "cursor-pointer"}`}>
      {children}
      <input type="file" accept={accept} className="hidden" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
    </label>
  );
}

function BlobImg({ blob, alt, className = "h-12 w-12" }: { blob: Blob; alt: string; className?: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return url ? <img src={url} alt={alt} className={`${className} shrink-0 rounded-lg object-cover`} /> : <span className={`${className} shrink-0 rounded-lg border border-dashed`} />;
}

// ─── Исходник ────────────────────────────────────────────────────────────────

export function SourcePanel({ project, ru, loading, onRecord, onFile }: {
  project: VideoProject; ru: boolean; loading: boolean; onRecord: () => void; onFile: (f: File) => void;
}) {
  const s = project.source;
  return (
    <div className="space-y-3">
      {!s && (
        <p className="text-sm opacity-70">
          {ru
            ? "Запишите короткое видео с камеры или загрузите готовый файл — MP4, WebM или MOV. Студия делает ролики до 1 минуты: из длинного видео нарежете нужные отрезки и склеите их."
            : "Record a short video with your camera or upload a file — MP4, WebM or MOV. The studio makes videos up to 1 minute: from a long video you pick the segment you need."}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onRecord} disabled={loading} className="btn btn-primary">
          🎥 {s ? (ru ? "Перезаписать с камеры" : "Record again") : (ru ? "Записать с камеры" : "Record with camera")}
        </button>
        <FilePick accept="video/*" onPick={onFile} disabled={loading}>
          📁 {s ? (ru ? "Заменить файлом" : "Replace with a file") : (ru ? "Загрузить видео" : "Upload video")}
        </FilePick>
      </div>
      {loading && <p className="text-sm opacity-70" role="status">{ru ? "Читаем видео…" : "Reading the video…"}</p>}
      {s && (
        <div className="rounded-xl bg-black/5 p-3 text-sm dark:bg-white/5">
          <p className="break-all font-semibold">{s.name}</p>
          <p className="mt-1 text-xs tabular-nums opacity-70">{fmtTime(s.duration)} · {s.width}×{s.height} · {fmtSize(s.blob.size, ru)}</p>
          <p className="mt-1 text-xs opacity-65">{ru ? "Новый исходник сбрасывает отрезки, титры, картинки, ссылки и звуковые дорожки." : "A new source resets the segments, text, stickers, links and audio tracks."}</p>
        </div>
      )}
    </div>
  );
}

// ─── Отрезки и склейка ─────────────────────────────────────────────────────

/** Полоса-обзор исходника: где на длинном видео лежат отрезки. Только показывает раскладку, двигают начало и конец ползунками ниже. */
function SourceMap({ dur, clips, activeId, ru }: { dur: number; clips: Clip[]; activeId: string; ru: boolean }) {
  return (
    <div>
      <div className="relative h-9 overflow-hidden rounded-lg border bg-black/5 dark:bg-white/5" role="img"
        aria-label={ru ? "Где отрезки лежат на исходном видео" : "Where the segments sit in the source video"}>
        {clips.map((c, i) => {
          const left = (Math.max(0, c.start) / dur) * 100;
          const width = (Math.max(0, Math.min(dur, c.end) - Math.max(0, c.start)) / dur) * 100;
          const on = c.id === activeId;
          return (
            <span key={c.id} title={`${ru ? "Отрезок" : "Segment"} ${i + 1}: ${fmtTime(c.start)}–${fmtTime(c.end)}`}
              className={`absolute inset-y-1 overflow-hidden rounded-md border text-[10px] font-bold leading-none ${on ? "z-10 border-emerald-600 bg-emerald-500/45" : "border-sky-500/70 bg-sky-500/25"}`}
              style={{ left: `${left}%`, width: `max(2px, ${width}%)` }}>
              <span className="block truncate px-1 py-1">{i + 1}</span>
            </span>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-[10px] tabular-nums opacity-60"><span>00:00</span><span>{fmtTime(dur)}</span></div>
    </div>
  );
}

export function ClipsPanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  const src = project.source;
  const dur = src?.duration ?? 0;
  const clips = project.clips;
  const segs = timelineOf(project);
  const total = clipLength(project);
  const span = clipsSpan(clips);
  const limit = limitOf(project);
  const maxClips = maxClipsOf(project);
  const [selId, setSelId] = useState("");
  const [pos, setPos] = useState(0);
  const vidRef = useRef<HTMLVideoElement>(null);
  const stopAtRef = useRef<number | null>(null);
  const srcUrl = useMemo(() => (src ? URL.createObjectURL(src.blob) : ""), [src]);
  useEffect(() => () => { if (srcUrl) URL.revokeObjectURL(srcUrl); }, [srcUrl]);

  const active = clips.find((c) => c.id === selId) ?? clips[0] ?? null;
  const activeId = active?.id ?? "";
  const activeStartRef = useRef(0);
  activeStartRef.current = active?.start ?? 0;

  // выбранный отрезок: исходник перематывается на его начало
  useEffect(() => {
    const v = vidRef.current;
    if (!v || !activeId || !srcUrl) return;
    stopAtRef.current = null;
    v.pause();
    const at = Math.max(0, Math.min(activeStartRef.current, Math.max(0, dur - 0.05)));
    const go = () => { try { v.currentTime = at; } catch { /* ещё не готов */ } setPos(at); };
    if (v.readyState >= 1) go(); else v.addEventListener("loadedmetadata", go, { once: true });
    return () => v.removeEventListener("loadedmetadata", go);
  }, [activeId, srcUrl, dur]);

  if (!src || !dur) return <p className="text-sm opacity-70">{ru ? "Сначала загрузите видео." : "Upload a video first."}</p>;

  const upd = (id: string, p: Partial<Clip>) => onPatch({ clips: clips.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= clips.length) return;
    const next = [...clips];
    [next[i], next[j]] = [next[j], next[i]];
    onPatch({ clips: next });
  };
  const remove = (id: string) => onPatch({ clips: clips.filter((c) => c.id !== id) });
  const addAt = (from?: number) => {
    if (clips.length >= maxClips) return;
    let range: { start: number; end: number };
    if (from !== undefined) range = clipFrom(dur, from);
    else {
      // новый отрезок по умолчанию — первый ещё не занятый кусок исходника (или начало, если исходник уже разобран)
      let s = 0;
      for (const c of [...clips].sort((a, b) => a.start - b.start)) { if (c.start - s >= 0.5) break; s = Math.max(s, c.end); }
      if (dur - s < MIN_PART) s = 0;
      range = { start: s, end: Math.min(dur, s + Math.min(5, dur - s)) };
    }
    const id = overlayId();
    onPatch({ clips: [...clips, { id, ...range }] });
    setSelId(id);
  };

  const round = (v: number) => Math.round(v * 100) / 100;
  const markStart = (v: number) => { if (active) upd(active.id, { start: clipStart(active, round(v), dur) }); };
  const markEnd = (v: number) => { if (active) upd(active.id, { end: clipEnd(active, round(v), dur) }); };
  const seekSource = (t: number) => {
    const v = vidRef.current;
    const at = Math.max(0, Math.min(t, dur));
    if (v) { try { v.currentTime = at; } catch { /* */ } }
    setPos(at);
  };
  const playSegment = () => {
    const v = vidRef.current;
    if (!v || !active) return;
    stopAtRef.current = active.end;
    try { v.currentTime = active.start; } catch { /* */ }
    void v.play().catch(() => undefined);
  };
  const markStartHere = () => {
    if (!active) return;
    const s = clipStart(active, round(pos), dur);
    upd(active.id, { start: s });
    stopAtRef.current = null;
    vidRef.current?.pause();
    seekSource(s);
  };
  const markEndHere = () => {
    if (!active) return;
    upd(active.id, { end: clipEnd(active, round(pos), dur) });
    stopAtRef.current = null;
    vidRef.current?.pause();
  };

  const activeTl = active ? segs.find((s) => s.clip.id === active.id) : undefined;
  const activeIndex = active ? clips.findIndex((c) => c.id === active.id) : -1;

  return (
    <div className="space-y-3">
      <p className="text-sm opacity-70">
        {ru
          ? "Один исходник режется на отрезки, а в готовый ролик они идут сверху вниз и вместе занимают не больше выбранной длительности проекта."
          : "One source is cut into segments; they go into the video top to bottom and together never exceed the project limit."}
      </p>
      <ol className="list-decimal space-y-1 rounded-xl bg-sky-500/10 p-3 pl-7 text-xs">
        <li>{ru ? "Перемотайте видео ниже на кадр, с которого начнётся отрезок, и нажмите «Начало здесь»." : "Scrub the video below to the frame where the segment starts and press “Start here”."}</li>
        <li>{ru ? "Перемотайте к кадру, где отрезок заканчивается, и нажмите «Конец здесь»." : "Scrub to the frame where it ends and press “End here”."}</li>
        <li>{ru ? "Нужен ещё кусок — нажмите «Отрезок с текущего кадра» и повторите. Порядок отрезков в ролике меняют стрелки ↑ ↓." : "Need another piece? Press “Segment from this frame” and repeat. Reorder segments in the video with ↑ ↓."}</li>
      </ol>
      {clips.length === 0 && (
        <p className="rounded-xl border border-dashed p-3 text-sm opacity-70">{ru ? "Отрезков нет — добавьте хотя бы один, иначе ролик не собрать." : "No segments — add at least one, or there is nothing to render."}</p>
      )}

      <SourceMap dur={dur} clips={clips} activeId={activeId} ru={ru} />

      {clips.length > 0 && (
        <ul className="space-y-2">
          {clips.map((c, i) => {
            const tl = segs.find((s) => s.clip.id === c.id);
            const on = c.id === activeId;
            const len = Math.max(0, c.end - c.start);
            return (
              <li key={c.id} className={`flex items-center gap-1 rounded-xl border p-1.5 ${on ? "border-emerald-500 bg-emerald-500/10" : ""}`}>
                <button type="button" onClick={() => setSelId(c.id)} aria-pressed={on} className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1 text-left">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${on ? "bg-emerald-500 text-white" : "bg-black/10 dark:bg-white/10"}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold tabular-nums">{fmtTime(c.start)}–{fmtTime(c.end)} <span className="text-xs font-normal opacity-60">· {ru ? "длина" : "length"} {fmtTime(len)}</span></span>
                    <span className={`block text-[11px] ${tl ? "opacity-65" : "text-amber-700 dark:text-amber-300"}`}>
                      {tl
                        ? (ru ? `В ролике: ${fmtTime(tl.tlStart)}–${fmtTime(tl.tlEnd)}` : `In the video: ${fmtTime(tl.tlStart)}–${fmtTime(tl.tlEnd)}`)
                        : (ru ? "Не попадёт в ролик: пустой отрезок или лимит уже набран" : "Left out: empty segment or the limit is reached")}
                    </span>
                  </span>
                </button>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={ru ? "Выше" : "Move up"} className="btn btn-ghost px-2 py-1 text-xs disabled:opacity-30">↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === clips.length - 1} aria-label={ru ? "Ниже" : "Move down"} className="btn btn-ghost px-2 py-1 text-xs disabled:opacity-30">↓</button>
                <button type="button" onClick={() => remove(c.id)} aria-label={ru ? "Удалить отрезок" : "Remove segment"} className="btn btn-ghost px-2 py-1 text-xs">✕</button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => addAt()} disabled={clips.length >= maxClips} className="btn btn-ghost px-3 py-2 text-xs">＋ {ru ? "Добавить отрезок" : "Add segment"}</button>
        <button type="button" onClick={() => addAt(pos)} disabled={clips.length >= maxClips} className="btn btn-primary px-3 py-2 text-xs">✂ {ru ? `Отрезок с текущего кадра (${fmtTime(pos)})` : `Segment from this frame (${fmtTime(pos)})`}</button>
        <span className="text-xs opacity-65 tabular-nums">{clips.length} / {maxClips}</span>
      </div>

      <p className="text-sm">
        <span className="opacity-70">{ru ? "Длительность ролика:" : "Video length:"}</span>{" "}
        <b className="tabular-nums">{fmtTime(total)}</b> <span className="opacity-60">/ {fmtTime(limit)}</span>
      </p>
      {span > limit + 0.05 && (
        <p role="alert" className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-xs">
          {ru
            ? `Отрезки длиннее лимита проекта на ${fmtTime(span - limit)}: всё, что не поместилось, не попадёт в ролик. Укоротите или удалите последние отрезки.`
            : `The segments are ${fmtTime(span - limit)} over the project limit: whatever does not fit will be left out. Shorten or remove the last segments.`}
        </p>
      )}

      {active && (
        <div className="space-y-3 rounded-xl border border-emerald-500/40 p-3">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h4 className="text-sm font-bold">{ru ? `Настройка отрезка ${activeIndex + 1}` : `Segment ${activeIndex + 1}`}</h4>
            <span className="text-xs tabular-nums opacity-65">{fmtTime(active.start)}–{fmtTime(active.end)} · {fmtTime(Math.max(0, active.end - active.start))}</span>
          </div>
          <video
            key={srcUrl} ref={vidRef} src={srcUrl} controls playsInline preload="metadata"
            className="mx-auto max-h-64 w-auto max-w-full rounded-xl bg-black"
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              setPos(v.currentTime);
              const stopAt = stopAtRef.current;
              if (stopAt !== null && v.currentTime >= stopAt) {
                stopAtRef.current = null;
                v.pause();
                try { v.currentTime = stopAt; } catch { /* */ }
              }
            }}
            onSeeked={(e) => setPos(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setPos(e.currentTarget.currentTime)}
          />
          <p className="text-center text-xs tabular-nums opacity-70">
            {ru ? "Кадр в исходнике:" : "Frame in the source:"} <b>{fmtTime(pos)}</b>
            {" · "}
            <button type="button" onClick={playSegment} className="underline decoration-dotted underline-offset-2">{ru ? "▶ посмотреть отрезок" : "▶ play segment"}</button>
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={markStartHere} className="btn btn-ghost px-3 py-2 text-xs">⏺ {ru ? "Начало здесь" : "Start here"}</button>
            <button type="button" onClick={markEndHere} className="btn btn-ghost px-3 py-2 text-xs">⏺ {ru ? "Конец здесь" : "End here"}</button>
          </div>
          <label className="block">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold opacity-70">
              <span>{ru ? "Начало отрезка" : "Segment start"}</span><span className="font-normal tabular-nums">{fmtTime(active.start)}</span>
            </span>
            <input type="range" min={0} max={dur} step={0.05} value={Math.max(0, Math.min(dur, active.start))} onChange={(e) => markStart(Number(e.target.value))} className="mt-1 h-8 w-full accent-emerald-500" aria-label={ru ? "Начало отрезка в исходнике" : "Segment start in the source"} />
          </label>
          <label className="block">
            <span className="flex items-baseline justify-between gap-2 text-xs font-semibold opacity-70">
              <span>{ru ? "Конец отрезка" : "Segment end"}</span><span className="font-normal tabular-nums">{fmtTime(active.end)}</span>
            </span>
            <input type="range" min={0} max={dur} step={0.05} value={Math.max(0, Math.min(dur, active.end))} onChange={(e) => markEnd(Number(e.target.value))} className="mt-1 h-8 w-full accent-emerald-500" aria-label={ru ? "Конец отрезка в исходнике" : "Segment end in the source"} />
          </label>
          <p className="text-[11px] opacity-60">
            {activeTl
              ? (ru ? `В готовом ролике: ${fmtTime(activeTl.tlStart)}–${fmtTime(activeTl.tlEnd)}.` : `In the video: ${fmtTime(activeTl.tlStart)}–${fmtTime(activeTl.tlEnd)}.`)
              : (ru ? "Не попадёт в ролик: отрезок пустой или лимит длительности уже набран." : "Will not make it into the video: the segment is empty or the duration limit is already reached.")}
            {" "}{ru ? "Ползунки «Начало» и «Конец» двигаются независимо: один не сдвигает второй." : "The Start and End sliders move independently: one never shifts the other."}
          </p>
        </div>
      )}

      <p className="text-xs opacity-65">
        {ru ? "Титры, картинки, ссылки и звук отсчитываются от начала готового ролика — после перестановки отрезков проверьте их в превью." : "Text, stickers, links and audio are timed from the start of the finished video — check them in the preview after reordering segments."}
      </p>
    </div>
  );
}

// ─── Кадр ───────────────────────────────────────────────────────────────────

export function FramePanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold opacity-70">{ru ? "Формат кадра" : "Frame format"}</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {ASPECTS.map((a) => (
            <button key={a.id} type="button" onClick={() => onPatch({ aspect: a.id })} aria-pressed={project.aspect === a.id} className={project.aspect === a.id ? BTN_ON : BTN_OFF}>
              {ru ? a.ru : a.en}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold opacity-70">{ru ? "Как вписать видео в кадр" : "How to fit the video"}</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <button type="button" onClick={() => onPatch({ fit: "cover" })} aria-pressed={project.fit === "cover"} className={project.fit === "cover" ? BTN_ON : BTN_OFF}>
            {ru ? "Заполнить (края обрежутся)" : "Fill (crop edges)"}
          </button>
          <button type="button" onClick={() => onPatch({ fit: "contain" })} aria-pressed={project.fit === "contain"} className={project.fit === "contain" ? BTN_ON : BTN_OFF}>
            {ru ? "Вписать целиком (поля)" : "Fit whole (letterbox)"}
          </button>
        </div>
      </div>
      <RangeField label={ru ? "Громкость исходного видео" : "Source video volume"} min={0} max={1} step={0.05} value={project.videoVolume} text={`${Math.round(project.videoVolume * 100)}%`} onChange={(v) => onPatch({ videoVolume: v })} />
    </div>
  );
}

// ─── Титры ──────────────────────────────────────────────────────────────────

const Y_PRESETS: [string, string, number][] = [["top", "верх", 0.16], ["mid", "центр", 0.5], ["bot", "низ", 0.82]];
const TEXT_COLORS: [string, string][] = [["#ffffff", "белый"], ["#111111", "чёрный"], ["#ff7a1a", "оранжевый"], ["#3d8bff", "синий"], ["#ff4d4d", "красный"]];

export function TextsPanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  const total = Math.max(0.5, clipLength(project));
  const upd = (id: string, p: Partial<TextOverlay>) => onPatch({ texts: project.texts.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const add = () => onPatch({ texts: [...project.texts, { id: overlayId(), text: "", start: 0, end: Math.min(total, 3), x: 0.5, y: 0.82, size: 0.07, color: "#ffffff", bg: "#000000" }] });
  return (
    <div className="space-y-3">
      {project.texts.length === 0 && (
        <p className="text-sm opacity-70">{ru ? "Титры ложатся поверх видео на выбранные секунды: крючок в первые 3 секунды, подпись в конце, призыв подписаться." : "Text sits over the video for the chosen seconds: a hook in the first 3 seconds, a caption at the end, a call to follow."}</p>
      )}
      {project.texts.map((o, i) => {
        const yId = Y_PRESETS.reduce((best, cur) => (Math.abs(cur[2] - o.y) < Math.abs(best[2] - o.y) ? cur : best), Y_PRESETS[0])[0];
        return (
          <div key={o.id} className="space-y-3 rounded-xl border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold opacity-70">{ru ? `Титр ${i + 1}` : `Text ${i + 1}`}</span>
              <button type="button" onClick={() => onPatch({ texts: project.texts.filter((x) => x.id !== o.id) })} className="btn btn-ghost px-2 py-1 text-xs">✕ {ru ? "Удалить" : "Remove"}</button>
            </div>
            <textarea value={o.text} rows={2} maxLength={140} onChange={(e) => upd(o.id, { text: e.target.value })} placeholder={ru ? "Текст титра (до 140 знаков)" : "Text (up to 140 characters)"} className={`${INPUT} resize-y`} />
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold opacity-70">
                {ru ? "Где" : "Where"}
                <select value={yId} onChange={(e) => upd(o.id, { x: 0.5, y: Y_PRESETS.find((p) => p[0] === e.target.value)?.[2] ?? 0.82 })} className={`${INPUT} mt-1 font-normal`}>
                  {Y_PRESETS.map(([id, r, en]) => <option key={id} value={id}>{ru ? r : en}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold opacity-70">
                {ru ? "Цвет" : "Color"}
                <select value={TEXT_COLORS.some(([c]) => c === o.color) ? o.color : "#ffffff"} onChange={(e) => upd(o.id, { color: e.target.value })} className={`${INPUT} mt-1 font-normal`}>
                  {TEXT_COLORS.map(([c, r]) => <option key={c} value={c}>{ru ? r : ({ белый: "white", чёрный: "black", оранжевый: "orange", синий: "blue", красный: "red" } as Record<string, string>)[r]}</option>)}
                </select>
              </label>
            </div>
            <RangeField label={ru ? "Начало, сек" : "Start, s"} min={0} max={total} step={0.1} value={o.start} text={fmtTime(o.start)} onChange={(v) => upd(o.id, { start: windowStart(o.end, v, total) })} />
            <RangeField label={ru ? "Конец, сек" : "End, s"} min={0} max={total} step={0.1} value={o.end} text={fmtTime(o.end)} onChange={(v) => upd(o.id, { end: windowEnd(o.start, v, total) })} />
            <RangeField label={ru ? "Размер шрифта" : "Font size"} min={0.035} max={0.14} step={0.005} value={o.size} text={`${Math.round((o.size / 0.14) * 100)}%`} onChange={(v) => upd(o.id, { size: v })} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={o.bg !== "none"} onChange={(e) => upd(o.id, { bg: e.target.checked ? "#000000" : "none" })} className="h-4 w-4 accent-emerald-500" />
              {ru ? "Тёмная подложка (читается на любом фоне)" : "Dark backing (readable on any background)"}
            </label>
          </div>
        );
      })}
      <button type="button" onClick={add} disabled={project.texts.length >= MAX_TEXTS} className="btn btn-ghost">＋ {ru ? "Добавить титр" : "Add text"}</button>
    </div>
  );
}

// ─── Картинки-наклейки ──────────────────────────────────────────────────────

const POS_PRESETS: [string, string, string, number, number][] = [
  ["tl", "сверху слева", "top left", 0.2, 0.2], ["tr", "сверху справа", "top right", 0.8, 0.2],
  ["c", "по центру", "center", 0.5, 0.5], ["bl", "снизу слева", "bottom left", 0.2, 0.8], ["br", "снизу справа", "bottom right", 0.8, 0.8],
];

export function ImagesPanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  const total = Math.max(0.5, clipLength(project));
  const upd = (id: string, p: Partial<ImageOverlay>) => onPatch({ images: project.images.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const addImg = (f: File) => {
    if (!(f.type || "").startsWith("image/")) return;
    onPatch({ images: [...project.images, { id: overlayId(), blob: f, name: f.name, start: 0, end: Math.min(total, 5), x: 0.8, y: 0.2, width: 0.3, rotation: 0, opacity: 1, radius: 0.08 }] });
  };
  return (
    <div className="space-y-3">
      {project.images.length === 0 && (
        <p className="text-sm opacity-70">{ru ? "Логотип, скриншот, стрелка, плашка с ценой — картинка ляжет поверх видео на выбранные секунды. PNG с прозрачным фоном работает как наклейка." : "A logo, a screenshot, an arrow, a price badge — the image sits over the video for the chosen seconds. A PNG with transparency works as a sticker."}</p>
      )}
      {project.images.map((o, i) => {
        const posId = POS_PRESETS.reduce((best, cur) => (Math.hypot(cur[3] - o.x, cur[4] - o.y) < Math.hypot(best[3] - o.x, best[4] - o.y) ? cur : best), POS_PRESETS[0])[0];
        return (
          <div key={o.id} className="space-y-3 rounded-xl border p-3">
            <div className="flex items-center gap-2">
              <BlobImg blob={o.blob} alt={o.name} />
              <span className="min-w-0 flex-1 truncate text-xs font-semibold" title={o.name}>{ru ? `Картинка ${i + 1}` : `Image ${i + 1}`} · {o.name}</span>
              <button type="button" onClick={() => onPatch({ images: project.images.filter((x) => x.id !== o.id) })} className="btn btn-ghost px-2 py-1 text-xs">✕</button>
            </div>
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Где" : "Where"}
              <select value={posId} onChange={(e) => { const p = POS_PRESETS.find((x) => x[0] === e.target.value); if (p) upd(o.id, { x: p[3], y: p[4] }); }} className={`${INPUT} mt-1 font-normal`}>
                {POS_PRESETS.map(([id, r, en]) => <option key={id} value={id}>{ru ? r : en}</option>)}
              </select>
            </label>
            <RangeField label={ru ? "Ширина картинки (доля кадра)" : "Image width (share of frame)"} min={0.1} max={0.85} step={0.01} value={o.width} text={`${Math.round(o.width * 100)}%`} onChange={(v) => upd(o.id, { width: v })} />
            <RangeField label={ru ? "Поворот" : "Rotation"} min={-180} max={180} step={1} value={o.rotation} text={`${Math.round(o.rotation)}°`} onChange={(v) => upd(o.id, { rotation: v })} />
            <RangeField label={ru ? "Прозрачность" : "Opacity"} min={0.05} max={1} step={0.05} value={o.opacity} text={`${Math.round(o.opacity * 100)}%`} onChange={(v) => upd(o.id, { opacity: v })} />
            <RangeField label={ru ? "Скругление углов" : "Corner rounding"} min={0} max={0.5} step={0.01} value={o.radius} text={`${Math.round(o.radius * 100)}%`} onChange={(v) => upd(o.id, { radius: v })} />
            <RangeField label={ru ? "Начало, сек" : "Start, s"} min={0} max={total} step={0.1} value={o.start} text={fmtTime(o.start)} onChange={(v) => upd(o.id, { start: windowStart(o.end, v, total) })} />
            <RangeField label={ru ? "Конец, сек" : "End, s"} min={0} max={total} step={0.1} value={o.end} text={fmtTime(o.end)} onChange={(v) => upd(o.id, { end: windowEnd(o.start, v, total) })} />
          </div>
        );
      })}
      <FilePick accept="image/*" onPick={addImg} disabled={project.images.length >= MAX_IMAGES}>
        ＋ {ru ? "Добавить картинку" : "Add image"}
      </FilePick>
    </div>
  );
}

// ─── Звуковые дорожки ──────────────────────────────────────────────────────

export function AudiosPanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  const total = Math.max(0.5, clipLength(project));
  const limit = limitOf(project);
  const maxAudios = maxAudiosOf(project);
  const audioOnly = project.kind === "audio";
  const tracks = project.audios;
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const [rec, setRec] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ref = useRef<{ stream: MediaStream; mr: MediaRecorder; timer: number } | null>(null);

  useEffect(() => () => {
    const r = ref.current;
    if (!r) return;
    clearInterval(r.timer);
    try { if (r.mr.state !== "inactive") r.mr.stop(); } catch { /* */ }
    r.stream.getTracks().forEach((t) => t.stop());
    ref.current = null;
  }, []);

  const upd = (id: string, p: Partial<AudioTrack>) => onPatch({ audios: tracksRef.current.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const remove = (id: string) => onPatch({ audios: tracksRef.current.filter((t) => t.id !== id) });
  const addTrack = (blob: Blob, name: string, mime: string, d: number) => {
    const cur = tracksRef.current;
    if (cur.length >= maxAudios) { setErr(ru ? `В одном проекте не больше ${maxAudios} звуковых дорожек — удалите лишнюю.` : `Up to ${maxAudios} audio tracks per project — remove one first.`); return; }
    setErr("");
    onPatch({ audios: [...cur, { id: overlayId(), name, blob, mime, duration: d, trimStart: 0, trimEnd: d, start: 0, volume: 1, loop: false }] });
  };

  const start = async () => {
    setErr("");
    if (tracksRef.current.length >= maxAudios) { setErr(ru ? `В одном проекте не больше ${maxAudios} звуковых дорожек — удалите лишнюю.` : `Up to ${maxAudios} audio tracks per project — remove one first.`); return; }
    const fmt = audioRecorderFormat();
    if (!fmt || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setErr(ru ? "Этот браузер не умеет записывать звук. Загрузите готовый аудиофайл." : "This browser cannot record audio. Upload an audio file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream, { mimeType: fmt.mime });
      const chunks: Blob[] = [];
      const recLimit = Math.max(2, Math.min(limit, total));
      let timer = 0;
      const finish = () => {
        clearInterval(timer);
        stream.getTracks().forEach((t) => t.stop());
        if (ref.current?.mr === mr) ref.current = null;
        setRec(false);
      };
      mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      mr.onstop = async () => {
        finish();
        setBusy(true);
        const blob = new Blob(chunks, { type: fmt.mime });
        const d = await audioDuration(blob);
        setBusy(false);
        if (d < MIN_PART) { setErr(ru ? "Запись слишком короткая — скажите хотя бы пару слов." : "The recording is too short — say at least a few words."); return; }
        addTrack(blob, ru ? "Запись с микрофона" : "Microphone recording", fmt.mime, d);
      };
      mr.start();
      const t0 = performance.now();
      timer = window.setInterval(() => {
        const el = (performance.now() - t0) / 1000;
        setElapsed(el);
        if (el >= recLimit) { clearInterval(timer); if (mr.state !== "inactive") mr.stop(); } // дольше проекта не пишем
      }, 100);
      ref.current = { stream, mr, timer };
      setElapsed(0);
      setRec(true);
    } catch (e) { setErr(cameraError(e, ru)); }
  };

  const stop = () => {
    const r = ref.current;
    if (!r) return;
    clearInterval(r.timer);
    if (r.mr.state !== "inactive") r.mr.stop();
  };

  const pickFile = async (f: File) => {
    if (!isAudioFile(f)) { setErr(ru ? "Нужен аудиофайл: mp3, m4a, ogg, wav или webm." : "Pick an audio file: mp3, m4a, ogg, wav or webm."); return; }
    setErr("");
    setBusy(true);
    const d = await audioDuration(f);
    setBusy(false);
    if (d < MIN_PART) { setErr(ru ? "Не удалось прочитать аудиофайл." : "Could not read the audio file."); return; }
    addTrack(f, f.name || (ru ? "Аудио" : "Audio"), f.type || "audio/mpeg", d);
  };

  return (
    <div className="space-y-3">
      <p className="text-sm opacity-70">
        {ru
          ? "Добавьте музыку, звуковые эффекты или свою озвучку: дорожка ляжет поверх звука видео. Из каждой дорожки можно вырезать нужный кусок, сдвинуть её по времени и задать громкость. Совет: записывая голос, наденьте наушники — иначе микрофон запишет и звук самого ролика. Подключённые наушники и микрофон браузер берёт из настроек устройства."
          : "Add music, sound effects or your own voiceover: a track plays on top of the video's sound. Cut the needed piece, move it in time and set the volume. Tip: wear headphones while recording voice, or the microphone will pick up the video's own sound. The browser takes the connected headphones and microphone from the device settings."}
      </p>
      {rec ? (
        <div className="flex flex-wrap items-center gap-3" role="status">
          <span className="text-sm font-semibold tabular-nums">● {ru ? "Идёт запись" : "Recording"} {fmtTime(elapsed)} / {fmtTime(Math.max(2, Math.min(limit, total)))}</span>
          <button type="button" onClick={stop} className="btn btn-primary">⏹ {ru ? "Остановить" : "Stop"}</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void start()} disabled={busy} className="btn btn-primary">🎙 {ru ? "Записать с микрофона" : "Record with microphone"}</button>
          <FilePick accept="audio/*" onPick={(f) => void pickFile(f)} disabled={busy}>{busy ? (ru ? "Читаем…" : "Reading…") : `📁 ${ru ? "Загрузить аудио" : "Upload audio"}`}</FilePick>
        </div>
      )}
      {err && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      {tracks.length === 0 && !rec && (
        <p className="rounded-xl border border-dashed p-3 text-sm opacity-70">{ru ? "Звуковых дорожек пока нет — ролик идёт со звуком исходного видео." : "No audio tracks yet — the video plays with its own sound."}</p>
      )}
      {tracks.map((t, i) => {
        const piece = Math.max(0, Math.min(t.duration, t.trimEnd) - t.trimStart);
        const startMax = Math.max(0, limit - MIN_PART);
        const onTlEnd = t.loop ? total : Math.min(total, t.start + piece);
        return (
          <div key={t.id} className="space-y-3 rounded-xl border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold opacity-70">{ru ? `Дорожка ${i + 1}` : `Track ${i + 1}`}</span>
              <span className="min-w-0 flex-1 truncate text-xs opacity-65" title={t.name}>{t.name} · {fmtTime(t.duration)}</span>
              <button type="button" onClick={() => remove(t.id)} aria-label={ru ? "Удалить дорожку" : "Remove track"} className="btn btn-ghost px-2 py-1 text-xs">✕</button>
            </div>
            <RangeField label={ru ? "Вырезать: с секунды файла" : "Cut: from (file seconds)"} min={0} max={t.duration} step={0.05} value={t.trimStart} text={fmtTime(t.trimStart)} onChange={(v) => upd(t.id, { trimStart: windowStart(t.trimEnd, v, t.duration, MIN_PART) })} />
            <RangeField label={ru ? "Вырезать: по секунду файла" : "Cut: to (file seconds)"} min={0} max={t.duration} step={0.05} value={t.trimEnd} text={fmtTime(t.trimEnd)} onChange={(v) => upd(t.id, { trimEnd: windowEnd(t.trimStart, v, t.duration, MIN_PART) })} />
            <p className="text-[11px] tabular-nums opacity-60">{ru ? "Кусок дорожки:" : "Piece:"} {fmtTime(piece)}</p>
            <RangeField label={ru ? "Начинается в ролике с" : "Starts in the video at"} min={0} max={startMax} step={0.05} value={Math.min(t.start, startMax)} text={fmtTime(Math.min(t.start, startMax))} onChange={(v) => upd(t.id, { start: v })} />
            <RangeField label={ru ? "Громкость дорожки" : "Track volume"} min={0} max={1} step={0.05} value={t.volume} text={`${Math.round(t.volume * 100)}%`} onChange={(v) => upd(t.id, { volume: v })} />
            {!audioOnly && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={t.loop} onChange={(e) => upd(t.id, { loop: e.target.checked })} className="h-4 w-4 accent-emerald-500" />
                {ru ? "Повторять кусок, пока идёт ролик" : "Loop the piece while the video plays"}
              </label>
            )}
            <p className="text-[11px] opacity-60">
              {ru ? `Звучит в ролике: ${fmtTime(t.start)}–${fmtTime(Math.max(t.start, onTlEnd))}` : `Plays in the video: ${fmtTime(t.start)}–${fmtTime(Math.max(t.start, onTlEnd))}`}
              {!t.loop && t.start + piece > total + 0.05 ? (ru ? " · конец не попадёт в видео" : " · the tail will be cut off") : ""}
            </p>
          </div>
        );
      })}
      {tracks.length > 0 && <p className="text-xs opacity-65 tabular-nums">{tracks.length} / {maxAudios}</p>}
    </div>
  );
}

// ─── Ссылки и плашки ───────────────────────────────────────────────────────

const LINK_POS: [string, string, string, number][] = [["top", "сверху", "top", 0.16], ["mid", "по центру", "center", 0.5], ["bot", "снизу", "bottom", 0.86]];

/** Приводит адрес к виду https://…, чтобы он прошёл проверку ссылки в посте */
export const webUrl = (s: string) => {
  const v = s.trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
};

export function LinksPanel({ project, ru, onPatch }: { project: VideoProject; ru: boolean; onPatch: Patch }) {
  const total = Math.max(0.5, clipLength(project));
  const links = project.links;
  const upd = (id: string, p: Partial<LinkOverlay>) => onPatch({ links: links.map((o) => (o.id === id ? { ...o, ...p } : o)) });
  const add = () => onPatch({ links: [...links, { id: overlayId(), url: "", label: "", start: 0, end: Math.min(total, 4), x: 0.5, y: 0.86, size: 0.045, color: "#ffffff" }] });
  return (
    <div className="space-y-3">
      <label className="block text-xs font-semibold opacity-70">
        {ru ? "Ссылка в описании поста" : "Link in the post description"}
        <input value={project.link} maxLength={300} onChange={(e) => onPatch({ link: e.target.value })} onBlur={(e) => onPatch({ link: e.target.value.trim() && webUrl(e.target.value) })} placeholder="https://himeet.online/..." className={`${INPUT} mt-1 font-normal`} inputMode="url" />
      </label>
      <p className="text-xs opacity-65">
        {ru ? "Адрес уйдёт в описание поста в HiMeet (и в копию описания для YouTube, TikTok, Instagram) — так его смогут открыть зрители." : "The address goes into the description of the HiMeet post (and the caption copy for YouTube, TikTok, Instagram) so viewers can open it."}
      </p>
      <p className="text-sm opacity-70">
        {ru ? "Плашка-ссылка поверх видео: короткий призыв («Ссылка в описании», «Книга тут») на подложке. Она показывается на выбранных секундах, но нажать её в готовом файле нельзя — это картинка, поэтому сам адрес указывайте в описании." : "A link plate over the video: a short call to action (“Link in bio”, “Book here”) on a backing. It shows for the chosen seconds, but cannot be clicked in the finished file — it is a picture, so put the address itself in the description."}
      </p>
      {links.map((o, i) => {
        const yId = LINK_POS.reduce((best, cur) => (Math.abs(cur[3] - o.y) < Math.abs(best[3] - o.y) ? cur : best), LINK_POS[0])[0];
        return (
          <div key={o.id} className="space-y-3 rounded-xl border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold opacity-70">{ru ? `Плашка ${i + 1}` : `Plate ${i + 1}`}</span>
              <button type="button" onClick={() => onPatch({ links: links.filter((x) => x.id !== o.id) })} className="btn btn-ghost px-2 py-1 text-xs">✕ {ru ? "Удалить" : "Remove"}</button>
            </div>
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Текст на плашке" : "Text on the plate"}
              <input value={o.label} maxLength={48} onChange={(e) => upd(o.id, { label: e.target.value })} placeholder={ru ? "Ссылка в описании" : "Link in the description"} className={`${INPUT} mt-1 font-normal`} />
            </label>
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Куда ведёт (для описания и памяти)" : "Where it leads (for the description)"}
              <input value={o.url} maxLength={300} onChange={(e) => upd(o.id, { url: e.target.value })} placeholder="https://..." inputMode="url" className={`${INPUT} mt-1 font-normal`} />
            </label>
            {o.url.trim() && (
              <button type="button" onClick={() => onPatch({ link: webUrl(o.url) })} className="btn btn-ghost px-3 py-1.5 text-xs">↪ {ru ? "Сделать ссылкой поста" : "Use as the post link"}</button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold opacity-70">
                {ru ? "Где" : "Where"}
                <select value={yId} onChange={(e) => { const p = LINK_POS.find((x) => x[0] === e.target.value); if (p) upd(o.id, { x: 0.5, y: p[3] }); }} className={`${INPUT} mt-1 font-normal`}>
                  {LINK_POS.map(([id, r, en]) => <option key={id} value={id}>{ru ? r : en}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold opacity-70">
                {ru ? "Цвет текста" : "Text colour"}
                <select value={TEXT_COLORS.some(([c]) => c === o.color) ? o.color : "#ffffff"} onChange={(e) => upd(o.id, { color: e.target.value })} className={`${INPUT} mt-1 font-normal`}>
                  {TEXT_COLORS.map(([c, r]) => <option key={c} value={c}>{ru ? r : ({ белый: "white", чёрный: "black", оранжевый: "orange", синий: "blue", красный: "red" } as Record<string, string>)[r]}</option>)}
                </select>
              </label>
            </div>
            <RangeField label={ru ? "Начало, сек" : "Start, s"} min={0} max={total} step={0.1} value={o.start} text={fmtTime(o.start)} onChange={(v) => upd(o.id, { start: windowStart(o.end, v, total) })} />
            <RangeField label={ru ? "Конец, сек" : "End, s"} min={0} max={total} step={0.1} value={o.end} text={fmtTime(o.end)} onChange={(v) => upd(o.id, { end: windowEnd(o.start, v, total) })} />
            <RangeField label={ru ? "Размер плашки" : "Plate size"} min={0.03} max={0.08} step={0.0025} value={o.size} text={`${Math.round((o.size / 0.08) * 100)}%`} onChange={(v) => upd(o.id, { size: v })} />
          </div>
        );
      })}
      <button type="button" onClick={add} disabled={links.length >= MAX_LINKS} className="btn btn-ghost">＋ {ru ? "Добавить плашку-ссылку" : "Add link plate"} <span className="ml-1 text-xs opacity-60 tabular-nums">{links.length} / {MAX_LINKS}</span></button>
    </div>
  );
}

// ─── Обложка ────────────────────────────────────────────────────────────────

export function CoverPanel({ project, ru, busy, onCapture, onFile, onClear }: {
  project: VideoProject; ru: boolean; busy: boolean; onCapture: () => void; onFile: (f: File) => void; onClear: () => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm opacity-70">
        {ru ? "Обложку видно в ленте сообщества до нажатия «play». Кадр из ролика берётся там, где сейчас стоит ползунок превью. Для YouTube сначала переключите формат кадра на 16:9." : "The cover is shown in the community feed before play. A frame is taken at the preview playhead. For YouTube, switch the frame format to 16:9 first."}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {project.cover ? <BlobImg blob={project.cover} alt={ru ? "Обложка ролика" : "Video cover"} className="h-20 w-20" /> : <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-dashed text-xs opacity-60">{ru ? "нет" : "none"}</span>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onCapture} disabled={busy || !project.source} className="btn btn-primary">📸 {ru ? "Кадр из ролика" : "Frame from video"}</button>
          <FilePick accept="image/*" onPick={onFile} disabled={busy}>🖼 {ru ? "Загрузить картинку" : "Upload image"}</FilePick>
          {project.cover && <button type="button" onClick={onClear} disabled={busy} className="btn btn-ghost">✕ {ru ? "Убрать" : "Remove"}</button>}
        </div>
      </div>
    </div>
  );
}

// ─── Описание ───────────────────────────────────────────────────────────────

const pad2 = (n: number) => String(n).padStart(2, "0");
/** Мс → значение для input[type=datetime-local] в местном времени устройства */
export const dtLocal = (ms: number | null) => {
  if (ms == null) return "";
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
/** Значение input[type=datetime-local] → мс; пустое или некорректное — null */
export const localToMs = (v: string) => {
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
};

export function CaptionPanel({ project, ru, onPatch, scheduleOnly = false }: { project: VideoProject; ru: boolean; onPatch: Patch; scheduleOnly?: boolean }) {
  const { toast } = useApp();
  const { token } = useSocial();
  const [aiBusy, setAiBusy] = useState<"" | AiKind>("");
  const [aiErr, setAiErr] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const aiCaption = async (kind: "caption" | "hashtags") => {
    if (aiBusy) return;
    if (kind === "caption" && project.caption.trim() && !window.confirm(ru ? "Заменить текущее описание сгенерированным?" : "Replace the current caption with the generated one?")) return;
    setAiErr("");
    setAiBusy(kind);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const r = await generateAi(kind, contextOf({ title: project.title, caption: project.caption, aspect: project.aspect, duration: clipLength(project) }), { ru, token, signal: ac.signal });
      if (kind === "caption") onPatch({ caption: r.text.slice(0, 1500) });
      else onPatch({ caption: `${project.caption.trim()} ${r.text}`.trim().slice(0, 1500) });
      toast(r.note || `${ru ? "Готово" : "Done"} · ${viaLabel(r.via, ru)}`, r.via === "local" && r.note ? "err" : "ok");
    } catch {
      if (!ac.signal.aborted) setAiErr(ru ? "ИИ не ответил. Попробуйте ещё раз или откройте вкладку «ИИ»." : "The AI did not answer. Try again or open the AI tab.");
    } finally {
      setAiBusy("");
    }
  };

  const now = Date.now();
  const scheduled = project.scheduledAt != null;
  const inPast = scheduled && (project.scheduledAt as number) < now;

  return (
    <div className="space-y-3">
      {!scheduleOnly && (
        <>
          <label className="block text-xs font-semibold opacity-70">
            {ru ? "Название проекта" : "Project name"}
            <input value={project.title} maxLength={120} onChange={(e) => onPatch({ title: e.target.value })} placeholder={ru ? "Например: распаковка нового смартфона" : "e.g. Unboxing the new phone"} className={`${INPUT} mt-1`} />
          </label>
          <label className="block text-xs font-semibold opacity-70">
            <span className="flex justify-between gap-2"><span>{ru ? "Описание к публикации" : "Post description"}</span><span className="font-normal tabular-nums">{project.caption.length} / 1500</span></span>
            <textarea value={project.caption} maxLength={1500} rows={6} onChange={(e) => onPatch({ caption: e.target.value })} placeholder={ru ? "О чём ролик, призыв подписаться, хештеги: #shorts #reels #tiktok" : "What the video is about, a call to follow, hashtags: #shorts #reels #tiktok"} className={`${INPUT} mt-1 resize-y`} />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void aiCaption("caption")} disabled={!!aiBusy} className="btn btn-primary px-3 py-2 text-xs" aria-busy={aiBusy === "caption"}>
              {aiBusy === "caption" ? (ru ? "ИИ пишет…" : "AI is writing…") : `✨ ${ru ? "Сгенерировать описание" : "Generate caption"}`}
            </button>
            <button type="button" onClick={() => void aiCaption("hashtags")} disabled={!!aiBusy} className="btn btn-ghost px-3 py-2 text-xs" aria-busy={aiBusy === "hashtags"}>
              {aiBusy === "hashtags" ? (ru ? "Подбираем…" : "Picking…") : `# ${ru ? "Добавить хештеги" : "Add hashtags"}`}
            </button>
            <span className="text-[11px] opacity-65">{ru ? "Бесплатно, без ключа" : "Free, no key"}</span>
          </div>
          {aiErr && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{aiErr}</p>}
          <p className="text-xs opacity-65">
            {ru ? "Этот текст уходит в пост сообщества HiMeet. В разделе «Публикация» его можно скопировать одной кнопкой и вставить в описание YouTube Shorts, TikTok или Reels. Больше вариантов — во вкладке «ИИ»." : "This text goes into the HiMeet community post. In the Publish tab you can copy it with one button and paste it into the description on YouTube Shorts, TikTok or Reels. More options are in the AI tab."}
          </p>
        </>
      )}
      <div className="rounded-xl border p-3">
        <label className="block text-xs font-semibold opacity-70">
          {ru ? "Когда опубликовать" : "When to publish"}
          <input type="datetime-local" value={dtLocal(project.scheduledAt)} min={dtLocal(now)} onChange={(e) => { const ms = localToMs(e.target.value); onPatch({ scheduledAt: ms }); }} className={`${INPUT} mt-1 font-normal`} />
        </label>
        <p className="mt-2 text-xs opacity-70">
          {inPast
            ? (ru ? "Эта дата уже прошла — при публикации ролик уйдёт в сообщество сразу." : "That time has passed — the video will be posted to the community immediately.")
            : scheduled
              ? (ru ? `Ролик встанет в расписание сообщества на ${new Date(project.scheduledAt as number).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Напомним о нём в «Еженедельнике».` : `The video is scheduled in the community for ${new Date(project.scheduledAt as number).toLocaleString("en-GB", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. It shows in the Weekly planner.`)
              : (ru ? "Не выбрано — ролик опубликуется сразу после нажатия «Опубликовать». Время вашего устройства." : "Not set — the video is published as soon as you press Publish. Your device's time.")}
        </p>
        {scheduled && (
          <button type="button" onClick={() => onPatch({ scheduledAt: null })} className="btn btn-ghost mt-2 px-3 py-1.5 text-xs">✕ {ru ? "Убрать дату — опубликовать сразу" : "Clear the date — publish now"}</button>
        )}
      </div>
    </div>
  );
}
