"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";

type NewsItem = { id: string; title: string; description: string; url: string; source: string; publishedAt: string };
type NewsResponse = { ok: boolean; items: NewsItem[] };

export default function NewsArticleClient() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [item, setItem] = useState<NewsItem | null>(null);
  const [status, setStatus] = useState<"loading" | "missing" | "error">("loading");
  const [hasId, setHasId] = useState(false);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) { setHasId(false); return; }
    setHasId(true);
    const query = new URLSearchParams({ lang: lang || "en" });
    const city = params.get("city")?.trim();
    const country = params.get("country")?.trim();
    const countryName = params.get("countryName")?.trim();
    if (city && country) {
      query.set("city", city);
      query.set("country", country);
      if (countryName) query.set("countryName", countryName);
    }
    const load = async () => {
      try {
        const response = await fetch(`${API_URL.replace(/\/+$/, "")}/api/world-news?${query.toString()}`, { cache: "no-store" });
        if (!response.ok) throw new Error("News unavailable");
        const data = await response.json() as NewsResponse;
        if (!active) return;
        const found = data.items?.find((story) => story.id === id);
        if (found) { setItem(found); setStatus("loading"); return; }
        // Local feeds are refreshed independently of the global RSS cache.
        // If a local result has expired, retry the global feed before showing "not found".
        if (city && country) {
          const fallback = await fetch(`${API_URL.replace(/\/+$/, "")}/api/world-news?${new URLSearchParams({ lang: lang || "en" }).toString()}`, { cache: "no-store" });
          if (!fallback.ok) throw new Error("News unavailable");
          const fallbackData = await fallback.json() as NewsResponse;
          if (!active) return;
          const globalMatch = fallbackData.items?.find((story) => story.id === id);
          if (globalMatch) { setItem(globalMatch); setStatus("loading"); return; }
        }
        setStatus("missing");
      } catch {
        if (active) setStatus("error");
      }
    };
    void load();
    return () => { active = false; };
  }, [lang]);

  if (!hasId) return null;

  return (
    <main className="mx-auto min-h-[65vh] w-full max-w-4xl px-3 py-8 sm:px-5">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">← {ru ? "Все новости HiMeet" : "Back to HiMeet World"}</Link>
      <article className="mt-5 rounded-3xl border border-violet-200/70 bg-white/90 p-5 shadow-xl shadow-violet-950/5 dark:border-white/10 dark:bg-slate-900/80 sm:p-8">
        {item ? <>
          <div className="text-xs font-bold uppercase tracking-[.15em] text-violet-600 dark:text-violet-300">HiMeet World · {item.source}</div>
          <h1 className="mt-3 text-2xl font-black leading-tight text-slate-950 dark:text-white sm:text-4xl">{item.title}</h1>
          {item.publishedAt && <time dateTime={item.publishedAt} className="mt-3 block text-xs text-slate-500 dark:text-slate-400">{new Date(item.publishedAt).toLocaleString(lang || "en")}</time>}
          {item.description && <p className="mt-6 whitespace-pre-line text-base leading-7 text-slate-700 dark:text-slate-200">{item.description}</p>}
          <div className="mt-8 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-4 dark:border-violet-300/15 dark:bg-violet-400/10">
            <h2 className="font-extrabold text-slate-900 dark:text-white">{ru ? "Обсудим это в HiMeet?" : "Join the conversation on HiMeet"}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{ru ? "Знакомьтесь, общайтесь и обсуждайте события с людьми из разных стран." : "Meet people, chat and discuss current events with people around the world."}</p>
            <a href="/#hm-world-services" className="btn btn-primary mt-3">{ru ? "Присоединиться к HiMeet" : "Join HiMeet"} →</a>
          </div>
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/5">{ru ? "Читать оригинал на сайте источника ↗" : "Read the original at the source ↗"}</a>
        </> : <div className="py-12 text-center">
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">{status === "error" ? (ru ? "Новости временно недоступны" : "News temporarily unavailable") : status === "missing" ? (ru ? "Новость не найдена" : "Story not found") : (ru ? "Загружаем новость…" : "Loading story…")}</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{ru ? "Вернитесь в HiMeet World и выберите актуальную новость." : "Return to HiMeet World and choose a current story."}</p>
          <Link href="/" className="btn btn-primary mt-5">{ru ? "К новостям" : "Back to news"}</Link>
        </div>}
      </article>
    </main>
  );
}
