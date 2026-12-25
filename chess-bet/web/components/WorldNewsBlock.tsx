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

const CACHE_PREFIX = "himeet-world-news-v2:";
const MAX_CACHE_AGE = 72 * 60 * 60 * 1000;
const FUTURE_TOLERANCE = 10 * 60 * 1000;
const REQUEST_TIMEOUT = 15_000;

function isFresh(item: NewsItem, now = Date.now()): boolean {
  const published = Date.parse(item.publishedAt || "");
  return Number.isFinite(published) &&
    published <= now + FUTURE_TOLERANCE &&
    now - published <= MAX_CACHE_AGE;
}

function normalizeItems(value: unknown): NewsItem[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is NewsItem => {
    if (!item || typeof item !== "object") return false;
    const candidate = item as Partial<NewsItem>;
    return typeof candidate.title === "string" &&
      candidate.title.trim().length > 0 &&
      typeof candidate.publishedAt === "string" &&
      Number.isFinite(Date.parse(candidate.publishedAt)) &&
      (typeof candidate.url === "string" || typeof candidate.id === "string");
  }).map((item) => ({
    ...item,
    id: item.id || item.url || item.title,
    title: item.title.trim(),
  })).filter((item) => isFresh(item));
}

function readSavedNews(key: string): NewsResponse | null {
  try {
    const raw = window.localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedNewsResponse;
    if (!saved || !Number.isFinite(saved.savedAt) ||
      Date.now() - saved.savedAt > MAX_CACHE_AGE ||
      !saved.response?.ok || !Array.isArray(saved.response.items)) {
      window.localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    const items = normalizeItems(saved.response.items);
    return items.length ? { ...saved.response, items } : null;
  } catch {
    return null;
  }
}

function saveNews(key: string, response: NewsResponse): void {
  try {
    const value: SavedNewsResponse = { savedAt: Date.now(), response };
    window.localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(value));
  } catch {
    // Storage can be disabled or full; live loading must continue to work.
  }
}

