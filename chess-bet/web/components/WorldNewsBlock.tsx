"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";

interface NewsItem {
  id: string;
  title: string;
  description?: string;
  url: string;
  source?: string;
  publishedAt: string;
}

interface NewsResponse {
  ok: boolean;
  items: NewsItem[];
  sourceUpdatedAt?: number | null;
  stale?: boolean;
  partial?: boolean;
}

interface WorldNewsBlockProps {
  lang?: string;
  limit?: number;
}

function formatDate(value: string, language: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return date.toLocaleString(language, {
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

function isNewsItem(value: unknown): value is NewsItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<NewsItem>;
  return typeof item.id === "string" &&
    item.id.length > 0 &&
    typeof item.title === "string" &&
    item.title.trim().length > 0 &&
    typeof item.url === "string" &&
    /^https?:\/\//i.test(item.url) &&
    typeof item.publishedAt === "string" &&
    Number.isFinite(Date.parse(item.publishedAt));
}

export default function WorldNewsBlock({
  lang = "ru",
  limit = 10,
}: WorldNewsBlockProps) {
  const language = (lang || "en").toLowerCase().slice(0, 2);
  const isRussian = language === "ru";
  const safeLimit = Math.max(1, Math.min(10, Math.floor(limit) || 10));
  const [items, setItems] = useState<NewsItem[]>([]);
  const [stale, setStale] = useState(false);
  const [partial, setPartial] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load(): Promise<void> {
      setStatus("loading");
      setError("");

      try {
        const baseUrl = API_URL.replace(/\/+$/, "");
        const query = new URLSearchParams({ lang: language });
        const response = await fetch(`${baseUrl}/api/world-news?${query.toString()}`, {
          method: "GET",
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload = await response.json() as Partial<NewsResponse>;
        if (payload.ok !== true || !Array.isArray(payload.items)) {
          throw new Error("Invalid news API response");
        }

        const nextItems = payload.items.filter(isNewsItem).slice(0, safeLimit);
        if (!nextItems.length) {
          throw new Error(isRussian ? "Новости пока недоступны." : "No news available.");
        }

        if (!active) return;
        setItems(nextItems);
        setStale(payload.stale === true);
        setPartial(payload.partial === true);
        setUpdatedAt(typeof payload.sourceUpdatedAt === "number" ? payload.sourceUpdatedAt : null);
        setStatus("ready");
      } catch (caught) {
        if (!active || (caught instanceof Error && caught.name === "AbortError")) return;
        setError(caught instanceof Error ? caught.message : String(caught));
        setStatus("error");
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [language, safeLimit, reload, isRussian]);

  const title = isRussian ? "🌍 Новости мира" : "🌍 World news";
  const refreshLabel = isRussian ? "↻ Обновить" : "↻ Refresh";

  return (
    <section
      id="hm-world-news"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5"
      aria-label={title}
      aria-busy={status === "loading"}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-black text-slate-900 dark:text-white">{title}</h2>
        <div className="flex items-center gap-3">
          {updatedAt ? (
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {(isRussian ? "Обновлено " : "Updated ") +
                new Date(updatedAt).toLocaleTimeString(language, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            disabled={status === "loading"}
            className="rounded-lg border border-violet-300/60 px-3 py-1.5 text-xs font-semibold text-violet-700 disabled:opacity-50 dark:text-violet-200"
          >
            {refreshLabel}
          </button>
        </div>
      </div>

      {status === "loading" ? (
        <p className="py-6 text-center text-sm text-slate-500">
          {isRussian ? "Загрузка новостей…" : "Loading news…"}
        </p>
      ) : null}

      {status === "error" ? (
        <div className="rounded-xl bg-amber-50 px-4 py-6 text-center dark:bg-amber-900/20">
          <p className="font-semibold text-amber-800 dark:text-amber-300">
            {isRussian ? "Не удалось загрузить новости" : "Could not load news"}
          </p>
          <p className="mt-2 break-words text-sm text-amber-700 dark:text-amber-400">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
          >
            {refreshLabel}
          </button>
        </div>
      ) : null}

      {status === "ready" ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex min-w-0 flex-col rounded-xl border border-violet-200/70 bg-white/95 p-4 dark:border-white/10 dark:bg-slate-950/40"
              >
                <Link
                  href={"/news/?" + new URLSearchParams({ id: item.id }).toString()}
                  className="text-sm font-bold leading-snug text-slate-900 hover:text-violet-700 hover:underline dark:text-white dark:hover:text-violet-300"
                >
                  {item.title}
                </Link>
                {item.description ? (
                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                ) : null}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
                  {item.source ? <span className="font-semibold">{item.source}</span> : null}
                  <time dateTime={item.publishedAt}>{formatDate(item.publishedAt, language)}</time>
                </div>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-fit text-xs font-semibold text-violet-700 hover:underline dark:text-violet-300"
                >
                  {isRussian ? "Оригинал ↗" : "Original source ↗"}
                </a>
              </article>
            ))}
          </div>
          {stale || partial ? (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
              {isRussian
                ? "Некоторые источники обновляются с задержкой."
                : "Some sources are updating with a delay."}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
