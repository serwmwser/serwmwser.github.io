import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import { translateForPage } from "./translate.js";

type NewsItem = { id: string; title: string; description: string; url: string; source: string; publishedAt: string };
type NewsCache = { items: NewsItem[]; updatedAt: number; warning?: string };
const CACHE_FILE = path.resolve(process.env.WORLD_NEWS_CACHE_FILE || "./data/world-news-cache.json");
const TTL = 15 * 60_000;
const MAX_NEWS_AGE = 72 * 60 * 60_000;
const FUTURE_NEWS_TOLERANCE = 10 * 60_000;
const FEEDS = [
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", source: "BBC World" },
  { url: "https://www.theguardian.com/world/rss", source: "The Guardian" },
  { url: "https://www.aljazeera.com/xml/rss/all.xml", source: "Al Jazeera" },
  { url: "https://feeds.npr.org/1004/rss.xml", source: "NPR World" },
  { url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml", source: "New York Times" },
  { url: "https://feeds.skynews.com/feeds/rss/world.xml", source: "Sky News" },
  { url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en", source: "Google News" },
  { url: "https://rss.dw.com/xml/rss-en-all", source: "DW" },
];
const LOCAL_TTL = 15 * 60_000;
const localCache = new Map<string, { items: NewsItem[]; updatedAt: number }>();
const countryCache = new Map<string, { items: NewsItem[]; updatedAt: number }>();
let cache: NewsCache = { items: [], updatedAt: 0 };
let refreshing: Promise<void> | null = null;
const translatedCache = new Map<string, NewsItem>();

function decode(s: string): string {
  const decodeEntities = (value: string) => value
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, digits: string) => {
      const point = Number(digits);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff
        ? String.fromCodePoint(point) : " ";
    })
    .replace(/&#x([\da-f]+);/gi, (_, digits: string) => {
      const point = parseInt(digits, 16);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff
        ? String.fromCodePoint(point) : " ";
    });

  // Google News and other RSS feeds may entity-escape markup multiple times.
  // Decode before removing tags so escaped HTML never leaks into the article text.
  let value = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  for (let i = 0; i < 4; i++) value = decodeEntities(value);
  value = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    // Remove truncated/malformed tag fragments left by broken RSS descriptions.
    .replace(/<\/?[a-z][^\s>]*(?:\s|$)/gi, " ");
  return decodeEntities(value).replace(/\s+/g, " ").trim();
}
function tag(xml: string, name: string): string {
  const re = new RegExp(String.raw`<${name}(?:\s[^>]*)?>([\s\S]*?)<\/${name}>`, "i");
  return re.exec(xml)?.[1] || "";
}
function safeDate(value: string): string {
  if (!value) return "";
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}
function isFresh(item: NewsItem, now = Date.now()): boolean {
  const published = Date.parse(item.publishedAt);
  return Number.isFinite(published) && published <= now + FUTURE_NEWS_TOLERANCE && now - published <= MAX_NEWS_AGE;
}
function parseFeed(xml: string, source: string): NewsItem[] {
  const entries = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)];
  return entries.map((m) => {
    const body = m[2];
    const title = decode(tag(body, "title"));
    const description = decode(tag(body, "description") || tag(body, "summary") || tag(body, "content:encoded") || tag(body, "content"));
    const linkTag = /<link\b([^>]*)>([\s\S]*?)<\/link>|<link\b([^>]*)\/?\s*>/i.exec(body);
    const href = linkTag?.[2]?.trim() || /href=["']([^"']+)["']/i.exec(linkTag?.[1] || linkTag?.[3] || "")?.[1] || "";
    const link = href || tag(body, "guid");
    const published = tag(body, "pubDate") || tag(body, "published") || tag(body, "updated") || tag(body, "dc:date") || tag(body, "date");
    let url = "";
    try {
      const parsed = new URL(link);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") url = parsed.toString();
    } catch {}
    if (!title || !url) return null;
    return { id: url, title: title.slice(0, 300), description: description.slice(0, 500), url, source, publishedAt: safeDate(published) };
  }).filter((item): item is NewsItem => !!item);
}
function loadCache() {
  try {
    const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")) as NewsCache;
    if (Array.isArray(parsed.items) && Number.isFinite(parsed.updatedAt)) cache = parsed;
  } catch {}
}
async function refresh(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const settled = await Promise.allSettled(FEEDS.map(async (feed) => {
      const response = await fetch(feed.url, {
        signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "HiMeetWorld/1.0 (+https://himeet.online)" },
      });
      if (!response.ok) throw new Error(feed.source + "_http_" + response.status);
      return parseFeed(await response.text(), feed.source);
    }));
    const successful = settled.filter((result): result is PromiseFulfilledResult<NewsItem[]> => result.status === "fulfilled");
    const failed = settled.length - successful.length;
    const unique = new Map<string, NewsItem>();
    for (const result of successful) for (const item of result.value) if (!unique.has(item.url)) unique.set(item.url, item);
    const now = Date.now();
    const freshItems = [...unique.values()]
      .filter((item) => isFresh(item, now))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 40);
    if (!freshItems.length) throw new Error("all_news_feeds_failed_or_empty");
    const recentCache = cache.items.filter((item) => isFresh(item, now));
    const merged = new Map(freshItems.map((item) => [item.url, item]));
    if (failed) for (const item of recentCache) if (!merged.has(item.url)) merged.set(item.url, item);
    cache = { items: [...merged.values()].slice(0, 40), updatedAt: Date.now(), ...(failed ? { warning: "partial" } : {}) };
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    const temp = CACHE_FILE + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(cache), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temp, CACHE_FILE);
    console.log("world-news refreshed:", freshItems.length, "items;", failed, "source errors");
  })().catch((error) => {
    console.error("world-news refresh:", (error as Error).message);
    cache = { ...cache, warning: "stale" };
  }).finally(() => { refreshing = null; });
  return refreshing;
}
export function startWorldNewsRefresh() {
  loadCache();
  if (!cache.updatedAt || Date.now() - cache.updatedAt >= TTL) void refresh();
  const timer = setInterval(() => {
    if (Date.now() - cache.updatedAt >= TTL) void refresh();
  }, TTL);
  timer.unref?.();
}
async function translateItems(items: NewsItem[], language: string): Promise<NewsItem[]> {
  if (language === "en") return items;
  const output: NewsItem[] = [];
  // News must never wait for a chain of translation providers. Translate in small
  // batches and keep the original headline if a provider is slow or unavailable.
  for (let offset = 0; offset < items.length; offset += 4) {
    const batch = await Promise.all(items.slice(offset, offset + 4).map(async (item) => {
      const key = language + ":" + item.id;
      const cached = translatedCache.get(key);
      if (cached) return cached;
      const source = (item.title + (item.description ? "\n" + item.description : "")).slice(0, 1000);
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const result = await Promise.race([
          translateForPage(source, language, "worldnews01"),
          new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 2200); }),
        ]);
        if (!result || !result.ok || result.same) return item;
        const split = result.text.split("\n");
        const translated = { ...item, title: (split[0] || item.title).slice(0, 300), description: (split.slice(1).join("\n") || item.description).slice(0, 500) };
        translatedCache.set(key, translated);
        return translated;
      } catch (error) {
        console.error("world-news translation:", (error as Error).message);
        return item;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }));
    output.push(...batch);
  }
  while (translatedCache.size > 500) translatedCache.delete(translatedCache.keys().next().value as string);
  return output;
}
function regionLanguageFor(countryCode: string, fallback: string): string {
  const languages: Record<string, string> = { NL: "nl", BE: "nl", DE: "de", FR: "fr", ES: "es", IT: "it", PT: "pt", GB: "en", US: "en", CA: "en", RU: "ru", UA: "uk", PL: "pl", TR: "tr", IN: "en", JP: "ja", KR: "ko", CN: "zh" };
  return languages[countryCode] || fallback;
}

