"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";

interface NewsItem {
  id: string;
  title: string;
  description?: string;
  url?: string;
  source?: string;
  publishedAt?: string;
  imageUrl?: string;
}

interface NewsResponse {
  ok: boolean;
  items: NewsItem[];
  sourceUpdatedAt?: number | null;
  stale?: boolean;
  partial?: boolean;
}

interface SavedNewsResponse {
  savedAt: number;
  response: NewsResponse;
}

interface WorldNewsBlockProps {
  lang?: string;
  limit?: number;
}

const NEWS_CACHE_PREFIX = "himeet-world-news-v1:";
const NEWS_CACHE_MAX_AGE = 72 * 60 * 60 * 1000;
const FUTURE_NEWS_TOLERANCE = 10 * 60 * 1000;

function isFresh(item: NewsItem, now = Date.now()): boolean {
  const published = Date.parse(item.publishedAt || "");
  return Number.isFinite(published)
    && published <= now + FUTURE_NEWS_TOLERANCE
    && now - published <= NEWS_CACHE_MAX_AGE;
}

function readSavedNews(key: string): NewsResponse | null {
  try {
    const raw = localStorage.getItem(NEWS_CACHE_PREFIX + key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedNewsResponse;
    if (
      !saved
      || !Number.isFinite(saved.savedAt)
      || Date.now() - saved.savedAt > NEWS_CACHE_MAX_AGE
      || !saved.response?.ok
      || !Array.isArray(saved.response.items)
    ) {
      localStorage.removeItem(NEWS_CACHE_PREFIX + key);
      return null;
    }
    const items = saved.response.items.filter((item) => isFresh(item));
    return items.length ? { ...saved.response, items } : null;
  } catch {
    return null;
  }
}

function saveNews(key: string, response: NewsResponse): void {
  try {
    const value: SavedNewsResponse = { savedAt: Date.now(), response };
    localStorage.setItem(NEWS_CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable or full; live news still works.
  }
}

function formatDate(iso: string | undefined, lang: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return date.toLocaleString(lang || "en", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return date.toLocaleString("en", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
}

export default function WorldNewsBlock({
  lang = "ru",
  limit = 10,
}: WorldNewsBlockProps) {
  const [news, setNews] = useState<NewsResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [offline, setOffline] = useState(false);
  const [reload, setReload] = useState(0);
  const safeLimit = Math.max(1, Math.min(10, Math.floor(limit) || 10));

  useEffect(() => {
    let active = true;
    const cacheKey = lang || "en";
    const saved = readSavedNews(cacheKey);

    if (saved) {
      setNews({ ...saved, items: saved.items.slice(0, safeLimit) });
      setStatus("ok");
    } else {
      setNews(null);
      setStatus("loading");
    }

    const loadNews = async () => {
      const fallback = readSavedNews(cacheKey) || saved;
      if (!navigator.onLine) {
        setOffline(true);
        if (fallback) {
          setNews({ ...fallback, items: fallback.items.slice(0, safeLimit) });
          setStatus("ok");
        } else {
          setStatus("error");
        }
        return;
      }

      setOffline(false);
      if (!fallback) setStatus("loading");

      try {
        const response = await fetch(
          `${API_URL.replace(/\/+$/, "")}/api/world-news?${new URLSearchParams({ lang: lang || "en" }).toString()}`,
          {
            cache: "no-store",
            headers: { Accept: "application/json", "Cache-Control": "no-cache" },
          },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json() as NewsResponse;
        if (!active) return;

        const freshItems = Array.isArray(data.items)
          ? data.items.filter((item) => isFresh(item)).slice(0, safeLimit)
          : [];

        if (data.ok && freshItems.length) {
          const next = { ...data, items: freshItems };
          setNews(next);
          setStatus("ok");
          saveNews(cacheKey, next);
        } else if (fallback?.items.length) {
          const next = { ...fallback, items: fallback.items.slice(0, safeLimit), stale: true };
          setNews(next);
          setStatus("ok");
        } else {
          setNews({ ...data, items: freshItems });
          setStatus("error");
        }
      } catch {
        if (!active) return;
        const latestSaved = readSavedNews(cacheKey) || fallback;
        setOffline(!navigator.onLine);
        if (latestSaved?.items.length) {
          setNews({ ...latestSaved, items: latestSaved.items.slice(0, safeLimit) });
          setStatus("ok");
        } else {
          setStatus((current) => current === "ok" ? "ok" : "error");
        }
      }
    };

    const handleOnline = () => {
      setOffline(false);
      void loadNews();
    };
    const handleOffline = () => {
      setOffline(true);
      const latestSaved = readSavedNews(cacheKey) || saved;
      if (latestSaved?.items.length) {
        setNews({ ...latestSaved, items: latestSaved.items.slice(0, safeLimit) });
        setStatus("ok");
      } else {
        setStatus((current) => current === "ok" ? "ok" : "error");
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void loadNews();

    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [lang, safeLimit, reload]);

  const refreshNews = () => {
    setReload((value) => value + 1);
  };

  if (status === "loading" && !news?.items.length) {
    return (
      <section
        id="hm-world-news"
        className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5"
        aria-busy="true"
        aria-label={lang === "ru" ? "Новости мира" : "World news"}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            {lang === "ru" ? "🌍 Новости мира" : "🌍 World news"}
          </h2>
          <span className="text-xs text-slate-500">{lang === "ru" ? "Загрузка…" : "Loading…"}</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: Math.min(safeLimit, 4) }).map((_, index) => (
            <div key={index} className="animate-pulse rounded-xl border border-slate-200 p-4 dark:border-white/10">
              <div className="mb-3 h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="mb-2 h-4 w-full rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (status === "error" || !news?.items.length) {
    return (
      <section
        id="hm-world-news"
        className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5"
        aria-label={lang === "ru" ? "Новости мира" : "World news"}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            {lang === "ru" ? "🌍 Новости мира" : "🌍 World news"}
          </h2>
          <button type="button" onClick={refreshNews} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-violet-900/30">
            {lang === "ru" ? "↻ Обновить" : "↻ Retry"}
          </button>
        </div>
        <div className="rounded-xl bg-amber-50/80 px-4 py-6 text-center dark:bg-amber-900/20">
          <p className="font-semibold text-amber-800 dark:text-amber-300">
            {lang === "ru" ? "Новости временно недоступны" : "News is temporarily unavailable"}
          </p>
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
            {lang === "ru" ? "Попробуйте обновить ленту через минуту." : "Please try refreshing in a minute."}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      id="hm-world-news"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5"
      aria-label={lang === "ru" ? "Новости мира" : "World news"}
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet World · Live</p>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            {lang === "ru" ? "🌍 Новости мира" : "🌍 World news"}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={refreshNews} className="rounded-lg border border-violet-300/60 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-200">
            {lang === "ru" ? "↻ Обновить" : "↻ Refresh"}
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {offline
              ? (lang === "ru" ? "Сохранено · офлайн" : "Saved · offline")
              : news.sourceUpdatedAt
                ? (lang === "ru" ? "Обновлено " : "Updated ") + new Date(news.sourceUpdatedAt).toLocaleTimeString(lang || "en", { hour: "2-digit", minute: "2-digit" })
                : ""}
          </span>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {news.items.slice(0, safeLimit).map((item, index) => (
          <article key={item.id || item.url || index} className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-violet-200/70 bg-white/95 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-slate-950/40">
            {item.imageUrl ? (
              <div className="h-32 overflow-hidden bg-slate-100 dark:bg-slate-800">
                <img src={item.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
              </div>
            ) : null}
            <div className="flex flex-1 flex-col p-3">
              <Link
                href={`/news/?${new URLSearchParams({ id: item.id }).toString()}`}
                className="line-clamp-3 text-sm font-bold leading-snug text-slate-900 hover:text-violet-700 hover:underline dark:text-white dark:hover:text-violet-300"
              >
                {item.title}
              </Link>
              {item.description ? (
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.description}</p>
              ) : null}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
                {item.source ? <span className="font-semibold">{item.source}</span> : null}
                {item.source && item.publishedAt ? <span aria-hidden="true">·</span> : null}
                {item.publishedAt ? <time dateTime={item.publishedAt}>{formatDate(item.publishedAt, lang)}</time> : null}
              </div>
              {item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex w-fit text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300">
                  {lang === "ru" ? "Оригинал ↗" : "Original source ↗"}
                </a>
              ) : null}
            </div>
          </article>
        ))}
      </div>
      {(offline || news.stale || news.partial) ? (
        <p className="mt-3 text-[11px] text-amber-700 dark:text-amber-300">
          {offline
            ? (lang === "ru" ? "Показаны сохранённые новости. Проверьте подключение к интернету." : "Showing saved headlines. Check your internet connection.")
            : (lang === "ru" ? "Некоторые источники обновляются с задержкой." : "Some sources are updating with a delay.")}
        </p>
      ) : null}
    </section>
  );
}