function formatDate(iso: string | undefined, lang: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return date.toLocaleString(lang, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return date.toLocaleString("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  }
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error || "Unknown error");
}

export default function WorldNewsBlock({ lang = "ru", limit = 10 }: WorldNewsBlockProps) {
  const language = (lang || "en").toLowerCase().slice(0, 2);
  const safeLimit = Math.max(1, Math.min(10, Math.floor(limit) || 10));
  const [news, setNews] = useState<NewsResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    let timeoutId: number | null = null;
    const cacheKey = language;
    const saved = readSavedNews(cacheKey);

    if (saved) {
      setNews({ ...saved, items: saved.items.slice(0, safeLimit) });
      setStatus("ok");
    } else {
      setNews(null);
      setStatus("loading");
    }
    setError("");

    const loadNews = async () => {
      const fallback = readSavedNews(cacheKey) || saved;
      if (!navigator.onLine) {
        setOffline(true);
        if (fallback?.items.length) {
          setNews({ ...fallback, items: fallback.items.slice(0, safeLimit) });
          setStatus("ok");
        } else {
          setStatus("error");
          setError(language === "ru" ? "Нет подключения к интернету." : "No internet connection.");
        }
        return;
      }

      setOffline(false);
      if (!fallback) setStatus("loading");
      let lastError: unknown = new Error("No response from news API");

      for (let attempt = 0; attempt < 2; attempt++) {
        if (!active) return;
        controller = new AbortController();
        timeoutId = window.setTimeout(() => controller?.abort(), REQUEST_TIMEOUT);
        try {
          const endpoint = API_URL.replace(/\/+$/, "") + "/api/world-news?" +
            new URLSearchParams({ lang: language }).toString();
          const response = await fetch(endpoint, {
            method: "GET",
            cache: "no-store",
            credentials: "omit",
            headers: { Accept: "application/json", "Cache-Control": "no-cache" },
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("News API returned HTTP " + response.status);
          const payload = await response.json() as Partial<NewsResponse>;
          if (!active) return;
          const items = normalizeItems(payload.items);
          if (payload.ok !== true) throw new Error("News API response was not successful");
          if (!items.length) throw new Error("News API returned no fresh articles");

          const next: NewsResponse = {
            ok: true,
            items: items.slice(0, safeLimit),
            sourceUpdatedAt: typeof payload.sourceUpdatedAt === "number" ? payload.sourceUpdatedAt : null,
            stale: payload.stale === true,
            partial: payload.partial === true,
          };
          setNews(next);
          setStatus("ok");
          setError("");
          saveNews(cacheKey, next);
          return;
        } catch (caught) {
          lastError = caught;
          if (!active) return;
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          timeoutId = null;
          if (attempt === 0) await new Promise((resolve) => window.setTimeout(resolve, 700));
        } finally {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          timeoutId = null;
        }
      }

      if (!active) return;
      const latestSaved = readSavedNews(cacheKey) || fallback;
      setOffline(!navigator.onLine);
      if (latestSaved?.items.length) {
        setNews({ ...latestSaved, items: latestSaved.items.slice(0, safeLimit), stale: true });
        setStatus("ok");
        setError("");
      } else {
        setStatus("error");
        setError(errorText(lastError));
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
        setStatus("error");
        setError(language === "ru" ? "Нет подключения к интернету." : "No internet connection.");
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void loadNews();

    return () => {
      active = false;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller?.abort();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [language, safeLimit, reload]);

  const refreshNews = () => {
    setStatus((current) => current === "ok" ? "ok" : "loading");
    setReload((value) => value + 1);
  };

  const title = language === "ru" ? "🌍 Новости мира" : "🌍 World news";
  const refreshLabel = language === "ru" ? "↻ Обновить" : "↻ Refresh";

  if (status === "loading" && !news?.items.length) {
    return (
      <section id="hm-world-news" className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5" aria-busy="true" aria-label={title}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">{title}</h2>
          <span className="text-xs text-slate-500">{language === "ru" ? "Загрузка…" : "Loading…"}</span>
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
      <section id="hm-world-news" className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5" aria-label={title}>
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-xl font-black text-slate-900 dark:text-white">{title}</h2>
          <button type="button" onClick={refreshNews} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100 dark:text-violet-300 dark:hover:bg-violet-900/30">{refreshLabel}</button>
        </div>
        <div className="rounded-xl bg-amber-50/80 px-4 py-6 text-center dark:bg-amber-900/20">
          <p className="font-semibold text-amber-800 dark:text-amber-300">
            {language === "ru" ? "Не удалось загрузить новости" : "Could not load news"}
          </p>
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-400">
            {language === "ru" ? "Попробуйте обновить ленту. Если ошибка повторится, причина будет указана ниже." : "Please retry. If the problem continues, the reason is shown below."}
          </p>
          {error ? <p className="mt-2 break-words text-xs text-amber-700/80 dark:text-amber-300/80">{error}</p> : null}
        </div>
      </section>
    );
  }

  return (
    <section id="hm-world-news" className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5" aria-label={title}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet World · Live</p>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={refreshNews} className="rounded-lg border border-violet-300/60 px-3 py-1.5 text-xs font-semibold text-violet-700 dark:text-violet-200">{refreshLabel}</button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {offline
              ? (language === "ru" ? "Сохранено · офлайн" : "Saved · offline")
              : news.sourceUpdatedAt
                ? (language === "ru" ? "Обновлено " : "Updated ") + new Date(news.sourceUpdatedAt).toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" })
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
              <Link href={"/news/?" + new URLSearchParams({ id: item.id }).toString()} className="line-clamp-3 text-sm font-bold leading-snug text-slate-900 hover:text-violet-700 hover:underline dark:text-white dark:hover:text-violet-300">
                {item.title}
              </Link>
              {item.description ? <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.description}</p> : null}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
                {item.source ? <span className="font-semibold">{item.source}</span> : null}
                {item.source && item.publishedAt ? <span aria-hidden="true">·</span> : null}
                {item.publishedAt ? <time dateTime={item.publishedAt}>{formatDate(item.publishedAt, language)}</time> : null}
              </div>
              {item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex w-fit text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300">{language === "ru" ? "Оригинал ↗" : "Original source ↗"}</a> : null}
            </div>
          </article>
        ))}
      </div>
      {(offline || news.stale || news.partial) ? (
        <p className="mt-3 text-[11px] text-amber-700 dark:text-amber-300">
          {offline
            ? (language === "ru" ? "Показаны сохранённые новости. Проверьте подключение к интернету." : "Showing saved headlines. Check your internet connection.")
            : (language === "ru" ? "Некоторые источники обновляются с задержкой." : "Some sources are updating with a delay.")}
        </p>
      ) : null}
    </section>
  );
}
