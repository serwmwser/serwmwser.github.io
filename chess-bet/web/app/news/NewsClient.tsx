"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/ctx";
import { startPageTranslate } from "@/lib/pageTranslate";
import { useRef } from "react";

type Article = {
  url: string;
  title: string;
  seendate?: string;
  domain?: string;
  language?: string;
  sourcecountry?: string;
  socialimage?: string;
};

type Topic = { id: string; ru: string; en: string; query: string };
const TOPICS: Topic[] = [
  { id: "world", ru: "Мир", en: "World", query: "world" },
  { id: "technology", ru: "Технологии", en: "Technology", query: "technology" },
  { id: "ai", ru: "Искусственный интеллект", en: "Artificial intelligence", query: '"artificial intelligence"' },
  { id: "web3", ru: "Web3 и крипто", en: "Web3 & Crypto", query: "(blockchain OR cryptocurrency OR Web3)" },
  { id: "business", ru: "Бизнес и экономика", en: "Business & Economy", query: "business OR economy" },
  { id: "science", ru: "Наука", en: "Science", query: "science" },
  { id: "sports", ru: "Спорт", en: "Sports", query: "sports" },
  { id: "culture", ru: "Культура", en: "Culture", query: "culture" },
];

const COUNTRIES = [
  ["", "Весь мир", "Worldwide"], ["US", "США", "United States"], ["GB", "Великобритания", "United Kingdom"],
  ["DE", "Германия", "Germany"], ["FR", "Франция", "France"], ["NL", "Нидерланды", "Netherlands"],
  ["IN", "Индия", "India"], ["BR", "Бразилия", "Brazil"], ["JP", "Япония", "Japan"],
  ["TR", "Турция", "Türkiye"], ["UA", "Украина", "Ukraine"], ["RU", "Россия", "Russia"],
] as const;

const FAV_KEY = "hm_news_favorites_v1";
const HISTORY_KEY = "hm_news_history_v1";

function readList(key: string): string[] {
  try { const v = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; }
  catch { return []; }
}
function readFavorites(): Article[] {
  try {
    const value = JSON.parse(localStorage.getItem(FAV_KEY) || "[]") as unknown[];
    return value.filter((x): x is Article => !!x && typeof x === "object" && typeof (x as Article).url === "string" && typeof (x as Article).title === "string");
  } catch { return []; }
}
function formatDate(value: string | undefined, locale: string) {
  if (!value) return "";
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})/.exec(value);
  if (!m) return value;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(d);
}
function host(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return "Publisher"; }
}

