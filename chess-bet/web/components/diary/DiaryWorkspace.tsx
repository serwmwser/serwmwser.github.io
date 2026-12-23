"use client";

import { useCallback, useEffect, useState } from "react";
import PageShell from "@/components/PageShell";
import LoginPrompt from "@/components/LoginPrompt";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { API_URL } from "@/lib/config";

type Entry = {
  id: string;
  type: "note" | "task" | "event" | "reminder";
  sphere: string;
  title: string;
  body: string;
  due_at: number | null;
  starts_at: number | null;
  ends_at: number | null;
  completed: number;
  created_at: number;
  updated_at: number;
  version: number;
};

const SPHERES = [
  ["health", "Здоровье", "Health"], ["sport", "Спорт", "Sport"],
  ["medicine", "Медицина", "Medicine"], ["travel", "Путешествия", "Travel"],
  ["rest", "Отдых", "Rest"], ["finance", "Финансы", "Finance"],
  ["gifts", "Подарки", "Gifts"], ["investments", "Инвестиции", "Investments"],
  ["work", "Работа", "Work"], ["hobbies", "Хобби", "Hobbies"],
  ["holidays", "Праздники", "Holidays"], ["other", "Прочее", "Other"],
] as const;

async function diaryRequest<T>(token: string, path: string, method = "GET", data?: unknown): Promise<T> {
  const [wallet, bearer] = token.split("|");
  const response = await fetch(API_URL + path, {
    method,
    cache: "no-store",
    headers: {
      ...(bearer ? { authorization: "Bearer " + bearer, "x-wallet": wallet } : {}),
      ...(data !== undefined ? { "content-type": "application/json" } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result = await response.json() as { ok: boolean; error?: string } & T;
  if (!response.ok || !result.ok) throw new Error(result.error || "diary_error");
  return result;
}

export default function DiaryWorkspace() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const social = useSocial();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sphere, setSphere] = useState("other");
  const [type, setType] = useState<Entry["type"]>("task");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!social.token) return;
    setLoading(true);
    setError("");
    try {
      const result = await diaryRequest<{ entries: Entry[] }>(social.token, "/api/diary/entries");
      setEntries(result.entries);
    } catch (e) {
      setError(e instanceof Error ? e.message : "diary_error");
    } finally {
      setLoading(false);
    }
  }, [social.token]);

  useEffect(() => { void load(); }, [load]);

  const addEntry = async () => {
    if (!title.trim() || !social.token || saving) return;
    setSaving(true);
    setError("");
    try {
      await diaryRequest<{ entry: Entry }>(social.token, "/api/diary/entries", "POST", {
        type, sphere, title: title.trim(), body,
      });
      setTitle("");
      setBody("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "diary_error");
    } finally {
      setSaving(false);
    }
  };

  const toggleDone = async (entry: Entry) => {
    if (!social.token) return;
    try {
      await diaryRequest<{ entry: Entry }>(social.token, "/api/diary/entries/" + encodeURIComponent(entry.id), "PATCH", {
        version: entry.version, completed: !entry.completed,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "diary_error");
    }
  };

  const removeEntry = async (entry: Entry) => {
    if (!social.token || !window.confirm(ru ? "Удалить запись?" : "Delete this entry?")) return;
    try {
      await diaryRequest(social.token, "/api/diary/entries/" + encodeURIComponent(entry.id), "DELETE");
      setEntries((items) => items.filter((item) => item.id !== entry.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "diary_error");
    }
  };

  const sphereName = (key: string) => {
    const item = SPHERES.find((x) => x[0] === key);
    return item ? (ru ? item[1] : item[2]) : key;
  };

  return (
    <PageShell
      title={ru ? "HiMeet Diary" : "HiMeet Diary"}
      intro={ru ? "Личное пространство для заметок, задач и планов по 12 сферам жизни." : "Your private space for notes, tasks and plans across 12 areas of life."}
    >
      {!social.signedIn ? (
        <LoginPrompt text={ru ? "Войдите в HiMeet, чтобы создавать и хранить личные записи." : "Sign in to HiMeet to create and store your private entries."} />
      ) : (
        <div className="space-y-5">
          <section className="card space-y-3">
            <h2 className="text-lg font-semibold">{ru ? "Новая запись" : "New entry"}</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block opacity-70">{ru ? "Тип" : "Type"}</span>
                <select className="w-full rounded-xl border border-black/10 bg-transparent p-3 dark:border-white/10" value={type} onChange={(e) => setType(e.target.value as Entry["type"])}>
                  <option value="task">{ru ? "Задача" : "Task"}</option>
                  <option value="note">{ru ? "Заметка" : "Note"}</option>
                  <option value="event">{ru ? "Событие" : "Event"}</option>
                  <option value="reminder">{ru ? "Напоминание" : "Reminder"}</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block opacity-70">{ru ? "Сфера жизни" : "Life area"}</span>
                <select className="w-full rounded-xl border border-black/10 bg-transparent p-3 dark:border-white/10" value={sphere} onChange={(e) => setSphere(e.target.value)}>
                  {SPHERES.map((item) => <option key={item[0]} value={item[0]}>{ru ? item[1] : item[2]}</option>)}
                </select>
              </label>
            </div>
            <input className="w-full rounded-xl border border-black/10 bg-transparent p-3 dark:border-white/10" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={ru ? "Название" : "Title"} />
            <textarea className="min-h-24 w-full rounded-xl border border-black/10 bg-transparent p-3 dark:border-white/10" value={body} onChange={(e) => setBody(e.target.value)} maxLength={20000} placeholder={ru ? "Подробности (необязательно)" : "Details (optional)"} />
            <button type="button" className="btn btn-primary" disabled={!title.trim() || saving} onClick={() => void addEntry()}>
              {saving ? "…" : ru ? "Сохранить" : "Save"}
            </button>
          </section>

          {error && <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm">{error === "feature_disabled" ? (ru ? "Ежедневник пока не включён на сервере." : "Diary is not enabled on the server yet.") : error}</p>}

          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">{ru ? "Мои записи" : "My entries"}</h2>
              <button type="button" className="btn btn-ghost !py-2" onClick={() => void load()}>{ru ? "Обновить" : "Refresh"}</button>
            </div>
            {loading ? <p className="py-6 text-center opacity-60">…</p> : entries.length === 0 ? (
              <p className="card text-center opacity-70">{ru ? "Записей пока нет." : "No entries yet."}</p>
            ) : entries.map((entry) => (
              <article key={entry.id} className="card flex items-start gap-3">
                {entry.type === "task" && <input aria-label={ru ? "Выполнено" : "Completed"} type="checkbox" checked={!!entry.completed} onChange={() => void toggleDone(entry)} className="mt-1 h-5 w-5" />}
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs opacity-65">
                    <span>{sphereName(entry.sphere)}</span><span>·</span><span>{entry.type}</span>
                  </div>
                  <h3 className={"font-semibold break-words " + (entry.completed ? "line-through opacity-60" : "")}>{entry.title}</h3>
                  {entry.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm opacity-75">{entry.body}</p>}
                </div>
                <button type="button" className="rounded-lg px-2 py-1 text-sm opacity-60 hover:opacity-100" onClick={() => void removeEntry(entry)} aria-label={ru ? "Удалить" : "Delete"}>✕</button>
              </article>
            ))}
          </section>
        </div>
      )}
    </PageShell>
  );
}
