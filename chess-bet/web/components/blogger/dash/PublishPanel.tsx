"use client";
// Редактор публикации: описание с ИИ-помощником, выбор площадок, дата/время и две кнопки —
// «Опубликовать сейчас» (реально в ленту HiMeet) и «Запланировать» (слот в контент-плане).

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import { useSocial } from "@/lib/social";
import { contextOf, generateAi, viaLabel, type AiKind } from "../studio/ai";
import { useDash } from "./store";
import { MEDIA_MAX_BYTES, PLATFORMS, VIDEO_MAX_SECONDS, fmtBytes, fmtClock, fmtWhen, type PlatformId } from "./types";

const INPUT = "w-full rounded-xl border bg-white px-3 py-2 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/30 dark:bg-slate-950";

const toLocalInput = (ms: number) => {
  if (!ms) return "";
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromLocalInput = (v: string) => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return isFinite(t) ? t : 0;
};

type Props = { onOpenPlanner?: () => void };

export default function PublishPanel({ onOpenPlanner }: Props) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { signedIn, token } = useSocial();
  const { draft, setDraft, assets, publishing, actionError, clearActionError, publishNow, scheduleDraft } = useDash();
  const [aiBusy, setAiBusy] = useState<"" | AiKind>("");
  const [aiNote, setAiNote] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  const asset = assets.find((a) => a.id === draft.assetId) || null;

  const runAi = async (kind: "caption" | "hashtags") => {
    if (aiBusy) return;
    setAiNote("");
    setAiBusy(kind);
    const ac = new AbortController();
    abortRef.current = ac;
    const ctx = contextOf({ title: draft.title, caption: draft.text, aspect: asset && asset.width > asset.height && asset.kind !== "audio" ? "16:9" : "9:16", duration: asset?.duration || 0 });
    ctx.platforms = draft.platforms;
    const r = await generateAi(kind, ctx, { ru, token: token || undefined, signal: ac.signal });
    setAiBusy("");
    if (ac.signal.aborted) return;
    const text = r.text.trim();
    if (!text) { toast(ru ? "ИИ не вернул текст — попробуйте ещё раз" : "The AI returned no text — try again", "err"); return; }
    if (kind === "caption") {
      if (draft.text.trim() && typeof window !== "undefined" && !window.confirm(ru ? "Заменить текущее описание новым от ИИ?" : "Replace the current description with the AI one?")) return;
      setDraft({ text: text.slice(0, 1500) });
    } else {
      const merged = `${draft.text.trim()}${draft.text.trim() ? "\n" : ""}${text}`;
      setDraft({ text: merged.slice(0, 1500) });
    }
    const note = `${ru ? "Готово" : "Done"} · ${viaLabel(r.via, ru)}`;
    setAiNote(note);
    toast(note, "ok");
  };

  const toggle = (id: PlatformId) =>
    setDraft({ platforms: draft.platforms.includes(id) ? draft.platforms.filter((p) => p !== id) : [...draft.platforms, id] });

  const onSchedule = () => {
    if (!draft.at) { clearActionError(); toast(ru ? "Сначала выберите дату и время публикации в поле «Когда»" : "Pick a publish date and time in the “When” field first", "err"); return; }
    scheduleDraft(draft.at);
  };

  const canSubmit = !!(draft.text.trim() || draft.title.trim() || asset);
  const himeetOn = draft.platforms.includes("himeet");

  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950" aria-labelledby="composer-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="composer-title" className="text-base font-extrabold">{ru ? "Новая публикация" : "New post"}</h2>
        {asset ? (
          <span className="flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold">
            <span aria-hidden="true">{asset.kind === "video" ? "🎬" : asset.kind === "image" ? "🖼" : "🎵"}</span>
            <span className="max-w-[16rem] truncate">{asset.name}</span>
            {asset.kind === "video" && <span className="tabular-nums opacity-70">{fmtClock(asset.duration)}</span>}
            <button type="button" className="opacity-60 hover:opacity-100" onClick={() => setDraft({ assetId: "" })} aria-label={ru ? "Убрать файл из черновика" : "Detach the file from the draft"}>✕</button>
          </span>
        ) : (
          <span className="text-[11px] opacity-60">{ru ? "Файл не выбран — можно текстовый пост" : "No file selected — a text post works too"}</span>
        )}
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold opacity-70">{ru ? "Заголовок" : "Title"}</span>
        <input className={INPUT} value={draft.title} maxLength={160} onChange={(e) => setDraft({ title: e.target.value })} placeholder={ru ? "Например: 3 приёма для вирусных Shorts" : "E.g. 3 tricks for viral Shorts"} />
      </label>

      <label className="mt-3 block">
        <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold opacity-70">
          <span>{ru ? "Описание и хештеги" : "Description and hashtags"}</span>
          <span className="font-normal tabular-nums">{draft.text.length}/1500</span>
        </span>
        <textarea
          className={INPUT + " min-h-[110px] resize-y leading-relaxed"}
          value={draft.text}
          maxLength={1500}
          onChange={(e) => setDraft({ text: e.target.value })}
          placeholder={ru ? "О чём ролик или пост? Опишите коротко — ИИ поможет с текстом и хештегами." : "What is the video or post about? Describe it briefly — the AI will help with text and hashtags."}
        />
      </label>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void runAi("caption")} disabled={!!aiBusy} className="btn btn-ghost rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60" title={ru ? "Бесплатный ИИ HiMeet" : "Free HiMeet AI"}>
          {aiBusy === "caption" ? (ru ? "Пишу…" : "Writing…") : <>✨ {ru ? "Сгенерировать описание" : "Generate description"}</>}
        </button>
        <button type="button" onClick={() => void runAi("hashtags")} disabled={!!aiBusy} className="btn btn-ghost rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60">
          {aiBusy === "hashtags" ? (ru ? "Пишу…" : "Writing…") : <>✨ {ru ? "Хештеги" : "Hashtags"}</>}
        </button>
        {aiNote && <span className="text-[11px] opacity-70">{aiNote}</span>}
      </div>

      <fieldset className="mt-4">
        <legend className="mb-1.5 text-xs font-semibold opacity-70">{ru ? "Куда публикуем" : "Where to publish"}</legend>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORMS.filter((p) => p.id !== "himeet").map((p) => {
            const on = draft.platforms.includes(p.id);
            return (
              <label key={p.id} className={"flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition " + (on ? p.cls : "opacity-60 hover:opacity-100")}>
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(p.id)} />
                <span aria-hidden="true" className={"grid h-4 w-4 place-items-center rounded border text-[10px] leading-none " + (on ? "border-current bg-current text-white" : "border-current")}>{on ? "✓" : ""}</span>
                <span>{p.name}</span>
              </label>
            );
          })}
        </div>
        <label className={"mt-3 flex cursor-pointer select-none items-start gap-2.5 rounded-xl border p-3 text-xs font-semibold transition " + (himeetOn ? "border-emerald-500/50 bg-emerald-500/10" : "border-dashed opacity-70 hover:opacity-100")}>
          <input type="checkbox" className="sr-only" checked={himeetOn} onChange={() => toggle("himeet")} />
          <span aria-hidden="true" className={"mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] leading-none " + (himeetOn ? "border-emerald-600 bg-emerald-600 text-white" : "border-current")}>{himeetOn ? "✓" : ""}</span>
          <span>
            <span className="block">✅ {ru ? "Опубликовать также в сообщества HiMeet" : "Publish to HiMeet communities as well"}</span>
            <span className="mt-0.5 block font-normal leading-relaxed opacity-70">
              {ru ? "«Опубликовать сейчас» отправляет пост в общую ленту HiMeet. В своём сообществе опубликуйте из раздела «Сообщества HiMeet»." : "“Publish now” sends the post to the main HiMeet feed. To post inside your own community, use the HiMeet Communities tab."}{" "}
              <Link href={hrefForAppRoute("communities")} className="font-semibold text-violet-600 underline-offset-2 hover:underline">{ru ? "Открыть сообщества →" : "Open communities →"}</Link>
            </span>
          </span>
        </label>
        <p className="mt-1.5 text-[11px] leading-relaxed opacity-60">
          {ru
            ? "Площадки выше отмечаются в плане как площадки публикации: авто-постинг в YouTube, TikTok и другие сети настраивается во вкладке «Моя Студия»."
            : "The networks above are recorded in the plan as target platforms: auto-posting to YouTube, TikTok and others is set up in the My Studio tab."}
        </p>
      </fieldset>

      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,240px)_1fr] sm:items-end">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold opacity-70">{ru ? "Когда опубликовать" : "When to publish"}</span>
          <input type="datetime-local" className={INPUT} value={toLocalInput(draft.at)} onChange={(e) => setDraft({ at: fromLocalInput(e.target.value) })} />
        </label>
        <p className="text-[11px] leading-relaxed opacity-60">
          {draft.at
            ? (ru ? `Черновик встанет в сетку еженедельника на ${fmtWhen(draft.at, true)}. Напомним о нём на этой странице.` : `The draft will be placed in the week grid at ${fmtWhen(draft.at, false)}. It will remind you on this page.`)
            : (ru ? "Дата и время нужны для кнопки «Запланировать» — публикация появится в еженедельнике." : "A date and time are needed for “Schedule” — the post will appear in the week grid.")}
        </p>
      </div>

      {asset && asset.duration > VIDEO_MAX_SECONDS && asset.kind !== "image" && (
        <p className="mt-3 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-xs">{ru ? `Файл длиннее ${VIDEO_MAX_SECONDS} с — укоротите его в «Блогер-студии».` : `The file is longer than ${VIDEO_MAX_SECONDS}s — shorten it in Blogger Studio.`}</p>
      )}
      {asset && asset.size > MEDIA_MAX_BYTES && (
        <p className="mt-3 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-xs">{ru ? `Файл больше ${fmtBytes(MEDIA_MAX_BYTES)} — публикация не пройдёт, сожмите его.` : `The file is above ${fmtBytes(MEDIA_MAX_BYTES)} — publishing will fail, compress it.`}</p>
      )}

      {actionError && (
        <p role="alert" className="mt-3 flex items-start justify-between gap-3 rounded-xl border border-red-400/50 bg-red-500/10 p-3 text-xs leading-relaxed">
          <span>{actionError}</span>
          <button type="button" onClick={clearActionError} className="shrink-0 font-bold underline">{ru ? "Скрыть" : "Hide"}</button>
        </p>
      )}
      {!signedIn && (
        <p className="mt-3 rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-xs leading-relaxed">
          {ru ? "Вы не вошли в HiMeet: черновик сохранится в этом браузере, а «Опубликовать сейчас» попросит войти. Войдите через кошелёк в шапке сайта." : "You are not signed in to HiMeet: the draft stays in this browser, and “Publish now” will ask you to sign in. Use the wallet button in the site header."}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void publishNow()} disabled={publishing || !canSubmit} className="btn btn-primary rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm disabled:opacity-60">
          {publishing ? (ru ? "Публикуем…" : "Publishing…") : (ru ? "Опубликовать сейчас" : "Publish now")}
        </button>
        <button type="button" onClick={onSchedule} disabled={publishing || !canSubmit} className="btn btn-ghost rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-60">
          📅 {ru ? "Запланировать в Еженедельник" : "Schedule in the Week planner"}
        </button>
        {!canSubmit && <span className="text-[11px] opacity-60">{ru ? "Добавьте медиафайл, заголовок или описание" : "Add a media file, title or description"}</span>}
        {onOpenPlanner && (
          <button type="button" onClick={onOpenPlanner} className="ml-auto text-xs font-semibold text-violet-600 underline-offset-2 hover:underline">
            {ru ? "Открыть еженедельник →" : "Open the week planner →"}
          </button>
        )}
      </div>
    </section>
  );
}