export default function NewsClient() {
  const { lang } = useApp();
  const titlesRef = useRef<HTMLDivElement>(null);
  const ru = lang === "ru";
  const locale = lang === "zh" ? "zh-CN" : lang === "ja" ? "ja-JP" : lang === "ko" ? "ko-KR" : lang === "ar" ? "ar" : lang;
  const [topic, setTopic] = useState("world");
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [articles, setArticles] = useState<Article[]>([]);
  const [favorites, setFavorites] = useState<Article[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  useEffect(() => {
    setFavorites(readFavorites());
    setHistory(readList(HISTORY_KEY));
  }, []);

  const activeTopic = useMemo(() => TOPICS.find((x) => x.id === topic) || TOPICS[0], [topic]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = [submitted.trim() || activeTopic.query, country ? "sourcecountry:" + country : ""].filter(Boolean).join(" ");
      const params = new URLSearchParams({
        query: q, mode: "ArtList", format: "json", maxrecords: "50",
        timespan: "3d", sort: "DateDesc",
      });
      const response = await fetch("https://api.gdeltproject.org/api/v2/doc/doc?" + params.toString(), { cache: "no-store" });
      if (!response.ok) throw new Error("provider_" + response.status);
      const data = await response.json() as { articles?: Article[] };
      const unique = new Map<string, Article>();
      for (const item of Array.isArray(data.articles) ? data.articles : []) {
        if (item?.url && item?.title && /^https?:\/\//i.test(item.url)) unique.set(item.url, item);
      }
      setArticles([...unique.values()]);
      setUpdated(new Date().toISOString());
    } catch {
      setError(ru ? "Не удалось получить новости от источника. Проверьте соединение и попробуйте ещё раз." : "The news provider could not be reached. Check your connection and try again.");
      setArticles([]);
    } finally { setLoading(false); }
  }, [activeTopic.query, country, submitted, ru]);

  useEffect(() => { void load(); }, [load]);

  // For English and Russian UI, translate external headlines only; other languages use the existing global page translator.
  useEffect(() => {
    if (lang !== "en" && lang !== "ru") return;
    return startPageTranslate(lang, () => titlesRef.current);
  }, [lang, articles]);

  function toggleFavorite(url: string) {
    setFavorites((old) => {
      const next = old.some((x) => x.url === url) ? old.filter((x) => x.url !== url) : [articles.find((x) => x.url === url), ...old].filter((x): x is Article => !!x).slice(0, 300);
      try { localStorage.setItem(FAV_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }
  function markRead(url: string) {
    setHistory((old) => {
      const next = [url, ...old.filter((x) => x !== url)].slice(0, 300);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }
  async function share(article: Article) {
    const payload = { title: article.title, text: article.title, url: article.url };
    try {
      if (navigator.share) await navigator.share(payload);
      else if (navigator.clipboard) await navigator.clipboard.writeText(article.url);
    } catch { /* sharing was cancelled or unavailable */ }
  }

  const visible = showFavorites ? favorites : articles;
  const favoriteUrls = new Set(favorites.map((x) => x.url));

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-3 py-6 sm:px-5">
      <section className="mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-800 p-6 text-white shadow-xl sm:p-9">
        <div className="mb-3 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold tracking-wide">🌍 HIMEET WORLD</div>
        <h1 className="mb-3 text-3xl font-black sm:text-4xl">{ru ? "Новости мира на твоём языке" : "World news in your language"}</h1>
        <p className="max-w-2xl text-sm leading-6 text-white/85 sm:text-base">
          {ru ? "Международные события, технологии, искусственный интеллект, Web3, бизнес, наука, спорт и культура. Читайте заголовки и переходите к оригинальным материалам издателей." : "Discover international events, technology, AI, Web3, business, science, sports and culture. Explore headlines and continue to original reports from publishers."}
        </p>
        <p className="mt-3 text-xs text-white/65">{ru ? "Лента обновляется из открытого новостного индекса GDELT. Полные статьи остаются на сайтах издателей." : "Headlines are discovered through the GDELT open news index. Full articles remain on publisher websites."}</p>
      </section>

      <section className="mb-5 rounded-2xl border border-black/10 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-slate-900">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setSubmitted(query); setShowFavorites(false); }}>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={ru ? "Поиск новостей по теме или ключевым словам" : "Search news by topic or keywords"} className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-transparent px-4 py-3 text-sm text-slate-900 outline-none focus:border-violet-500 dark:border-slate-700 dark:text-white" />
          <button type="submit" className="rounded-xl bg-violet-700 px-5 py-3 text-sm font-bold text-white hover:bg-violet-800">{ru ? "Найти новости" : "Search news"}</button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {TOPICS.map((item) => <button key={item.id} type="button" onClick={() => { setTopic(item.id); setSubmitted(""); setQuery(""); setShowFavorites(false); }} className={`rounded-full border px-3 py-2 text-xs font-semibold transition ${topic === item.id && !submitted ? "border-violet-700 bg-violet-700 text-white" : "border-slate-300 text-slate-700 hover:border-violet-500 dark:border-slate-700 dark:text-slate-200"}`}>{ru ? item.ru : item.en}</button>)}
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span>{ru ? "Страна источника" : "Source country"}</span>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="max-w-full rounded-lg border border-slate-300 bg-transparent px-2 py-2 dark:border-slate-700">
              {COUNTRIES.map(([code, r, e]) => <option key={code} value={code}>{ru ? r : e}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowFavorites(false)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${!showFavorites ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "border border-slate-300 dark:border-slate-700"}`}>{ru ? "Все новости" : "All news"}</button>
            <button type="button" onClick={() => setShowFavorites(true)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${showFavorites ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "border border-slate-300 dark:border-slate-700"}`}>★ {ru ? "Избранное" : "Saved"} ({favorites.length})</button>
          </div>
        </div>
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold">{showFavorites ? (ru ? "Избранные новости" : "Saved news") : submitted ? (ru ? "Результаты поиска" : "Search results") : (ru ? activeTopic.ru : activeTopic.en)}</h2>
        <button type="button" onClick={() => void load()} disabled={loading} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-50 dark:border-slate-700">{loading ? (ru ? "Обновление…" : "Refreshing…") : (ru ? "↻ Обновить" : "↻ Refresh")}</button>
      </div>

      {loading && <div className="rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">{ru ? "Загружаем международные новости…" : "Loading international news…"}</div>}
      {!loading && error && <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">{error}</div>}
      {!loading && !error && visible.length === 0 && <div className="rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500 dark:border-slate-800">{ru ? "Новостей пока нет. Измените тему или запрос." : "No stories found. Try another topic or search."}</div>}

      <div ref={titlesRef} className="grid gap-3 md:grid-cols-2">
        {visible.map((article) => (
          <article key={article.url} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span className="rounded-full bg-violet-100 px-2 py-1 font-bold text-violet-800 dark:bg-violet-950 dark:text-violet-200">{article.sourcecountry || article.language || "World"}</span>
              <span>{article.domain || host(article.url)}</span>
              {article.seendate && <time dateTime={article.seendate}>{formatDate(article.seendate, locale)}</time>}
              {history.includes(article.url) && <span className="text-emerald-700 dark:text-emerald-300">{ru ? "Вы открывали" : "Read"}</span>}
            </div>
            <div className="mb-4 flex-1"><h3 className="text-base font-bold leading-6 text-slate-900 dark:text-white">{article.title}</h3><details className="mt-2 text-xs text-slate-500"><summary className="cursor-pointer">{ru ? "Оригинальный заголовок" : "Original headline"}</summary><p data-notr className="mt-1">{article.title}</p></details></div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <a href={article.url} target="_blank" rel="noopener noreferrer" onClick={() => markRead(article.url)} className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">{ru ? "Открыть оригинал ↗" : "Read original ↗"}</a>
              <div className="flex items-center gap-3">
                <button type="button" aria-label={ru ? "Сохранить новость" : "Save story"} aria-pressed={favoriteUrls.has(article.url)} onClick={() => toggleFavorite(article.url)} className="text-sm font-semibold text-slate-600 hover:text-violet-700 dark:text-slate-300">{favoriteUrls.has(article.url) ? "★" : "☆"} {ru ? "Сохранить" : "Save"}</button>
                <button type="button" onClick={() => void share(article)} className="text-sm font-semibold text-slate-600 hover:text-violet-700 dark:text-slate-300">{ru ? "Поделиться" : "Share"}</button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <footer className="mt-7 rounded-2xl bg-slate-100 p-4 text-xs leading-5 text-slate-600 dark:bg-slate-900 dark:text-slate-400">
        {ru ? "Поставщик новостного индекса: GDELT Project. HiMeet показывает заголовки и ссылки на оригинальные публикации; права на материалы принадлежат издателям. Перевод страницы использует общий переводчик HiMeet, если он доступен для выбранного языка." : "News index provider: GDELT Project. HiMeet displays headlines and links to original reports; content rights remain with publishers. Page translation uses HiMeet's shared translation service when available for the selected language."}
        {" "}<a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer" className="font-semibold underline">GDELT Project</a>.
        {updated && <span className="block pt-1">{ru ? "Обновлено: " : "Updated: "}{new Date(updated).toLocaleTimeString(locale)}</span>}
      </footer>
    </main>
  );
}
