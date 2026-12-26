"use client";
// Вкладка «ИИ» в Блогер-студии: описание, хештеги, заголовки, идеи, сценарий и хук.
// Бесплатно и без ключа: ИИ HiMeet → бесплатный внешний ИИ → офлайн-помощник. Можно подключить свой OpenAI-совместимый ИИ.
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { clipLength, type VideoProject } from "./types";
import {
  AI_KINDS, aiLabels, contextOf, generateAi, loadAiSettings, saveAiSettings, testAiConnection, viaLabel,
  type AiKind, type AiProvider, type AiResult, type AiSettings,
} from "./ai";

type Patch = (p: Partial<VideoProject>) => void;

const INPUT = "w-full rounded-xl border bg-white/70 px-3 py-2.5 text-sm font-normal outline-none transition focus:border-violet-500 dark:bg-black/20";
const DEFAULT_SETTINGS: AiSettings = { provider: "free", baseUrl: "", model: "", apiKey: "" };

export default function AiPanel({ project, onPatch }: { project: VideoProject; onPatch: Patch }) {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const labels = aiLabels(ru);

  const [kind, setKind] = useState<AiKind>("caption");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AiResult | null>(null);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // настройки читаем после монтирования: на сервере localStorage нет
  useEffect(() => { setSettings(loadAiSettings()); }, []);
  useEffect(() => () => { abortRef.current?.abort(); }, []);

  const patchSettings = (p: Partial<AiSettings>) => {
    setSettings((cur) => {
      const next = { ...cur, ...p };
      saveAiSettings(next);
      return next;
    });
    setTestMsg(null);
  };

  const run = async () => {
    if (busy) return;
    setErr("");
    setBusy(true);
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const r = await generateAi(kind, contextOf({ ...project, duration: clipLength(project) }), { ru, token, signal: ac.signal, settings });
      setResult(r);
      setText(r.text);
    } catch {
      if (!ac.signal.aborted) setErr(ru ? "Не удалось сгенерировать текст. Попробуйте ещё раз." : "Could not generate the text. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const insert = () => {
    const add = text.trim();
    if (!add) return;
    const cur = project.caption.trim();
    const next = !cur ? add : kind === "hashtags" ? `${cur} ${add}` : `${cur}\n\n${add}`;
    onPatch({ caption: next.slice(0, 1500) });
    toast(ru ? "Текст добавлен в описание ролика." : "The text was added to the video caption.", "ok");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text.trim());
      toast(ru ? "Скопировано." : "Copied.", "ok");
    } catch {
      toast(ru ? "Браузер не дал доступ к буферу обмена — выделите текст и скопируйте вручную." : "The browser blocked the clipboard — select the text and copy it manually.", "err");
    }
  };

  const checkConnection = async () => {
    setTesting(true);
    setTestMsg(null);
    const r = await testAiConnection(settings, ru);
    setTesting(false);
    setTestMsg(r.ok ? { ok: true, text: ru ? "Связь есть — ИИ отвечает." : "Connected — the AI answers." } : { ok: false, text: r.error });
  };

  const provider: { id: AiProvider; t: string; d: string }[] = [
    { id: "free", t: ru ? "Бесплатно, без ключа" : "Free, no key", d: ru ? "ИИ HiMeet, затем бесплатный внешний ИИ, затем офлайн-помощник." : "HiMeet AI, then a free external AI, then the offline helper." },
    { id: "custom", t: ru ? "Свой ИИ (OpenAI-совместимый)" : "Your own AI (OpenAI-compatible)", d: ru ? "OpenAI, OpenRouter, Groq, Ollama и другие. Ключ хранится только в этом браузере." : "OpenAI, OpenRouter, Groq, Ollama and others. The key stays in this browser only." },
    { id: "local", t: ru ? "Офлайн-помощник" : "Offline helper", d: ru ? "Шаблоны без интернета и ключей — работает всегда." : "Templates without internet or keys — always works." },
  ];

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold">✨ {ru ? "ИИ-помощник для ролика" : "AI helper for your video"}</p>
        <p className="mt-1 text-xs opacity-70">
          {ru
            ? "Соберёт описание, хештеги, заголовки, идеи, сценарий и первые 3 секунды по названию и черновику описания. Бесплатно и без ключа."
            : "Writes a caption, hashtags, titles, ideas, a script and the first 3 seconds from your title and caption draft. Free and no key needed."}
        </p>
      </div>

      <div role="group" aria-label={ru ? "Что сгенерировать" : "What to generate"} className="flex flex-wrap gap-1.5">
        {AI_KINDS.map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setErr(""); }}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${kind === k ? "bg-violet-700 text-white" : "bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15"}`}>
            {labels[k]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void run()} disabled={busy} className="btn btn-primary" aria-busy={busy}>
          {busy ? (ru ? "Генерируем…" : "Generating…") : text ? `↻ ${ru ? "Ещё вариант" : "Another variant"}` : `✨ ${ru ? "Сгенерировать" : "Generate"}`}
        </button>
        {result && <span className="rounded-full bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-700 dark:text-violet-300">{viaLabel(result.via, ru)}</span>}
      </div>

      {err && <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{err}</p>}
      {busy && <p role="status" className="text-xs opacity-70">{ru ? "ИИ пишет текст — обычно это 3–15 секунд. Можно продолжать работать в других вкладках." : "The AI is writing — usually 3–15 seconds. You can keep working in other tabs."}</p>}
      {result?.note && <p role="status" className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs">{result.note}</p>}

      {text && (
        <>
          <label className="block text-xs font-semibold opacity-70">
            {ru ? "Результат — можно поправить перед вставкой" : "Result — edit it before inserting"}
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} maxLength={2000} className={`${INPUT} mt-1 resize-y`} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={insert} className="btn btn-primary px-3 py-2 text-xs">＋ {ru ? "Добавить в описание" : "Add to caption"}</button>
            <button type="button" onClick={() => void copy()} className="btn btn-ghost px-3 py-2 text-xs">📋 {ru ? "Скопировать" : "Copy"}</button>
          </div>
        </>
      )}

      <details className="rounded-xl border p-3" open={showSettings} onToggle={(e) => setShowSettings((e.currentTarget as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer text-sm font-semibold">{ru ? "Какой ИИ использовать" : "Which AI to use"}</summary>
        <div className="mt-3 space-y-2" role="radiogroup" aria-label={ru ? "Источник ИИ" : "AI source"}>
          {provider.map((p) => (
            <label key={p.id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${settings.provider === p.id ? "border-violet-500 bg-violet-500/5" : ""}`}>
              <input type="radio" name="studio-ai-provider" checked={settings.provider === p.id} onChange={() => patchSettings({ provider: p.id })} className="mt-0.5" />
              <span>
                <span className="block text-sm font-semibold">{p.t}</span>
                <span className="block text-xs opacity-70">{p.d}</span>
              </span>
            </label>
          ))}
        </div>

        {settings.provider === "custom" && (
          <div className="mt-3 space-y-3 rounded-xl bg-black/5 p-3 dark:bg-white/5">
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Адрес API (base URL)" : "API base URL"}
              <input value={settings.baseUrl} onChange={(e) => patchSettings({ baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" inputMode="url" autoComplete="off" spellCheck={false} className={`${INPUT} mt-1`} />
            </label>
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Модель" : "Model"}
              <input value={settings.model} onChange={(e) => patchSettings({ model: e.target.value })} placeholder="gpt-4o-mini" autoComplete="off" spellCheck={false} className={`${INPUT} mt-1`} />
            </label>
            <label className="block text-xs font-semibold opacity-70">
              {ru ? "Ключ API (если нужен)" : "API key (if required)"}
              <input type="password" value={settings.apiKey} onChange={(e) => patchSettings({ apiKey: e.target.value })} placeholder={ru ? "необязательно" : "optional"} autoComplete="off" className={`${INPUT} mt-1`} />
            </label>
            <p className="text-xs opacity-65">
              {ru ? "Ключ хранится только в этом браузере и уходит напрямую выбранному провайдеру. Если поле пустое — используется адрес и модель из настроек ниже." : "The key is kept in this browser only and goes straight to the chosen provider."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void checkConnection()} disabled={testing} className="btn btn-ghost px-3 py-2 text-xs">{testing ? (ru ? "Проверяем…" : "Testing…") : ru ? "Проверить связь" : "Test connection"}</button>
              {testMsg && <span role="status" className={`text-xs font-semibold ${testMsg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-red-700 dark:text-red-300"}`}>{testMsg.text}</span>}
            </div>
          </div>
        )}

        {settings.provider === "free" && (
          <p className="mt-3 text-xs opacity-70">
            {ru
              ? "Если ИИ HiMeet или бесплатный внешний ИИ занят (у бесплатного лимит примерно раз в 45 секунд), текст соберёт офлайн-помощник — с пометкой об источнике. Ничего настраивать не нужно."
              : "If HiMeet AI or the free external AI is busy (free tier allows about one reply every 45 seconds), the offline helper writes the text and labels the source. Nothing to set up."}
          </p>
        )}
      </details>
    </div>
  );
}