export async function handleWorldNews(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  if (url.pathname !== "/api/world-news") return false;
  const send = (status: number, data: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate", "Pragma": "no-cache", "Expires": "0", "Surrogate-Control": "no-store" });
    res.end(JSON.stringify(data));
    return true;
  };
  if (req.method !== "GET") return send(405, { ok: false, error: "method" });
  if (!cache.updatedAt) loadCache();

  const requested = (url.searchParams.get("lang") || "en").toLowerCase().slice(0, 2);
  const city = (url.searchParams.get("city") || "").trim().slice(0, 80);
  const country = (url.searchParams.get("country") || "").trim().toUpperCase().slice(0, 2);
  const countryName = (url.searchParams.get("countryName") || "").trim().slice(0, 80);
  const hasLocalQuery = !!city && /^[A-Z]{2}$/.test(country);

  // A local request is fetched independently; never make the visitor wait for
  // a complete global RSS refresh before trying the city feed.
  if (Date.now() - cache.updatedAt >= TTL) {
    if (!cache.items.length && !hasLocalQuery) await refresh();
    else void refresh();
  }

  const worldItems = cache.items.filter((item) => isFresh(item))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 10);
  let selected: NewsItem[] = [];
  let scope: "local" | "country" | "world" | "mixed" = "world";
  let sourceUpdatedAt = cache.updatedAt || null;
  let localCount = 0;
  let countryCount = 0;

  if (hasLocalQuery) {
    const cacheKey = (city + "|" + country).toLowerCase();
    const cachedLocal = localCache.get(cacheKey);
    let localItems: NewsItem[] = cachedLocal && Date.now() - cachedLocal.updatedAt < LOCAL_TTL
      ? cachedLocal.items.filter((item) => isFresh(item))
      : [];

    if (!cachedLocal || Date.now() - cachedLocal.updatedAt >= LOCAL_TTL) {
      try {
        const feedLanguage = regionLanguageFor(country, requested);
        const feedUrl = new URL("https://news.google.com/rss/search");
        feedUrl.searchParams.set("q", [city, countryName || country].filter(Boolean).join(" ") + " when:3d");
        feedUrl.searchParams.set("hl", feedLanguage);
        feedUrl.searchParams.set("gl", country);
        feedUrl.searchParams.set("ceid", country + ":" + feedLanguage);
        const response = await fetch(feedUrl, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "HiMeetWorld/1.0 (+https://himeet.online)", "Accept": "application/rss+xml, application/xml, text/xml" } });
        if (response.ok) {
          localItems = parseFeed(await response.text(), "Local news")
            .filter((item) => isFresh(item))
            .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
            .slice(0, 10);
          if (localItems.length) localCache.set(cacheKey, { items: localItems, updatedAt: Date.now() });
        } else {
          console.error("local-news: Google News HTTP", response.status);
        }
      } catch (error) {
        console.error("local-news:", (error as Error).message);
      }
    }

    localCount = localItems.length;
    selected.push(...localItems);
    if (localItems.length) sourceUpdatedAt = Math.max(sourceUpdatedAt || 0, cachedLocal?.updatedAt || Date.now());

    // City feeds are often sparse. Fill the remaining slots with country
    // headlines first, then worldwide headlines, preserving local results.
    if (selected.length < 10) {
      const feedLanguage = regionLanguageFor(country, requested);
      const countryKey = (country + "|" + (countryName || country) + "|" + feedLanguage).toLowerCase();
      const cachedCountry = countryCache.get(countryKey);
      let countryItems: NewsItem[] = cachedCountry && Date.now() - cachedCountry.updatedAt < LOCAL_TTL
        ? cachedCountry.items.filter((item) => isFresh(item))
        : [];
      if (!cachedCountry || Date.now() - cachedCountry.updatedAt >= LOCAL_TTL) {
        try {
          const feedUrl = new URL("https://news.google.com/rss/search");
          feedUrl.searchParams.set("q", (countryName || country) + " when:7d");
          feedUrl.searchParams.set("hl", feedLanguage);
          feedUrl.searchParams.set("gl", country);
          feedUrl.searchParams.set("ceid", country + ":" + feedLanguage);
          const response = await fetch(feedUrl, { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "HiMeetWorld/1.0 (+https://himeet.online)", "Accept": "application/rss+xml, application/xml, text/xml" } });
          if (response.ok) {
            countryItems = parseFeed(await response.text(), "Country news")
              .filter((item) => isFresh(item))
              .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
              .slice(0, 20);
            if (countryItems.length) countryCache.set(countryKey, { items: countryItems, updatedAt: Date.now() });
          } else {
            console.error("country-news: Google News HTTP", response.status);
          }
        } catch (error) {
          console.error("country-news:", (error as Error).message);
        }
      }
      const seen = new Set(selected.map((item) => item.url));
      for (const item of countryItems) {
        if (selected.length >= 10) break;
        if (!seen.has(item.url)) {
          selected.push(item);
          seen.add(item.url);
          countryCount++;
        }
      }
      if (countryCount) sourceUpdatedAt = Math.max(sourceUpdatedAt || 0, cachedCountry?.updatedAt || Date.now());
    }
  }

  if (selected.length < 10) {
    if (!cache.items.some((item) => isFresh(item)) && Date.now() - cache.updatedAt >= TTL) {
      await refresh();
    }
    const seen = new Set(selected.map((item) => item.url));
    for (const item of cache.items.filter((entry) => isFresh(entry))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
      if (selected.length >= 10) break;
      if (!seen.has(item.url)) {
        selected.push(item);
        seen.add(item.url);
      }
    }
  }

  if (localCount && selected.length > localCount) scope = "mixed";
  else if (localCount) scope = "local";
  else if (countryCount) scope = "country";
  else scope = "world";

  if (!selected.length) {
    return send(503, { ok: false, error: "news_sources_unavailable", items: [], scope: "world", stale: true, retryAfter: 60, language: requested });
  }

  const items = await translateItems(selected.slice(0, 10), requested);
  while (localCache.size > 100) localCache.delete(localCache.keys().next().value as string);
  while (countryCache.size > 100) countryCache.delete(countryCache.keys().next().value as string);
  return send(200, {
    ok: true,
    items,
    scope,
    location: scope === "local" || scope === "mixed" ? { city, country, countryName: countryName || country } : null,
    sourceUpdatedAt,
    stale: scope === "world" || scope === "country" ? (!cache.updatedAt || Date.now() - cache.updatedAt >= TTL || cache.warning === "stale") : false,
    partial: scope === "world" || scope === "country" ? cache.warning === "partial" : false,
    language: requested,
  });
}
