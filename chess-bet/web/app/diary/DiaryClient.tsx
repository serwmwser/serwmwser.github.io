"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { tokenFor } from "@/lib/social";
import { API_URL } from "@/lib/config";
import ru from "@/lib/diary/i18n/ru.json";
import en from "@/lib/diary/i18n/en.json";

type Category = { key: string; title: string; icon: string; color: string; privacy: string; enabled: number };
type Entry = { id: string; type: string; title: string; body_md: string; category_key: string; updated_at: number };
const dictionaries = { ru, en } as const;

export default function DiaryClient() {
  const account = useActiveAccount();
  const { lang } = useApp();
  const ruMode = lang === "ru";
  const t = ruMode ? dictionaries.ru : dictionaries.en;
  const token = tokenFor(account?.address);
  const [categories, setCategories] = useState<Category[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("misc");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const headers = useMemo<HeadersInit>(() => {
    const [wallet, bearer] = token.split("|");
    const value: Record<string, string> = { "content-type": "application/json" };
    if (bearer) {
      value.authorization = `Bearer ${bearer}`;
      value["x-wallet"] = wallet;
    }
    return value;
  }, [token]);

  const load = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      const [c, e] = await Promise.all([
        fetch(`${API_URL}/api/diary/categories`, { headers, cache: "no-store" }).then(r => r.json()),
        fetch(`${API_URL}/api/diary/entries`, { headers, cache: "no-store" }).then(r => r.json()),
      ]);
      if (!c.ok || !e.ok) throw new Error(c.error || e.error || "load_failed");
      setCategories(c.categories || []);
      setEntries(e.entries || []);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [headers, token]);

  useEffect(() => { void load(); }, [load]);

  async function createNote() {
    if (!token || (!title.trim() && !body.trim()) || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/diary/entries`, {
        method: "POST", headers,
        body: JSON.stringify({ type: "note", title, body_md: body, category_key: category, lang: ruMode ? "ru" : "en", tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || "save_failed");
      setTitle("");
      setBody("");
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
      <header className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-[.18em] text-emerald-600">HiMeet</p>
        <h1 className="mt-2 text-3xl font-bold">{t.title}</h1>
        <p className="mt-2 max-w-2xl text-sm opacity-70">{t.subtitle}</p>
      </header>

      {!token ? (
        <section className="rounded-2xl border p-6">
          <h2 className="text-lg font-semibold">{t.signIn}</h2>
          <p className="mt-2 text-sm opacity-70">{t.signInHint}</p>
        </section>
      ) : (
        <>
          <section className="mb-7 rounded-2xl border p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold">{t.quickNote}</h2>
            <input value={title} onChange={e => setTitle(e.target.value)} maxLength={240} placeholder={t.noteTitle} className="mb-3 w-full rounded-xl border bg-transparent px-3 py-3" />
            <textarea value={body} onChange={e => setBody(e.target.value)} maxLength={40000} rows={4} placeholder={t.noteBody} className="mb-3 w-full rounded-xl border bg-transparent px-3 py-3" />
            <div className="flex flex-wrap items-center gap-3">
              <select value={category} onChange={e => setCategory(e.target.value)} className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-3">
                {categories.map(c => <option key={c.key} value={c.key}>{t.spheres[c.key as keyof typeof t.spheres] || c.title}</option>)}
              </select>
              <button onClick={createNote} disabled={busy || (!title.trim() && !body.trim())} className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white disabled:opacity-50">{busy ? t.saving : t.save}</button>
            </div>
          </section>

          <section className="mb-7">
            <h2 className="mb-3 text-xl font-semibold">{t.spheresTitle}</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {categories.filter(c => c.enabled).map(c => (
                <button key={c.key} onClick={() => setCategory(c.key)} className={`flex min-w-0 items-center gap-3 rounded-xl border p-3 text-left ${category === c.key ? "border-emerald-500 bg-emerald-500/10" : ""}`}>
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="truncate text-sm font-medium">{t.spheres[c.key as keyof typeof t.spheres] || c.title}</span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-semibold">{t.recentNotes}</h2>
            {entries.length === 0 ? <p className="rounded-xl border p-5 text-sm opacity-70">{t.empty}</p> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {entries.map(entry => (
                  <article key={entry.id} className="rounded-xl border p-4">
                    <div className="mb-2 text-xs uppercase tracking-wide opacity-60">{t.spheres[entry.category_key as keyof typeof t.spheres] || entry.category_key}</div>
                    <h3 className="font-semibold">{entry.title || t.untitled}</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm opacity-75">{entry.body_md}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {error && <p role="alert" className="mt-5 rounded-xl border border-red-500/40 p-3 text-sm text-red-600">{t.error}: {error}</p>}
    </main>
  );
}
