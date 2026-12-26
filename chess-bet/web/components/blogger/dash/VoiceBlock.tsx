"use client";
// Блок озвучки для поста: своя MP3-запись или AI-синтез текста (POST /api/ai/tts),
// плюс плеер выбранного аудиофайла. Готовый файл попадает в медиатеку и становится файлом черновика.

import { useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { BloggerApiError, TTS_MAX_CHARS, ttsAudio } from "@/lib/api/blogger";
import { useDash } from "./store";
import { fmtClock } from "./types";

export default function VoiceBlock() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { token } = useSocial();
  const { assets, draft, addFiles, filesBusy } = useDash();
  const mp3Ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  const activeAudio = assets.find((a) => a.id === draft.assetId && a.kind === "audio") || null;

  const pickOwn = (files: File[]) => {
    if (!files.length) return;
    setError("");
    setNote("");
    void addFiles(files);
  };

  const speak = async () => {
    if (busy) return;
    const input = text.trim();
    setError("");
    setNote("");
    if (input.length < 2) {
      setError(ru ? "Введите текст для озвучки — хотя бы пару слов." : "Type some text to voice — at least a couple of words.");
      return;
    }
    setBusy(true);
    try {
      const blob = await ttsAudio(input, { token: token || undefined });
      const file = new File([blob], `ai-voice-${Date.now()}.mp3`, { type: "audio/mpeg" });
      await addFiles([file]);
      setText("");
      const done = ru ? "Озвучка готова и выбрана для поста" : "The voice-over is ready and attached to the post";
      setNote(done);
      toast(done, "ok");
    } catch (e) {
      const code = e instanceof BloggerApiError ? e.code : "";
      setError(
        code === "tts_rate_limited"
          ? (ru ? "Слишком много озвучек подряд — подождите минуту." : "Too many voice-overs in a row — wait a minute.")
          : code === "tts_bad_request"
            ? (ru ? `Текст для озвучки — от 2 до ${TTS_MAX_CHARS} символов.` : `Text for voice-over must be 2 to ${TTS_MAX_CHARS} characters.`)
            : (ru ? "Серверный синтез речи сейчас недоступен. Загрузите свою озвучку (MP3) — она тоже подойдёт для поста." : "Server-side speech synthesis is unavailable right now. Upload your own voice-over (MP3) — it works for the post too."),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950" aria-labelledby="voice-title">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="voice-title" className="text-base font-extrabold">{ru ? "Озвучка поста" : "Post voice-over"}</h2>
        <span className="text-xs opacity-65">{ru ? "MP3 · до 60 секунд · станет файлом поста" : "MP3 · up to 60 seconds · becomes the post file"}</span>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-dashed p-3">
          <p className="mb-2 text-xs font-bold">{ru ? "Свой вариант" : "Your own"}</p>
          <button type="button" onClick={() => mp3Ref.current?.click()} disabled={busy || filesBusy} className="btn btn-ghost w-full rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-60">
            {filesBusy ? (ru ? "Читаем файл…" : "Reading…") : (ru ? "Загрузить свою озвучку (MP3)" : "Upload your voice-over (MP3)")}
          </button>
          <input
            ref={mp3Ref}
            type="file"
            accept="audio/mpeg,.mp3,audio/*"
            className="sr-only"
            tabIndex={-1}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              e.target.value = "";
              pickOwn(files);
            }}
          />
        </div>

        <div className="rounded-2xl border border-dashed p-3">
          <label className="block">
            <span className="mb-1 flex items-center justify-between gap-2 text-xs font-bold">
              <span>{ru ? "Текст для AI-озвучки" : "Text for AI voice-over"}</span>
              <span className="font-normal tabular-nums opacity-65">{text.length}/{TTS_MAX_CHARS}</span>
            </span>
            <textarea
              className="min-h-[72px] w-full resize-y rounded-xl border bg-white px-3 py-2 text-sm leading-relaxed outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:bg-slate-950"
              value={text}
              maxLength={TTS_MAX_CHARS}
              onChange={(e) => setText(e.target.value)}
              placeholder={ru ? "Например: Привет! Сегодня расскажу про три приёма, которые подняли мои просмотры." : "E.g. Hi! Today I am sharing three tricks that lifted my views."}
            />
          </label>
          <button type="button" onClick={() => void speak()} disabled={busy || filesBusy} className="btn btn-primary mt-2 w-full rounded-xl px-3 py-2 text-sm font-semibold disabled:opacity-60">
            {busy ? (ru ? "Озвучиваю…" : "Voicing…") : <>🎙 {ru ? "AI Озвучить текст" : "Voice the text with AI"}</>}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 rounded-xl border border-red-400/50 bg-red-500/10 p-3 text-xs leading-relaxed">{error}</p>}
      {note && <p role="status" className="mt-3 rounded-xl border border-emerald-400/50 bg-emerald-500/10 p-3 text-xs leading-relaxed">{note}</p>}

      {activeAudio && (
        <div className="mt-4 rounded-2xl border p-3">
          <p className="mb-1.5 flex items-center gap-2 text-xs font-bold">
            <span aria-hidden="true">🎵</span>
            <span className="max-w-[16rem] truncate">{activeAudio.name}</span>
            {!!activeAudio.duration && <span className="font-normal tabular-nums opacity-65">{fmtClock(activeAudio.duration)}</span>}
          </p>
          <audio controls preload="metadata" src={activeAudio.url} className="w-full" aria-label={ru ? "Плеер озвучки" : "Voice-over player"} />
        </div>
      )}
    </section>
  );
}
