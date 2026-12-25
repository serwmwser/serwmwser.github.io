import type { Metadata } from "next";
import NewsArticleClient from "@/components/NewsArticleClient";

type NewsItem = { id: string; title: string; description: string; url: string; source: string; publishedAt: string };
type NewsResponse = { ok: boolean; items?: NewsItem[] };

export const metadata: Metadata = {
  title: "World News — latest international headlines | HiMeet",
  description: "Latest international headlines from established news sources. Browse current world events on HiMeet and follow every story to its original publisher.",
  alternates: { canonical: "https://himeet.online/news/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-snippet": -1 } },
  openGraph: { type: "website", url: "https://himeet.online/news/", siteName: "HiMeet", title: "World News | HiMeet", description: "Latest international headlines with direct links to original publishers." },
  twitter: { card: "summary", title: "World News | HiMeet", description: "Latest international headlines with direct links to original publishers." },
};

const SOURCES = [
  { name: "BBC News", url: "https://www.bbc.com/news/world" },
  { name: "DW", url: "https://www.dw.com/en/top-stories/s-9097" },
  { name: "UN News", url: "https://news.un.org/en/" },
  { name: "The Guardian", url: "https://www.theguardian.com/world" },
  { name: "France 24", url: "https://www.france24.com/en/" },
  { name: "NPR", url: "https://www.npr.org/sections/world/" },
];

async function getNews(): Promise<NewsItem[]> {
  const api = (process.env.NEXT_PUBLIC_API_URL || "https://api.himeet.online").replace(/\/+$/, "");
  try {
    const response = await fetch(api + "/api/world-news?lang=en", {
      headers: { Accept: "application/json" }, cache: "force-cache", signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return [];
    const data = await response.json() as NewsResponse;
    return (Array.isArray(data.items) ? data.items : [])
      .filter((item) => item && typeof item.id === "string" && typeof item.title === "string" && /^https?:\/\//i.test(item.url))
      .slice(0, 10);
  } catch { return []; }
}

function articleHref(id: string): string {
  return "/news/article/?" + new URLSearchParams({ id }).toString();
}

export default async function NewsPage() {
  const items = await getNews();
  const itemList = items.map((item, index) => ({
    "@type": "ListItem", position: index + 1, name: item.title,
    url: "https://himeet.online" + articleHref(item.id),
  }));
  const jsonLd = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "HiMeet World latest news", itemListElement: itemList }).replace(/</g, "\\u003c");
  return (
    <>
      <NewsArticleClient />
      <main className="mx-auto min-h-[65vh] w-full max-w-5xl px-4 py-10 sm:px-6">
      <header className="mb-8">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet World · News</p>
        <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white sm:text-4xl">Мировые новости</h1>
        <p className="mt-4 max-w-3xl text-base leading-7 text-slate-700 dark:text-slate-300">Актуальные международные события из новостных источников разных стран. Здесь собраны заголовки и краткие описания материалов; оригинальные публикации остаются на сайтах издателей. Выберите новость, чтобы открыть её страницу в HiMeet и перейти к первоисточнику.</p>
      </header>
      {items.length ? (
        <section aria-labelledby="news-list-heading" className="rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-7">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 id="news-list-heading" className="text-xl font-extrabold text-slate-950 dark:text-white">Последние публикации</h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Новостная лента HiMeet World</span>
          </div>
          <ol className="divide-y divide-slate-200 dark:divide-white/10">
            {items.map((item) => (
              <li key={item.id} className="py-4 first:pt-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-violet-600 dark:text-violet-300">{item.source || "World News"}</p>
                <h3 className="mt-1 text-base font-bold leading-7 text-slate-900 dark:text-white"><a className="underline decoration-violet-300 decoration-2 underline-offset-4 hover:text-violet-700 dark:hover:text-violet-300" href={articleHref(item.id)}>{item.title}</a></h3>
                {item.description && <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{item.description}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  {item.publishedAt && <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleString("ru-RU")}</time>}
                  <a href={item.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-violet-700 hover:underline dark:text-violet-300">Первоисточник ↗</a>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ) : (
        <section className="rounded-3xl border border-slate-200 bg-white/90 p-5 dark:border-white/10 dark:bg-slate-900/80">
          <h2 className="text-xl font-extrabold text-slate-950 dark:text-white">Новостные источники</h2>
          <p className="mt-2 leading-7 text-slate-700 dark:text-slate-300">Лента заголовков временно не загрузилась во время публикации. Ниже доступны международные новостные разделы издателей; список материалов появится после следующего успешного обновления.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">{SOURCES.map((source) => <li key={source.name}><a className="font-bold text-violet-700 underline underline-offset-4 dark:text-violet-300" href={source.url} target="_blank" rel="noopener noreferrer">{source.name} — международные новости ↗</a></li>)}</ul>
        </section>
      )}
      <section className="mt-8 rounded-2xl bg-violet-50 p-5 dark:bg-violet-400/10">
        <h2 className="font-extrabold text-slate-950 dark:text-white">Новости и международное общение в HiMeet</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700 dark:text-slate-300">HiMeet World объединяет международную новостную ленту, локальные информационные сервисы и социальные инструменты. Обсуждайте события, знакомьтесь с людьми из разных стран и переходите к оригинальным материалам издателей.</p>
        <a href="/" className="mt-3 inline-flex font-bold text-violet-700 hover:underline dark:text-violet-300">Открыть HiMeet World →</a>
      </section>
      {items.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
      </main>
    </>
  );
}
