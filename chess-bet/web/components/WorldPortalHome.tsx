"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";


type NewsItem = { id: string; title: string; description: string; url: string; source: string; publishedAt: string };
type NewsResponse = { ok: boolean; items: NewsItem[]; sourceUpdatedAt: number | null; stale: boolean; partial?: boolean };

type PortalCard = {
  icon: string;
  title: [string, string];
  description: [string, string];
  href: string;
  label: [string, string];
};

const SERVICES: PortalCard[] = [
  { icon: "💬", title: ["Мессенджер", "Messenger"], description: ["Общайтесь и звоните людям из разных стран с переводом.", "Chat and call people worldwide with translation."], href: "/messages/", label: ["Открыть", "Open"] },
  { icon: "📰", title: ["Лента HiMeet", "HiMeet Feed"], description: ["Публикации, авторы и сообщества платформы.", "Posts, creators and communities across HiMeet."], href: "/feed/", label: ["Читать", "Explore"] },
  { icon: "👥", title: ["Сообщества", "Communities"], description: ["Находите единомышленников и создавайте свои сообщества.", "Find people with shared interests or create a community."], href: "/communities/", label: ["Смотреть", "Explore"] },
  { icon: "🛍️", title: ["Объявления", "Classifieds"], description: ["Покупайте, продавайте и находите предложения.", "Buy, sell and discover listings."], href: "/ads/", label: ["Перейти", "Browse"] },
  { icon: "💼", title: ["Биржа услуг", "Services marketplace"], description: ["Заказывайте услуги или предлагайте свою работу.", "Hire people or offer your services."], href: "/services/", label: ["Открыть", "Open"] },
  { icon: "💞", title: ["Знакомства и друзья", "Dating & friends"], description: ["Знакомьтесь и находите людей по интересам.", "Meet people and make connections."], href: "/dating/", label: ["Познакомиться", "Discover"] },
  { icon: "🌐", title: ["Crypto Community", "Crypto Community"], description: ["Общайтесь о блокчейне и цифровых активах.", "Connect around blockchain and digital assets."], href: "/crypto/", label: ["Открыть", "Open"] },
  { icon: "🎨", title: ["NFT Studio", "NFT Studio"], description: ["Создавайте цифровые коллекционные работы.", "Create digital collectibles."], href: "/nft/", label: ["Создать", "Create"] },
  { icon: "♟️", title: ["Шахматы и турниры", "Chess & tournaments"], description: ["Играйте, тренируйтесь и участвуйте в турнирах.", "Play, practise and join tournaments."], href: "/chess/", label: ["Играть", "Play"] },
  { icon: "🪙", title: ["TCH и возможности", "TCH & opportunities"], description: ["Узнайте о токене и действующих способах участия в экосистеме.", "Learn about the token and current ways to participate in the ecosystem."], href: "/token/", label: ["Подробнее", "Learn more"] },
];

const FUTURE: [string, string, string, string][] = [
  ["🔎", "Единый умный поиск", "Unified smart search", "Поиск внутри HiMeet и по открытому интернету."],
  ["🧭", "HiMeet Browser", "HiMeet Browser", "Безопасный просмотр внешних сайтов и перевод доступного содержимого."],
  ["🌍", "Страны мира", "Countries", "Страницы стран с публичной информацией, авторами и сообществами."],
];

