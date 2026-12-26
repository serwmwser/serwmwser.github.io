"use client";
// Media Hub: загрузка видео/фото/аудио перетаскиванием или через выбор файлов,
// превью и выбор активного файла для черновика.

import { useRef, useState, type DragEvent } from "react";
import { useApp } from "@/lib/ctx";
import { useDash } from "./store";
import { MEDIA_MAX_BYTES, VIDEO_MAX_SECONDS, fmtBytes, fmtClock, type MediaAsset } from "./types";

const KIND_LABEL: Record<MediaAsset["kind"], { ru: string; en: string; icon: string }> = {
  video: { ru: "Видео", en: "Video", icon: "🎬" },
  image: { ru: "Фото", en: "Photo", icon: "🖼" },
  audio: { ru: "Аудио", en: "Audio", icon: "🎵" },
};

function AssetPreview({ a }: { a: MediaAsset }) {
  if (a.kind === "video") {
    return (
      <div className="relative h-full w-full bg-black">
        <video src={a.url} muted playsInline preload="metadata" className="h-full w-full object-cover" aria-label={a.name} />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">{fmtClock(a.duration)}</span>
      </div>
    );
  }
  if (a.kind === "image") {
    // eslint-disable-next-line @next/next/no-img-element -- blob-URL превью, оптимизация Next здесь не работает
    return <img src={a.url} alt={a.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />;
  }
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-violet-600/25 to-teal-500/25">
      <span aria-hidden="true" className="text-3xl">🎵</span>
      <span className="text-xs font-semibold tabular-nums opacity-80">{a.duration ? fmtClock(a.duration) : "—"}</span>
    </div>
  );
}

export default function MediaUploader() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { assets, draft, setDraft, addFiles, removeAsset, filesBusy, filesError } = useDash();
  const inputRef = useRef<HTMLInputElement>(null);
  const active = assets.find((a) => a.id === draft.assetId) || null;
  const [over, setOver] = useState(false);
  const dragDepth = useRef(0);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = 0;
    setOver(false);
    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length) void addFiles(files);
  };
  const onDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current += 1;
    setOver(true);
  };
  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setOver(false);
  };

  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950" aria-labelledby="media-hub-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="media-hub-title" className="text-base font-extrabold">{ru ? "Медиатека" : "Media Hub"}</h2>
        <span className="text-xs opacity-65">
          {ru ? `Видео до ${VIDEO_MAX_SECONDS} с · файл до ${fmtBytes(MEDIA_MAX_BYTES)} · JPG, PNG, WebP` : `Video up to ${VIDEO_MAX_SECONDS}s · up to ${fmtBytes(MEDIA_MAX_BYTES)} · JPG, PNG, WebP`}
        </span>
      </div>

      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        className={
          "relative flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition sm:py-7 " +
          (over ? "border-violet-500 bg-violet-500/10" : "border-violet-400/40 bg-violet-500/[.04] hover:border-violet-500/70")
        }
      >
        <span aria-hidden="true" className="text-3xl">{over ? "📥" : "⬆️"}</span>
        <p className="text-sm font-semibold">{over ? (ru ? "Отпустите — файлы добавятся в медиатеку" : "Drop to add files to the Media Hub") : (ru ? "Перетащите видео, фото или аудио сюда" : "Drag video, photo or audio here")}</p>
        <p className="text-xs opacity-65">{ru ? "…или выберите файлы с устройства — можно несколько сразу" : "…or pick files from your device — several at once is fine"}</p>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={filesBusy} className="btn btn-primary mt-1 rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-60">
          {filesBusy ? (ru ? "Читаем файлы…" : "Reading files…") : (ru ? "Выбрать файлы" : "Choose files")}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="video/mp4,video/webm,video/quicktime,video/x-m4v,video/ogg,image/jpeg,image/png,image/webp,audio/*"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) void addFiles(files);
          }}
        />
        {filesBusy && <span aria-hidden="true" className="absolute right-3 top-3 h-5 w-5 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />}
      </div>

      {filesError && (
        <p role="alert" className="mt-3 rounded-xl border border-red-400/50 bg-red-500/10 p-3 text-xs leading-relaxed">
          {filesError}
          <button type="button" className="ml-2 font-bold underline" onClick={() => toast(ru ? "Исправьте файл и загрузите снова" : "Fix the file and upload again", "info")}>
            {ru ? "Что делать?" : "What to do?"}
          </button>
        </p>
      )}

      {active && active.kind !== "image" && (
        <div className="mt-4 rounded-2xl border p-3">
          <p className="mb-1.5 text-xs font-bold">{ru ? "Предпросмотр" : "Preview"} <span className="font-normal opacity-60">· {active.name}</span></p>
          {active.kind === "video" ? (
            <video key={active.id} controls playsInline preload="metadata" src={active.url} className="max-h-[360px] w-full rounded-xl bg-black" aria-label={active.name} />
          ) : (
            <audio key={active.id} controls preload="metadata" src={active.url} className="w-full" aria-label={active.name} />
          )}
        </div>
      )}

      {assets.length === 0 ? null : (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {assets.map((a) => {
            const active = draft.assetId === a.id;
            const k = KIND_LABEL[a.kind];
            return (
              <li key={a.id} className={"overflow-hidden rounded-2xl border transition " + (active ? "border-violet-500 ring-2 ring-violet-500/40" : "hover:border-violet-400/60")}>
                <button
                  type="button"
                  onClick={() => setDraft({ assetId: a.id })}
                  aria-pressed={active}
                  className="block w-full text-left"
                  title={ru ? "Выбрать для черновика" : "Use for the draft"}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-black/5">
                    <AssetPreview a={a} />
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-semibold" title={a.name}>{a.kind === "audio" ? `${k.icon} ` : ""}{a.name}</p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] opacity-65">
                      <span>{ru ? k.ru : k.en}</span><span aria-hidden="true">·</span><span>{fmtBytes(a.size)}</span>
                      {!!a.width && !!a.height && <><span aria-hidden="true">·</span><span>{a.width}×{a.height}</span></>}
                    </p>
                  </div>
                </button>
                <div className="flex items-center justify-between border-t px-2 py-1.5">
                  <span className={"text-[11px] font-bold " + (active ? "text-violet-600" : "opacity-0")}>{ru ? "В черновике" : "In draft"}</span>
                  <button type="button" onClick={() => removeAsset(a.id)} className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-red-600 hover:bg-red-500/10" aria-label={`${ru ? "Удалить" : "Remove"} ${a.name}`}>
                    {ru ? "Удалить" : "Remove"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed opacity-60">
        {ru
          ? "Медиафайлы хранятся в этой вкладке до публикации: после перезагрузки страницы их нужно добавить заново. Сохранённый текст черновика остаётся."
          : "Media files live in this tab until published: after a reload, add them again. The saved draft text stays."}
      </p>
    </section>
  );
}