export default function WorldPortalHome() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [news, setNews] = useState<NewsResponse | null>(null);
  const [newsError, setNewsError] = useState(false);
  useEffect(() => {
    let active = true;
    setNewsError(false);
    fetch(`${API_URL.replace(/\/+$/, "")}/api/world-news?lang=${encodeURIComponent(lang || "en")}`, { cache: "no-store" })
      .then(async (response) => { if (!response.ok) throw new Error("news unavailable"); return response.json() as Promise<NewsResponse>; })
      .then((data) => { if (active && data.ok) setNews(data); else if (active) setNewsError(true); })
      .catch(() => { if (active) setNewsError(true); });
    return () => { active = false; };
  }, [lang]);
  return (
    <div className="hm-world mx-auto w-full max-w-6xl space-y-6 px-3 pb-8 pt-5 sm:px-5">
      <section className="hm-world-hero overflow-hidden rounded-[28px] p-5 sm:p-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-white/70 px-3 py-1 text-xs font-bold text-violet-800 dark:bg-white/10 dark:text-violet-200">
            🌐 HiMeet World · {ru ? "Мир ближе без языковых границ" : "The world, without language barriers"}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-5xl">
            {ru ? "Весь мир. На твоём языке." : "The world. In your language."}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-700 dark:text-slate-200 sm:text-base">
            {ru
              ? "Новости, поиск, общение, сообщества и цифровые возможности — в одном международном пространстве."
              : "News, search, communication, communities and digital opportunities in one international space."}
          </p>
          <div className="mx-auto mt-6 flex max-w-2xl flex-col gap-2 rounded-2xl border border-violet-200/80 bg-white p-2 shadow-lg shadow-violet-950/5 dark:border-violet-300/20 dark:bg-slate-950/70 sm:flex-row">
            <div className="flex min-h-12 flex-1 items-center gap-3 rounded-xl bg-slate-50 px-4 text-left text-sm text-slate-500 dark:bg-white/5 dark:text-slate-300">
              <span aria-hidden="true">⌕</span>
              <span>{ru ? "Единый поиск по HiMeet и интернету — скоро" : "Unified HiMeet and web search — coming soon"}</span>
            </div>
            <span className="inline-flex min-h-12 items-center justify-center rounded-xl bg-violet-100 px-5 text-sm font-bold text-violet-800 dark:bg-violet-400/15 dark:text-violet-200">
              {ru ? "Готовим запуск" : "Coming soon"}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🌍 {ru ? "Международная платформа" : "Global platform"}</span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🌐 {ru ? "Перевод общения" : "Translated communication"}</span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🪙 Web3 · TCH</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="hm-world-services">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet ecosystem</p>
            <h2 id="hm-world-services" className="text-xl font-black text-slate-900 dark:text-white">{ru ? "Сервисы HiMeet" : "Explore HiMeet"}</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{ru ? "Действующие разделы платформы" : "Available platform sections"}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((item) => (
            <Link key={item.href} href={item.href} className="hm-world-service group flex min-h-36 flex-col rounded-2xl border border-violet-200/70 bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-lg dark:border-white/10 dark:bg-slate-900/80">
              <div className="flex items-center justify-between">
                <span className="text-2xl" aria-hidden="true">{item.icon}</span>
                <span className="text-xs font-bold text-violet-700 group-hover:underline dark:text-violet-300">{ru ? item.label[0] : item.label[1]} ↗</span>
              </div>
              <h3 className="mt-3 font-extrabold text-slate-900 dark:text-white">{ru ? item.title[0] : item.title[1]}</h3>
              <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">{ru ? item.description[0] : item.description[1]}</p>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="hm-world-news" className="hm-world-news-panel rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet World</p>
            <h2 id="hm-world-news" className="text-xl font-black text-slate-900 dark:text-white">{ru ? "Новости мира" : "World news"}</h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">{news?.sourceUpdatedAt ? (ru ? "Обновлено: " : "Updated: ") + new Date(news.sourceUpdatedAt).toLocaleString(lang || "en") : (ru ? "Получаем новости…" : "Loading news…")}</span>
        </div>
        {(news?.stale || news?.partial) && <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">{news.stale ? (ru ? "Показываем последние сохранённые данные: обновление источника ожидается." : "Showing the last saved feed while the source refreshes.") : (ru ? "Некоторые источники временно недоступны; показаны доступные и сохранённые новости." : "Some sources are temporarily unavailable; available and cached stories are shown.")}</p>}
        {news?.items?.length ? <div className="grid gap-3 md:grid-cols-2">
          {news.items.slice(0, 8).map((item) => <article key={item.id} className="hm-world-news-card rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <h3 className="font-bold leading-5 text-slate-900 dark:text-white"><a href={item.url} target="_blank" rel="noopener noreferrer" className="hover:text-violet-700 dark:hover:text-violet-300">{item.title}</a></h3>
            {item.description && <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-300">{item.description}</p>}
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400"><span>{item.source}</span>{item.publishedAt && <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleString(lang || "en")}</time>}<a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-violet-700 dark:text-violet-300">{ru ? "Первоисточник ↗" : "Original source ↗"}</a></div>
          </article>)}
        </div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">{newsError ? (ru ? "Новости временно недоступны. Попробуйте позже." : "News are temporarily unavailable. Please try again later.") : (ru ? "Загружаем свежие новости из открытых источников…" : "Fetching current stories from open sources…")}</p>}
      </section>

      <section aria-labelledby="hm-world-next" className="hm-world-next-panel rounded-2xl border border-dashed border-violet-300 bg-violet-50/70 p-4 dark:border-violet-300/20 dark:bg-violet-950/20 sm:p-5">
        <div className="mb-3">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">{ru ? "Следующие модули" : "Coming next"}</p>
          <h2 id="hm-world-next" className="text-lg font-black text-slate-900 dark:text-white">{ru ? "Строим единый портал" : "Building one connected portal"}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{ru ? "Эти направления предусмотрены архитектурой и будут подключаться поэтапно. Пока они не представлены как работающие функции." : "These modules are planned in the architecture and will be connected step by step. They are not presented as live features yet."}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FUTURE.map(([icon, ruTitle, enTitle, ruDescription]) => (
            <div key={enTitle} className="rounded-xl bg-white/80 p-3 dark:bg-white/5">
              <div className="text-xl" aria-hidden="true">{icon}</div>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{ru ? ruTitle : enTitle}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-300">{ru ? ruDescription : ({
                "World news": "Country and topic news with original sources and translation.",
                "Unified smart search": "Search inside HiMeet and across the open web.",
                "HiMeet Browser": "Safe browsing of external websites and translation of accessible content.",
                "Countries": "Country pages with public information, creators and communities."
              } as Record<string, string>)[enTitle]}</p>
              <span className="mt-2 inline-flex rounded-full bg-violet-100 px-2 py-1 text-[10px] font-bold text-violet-800 dark:bg-violet-400/15 dark:text-violet-200">{ru ? "В разработке" : "Planned"}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
