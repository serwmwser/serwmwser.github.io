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
  { url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en", source: "Google News" },
  { url: "https://feeds.bbci.co.uk/news/world/rss.xml", source: "BBC News" },
  { url: "https://rss.dw.com/rdf/rss-en-world", source: "DW" },
  { url: "https://news.un.org/feed/subscribe/en/news/all/rss.xml", source: "UN News" },
  { url: "https://www.theguardian.com/world/rss", source: "The Guardian" },
  { url: "https://www.france24.com/en/rss", source: "France 24" },
  { url: "https://feeds.npr.org/1004/rss.xml", source: "NPR World" },
  { url: "https://tass.ru/rss/v2.xml", source: "ТАСС" },
  { url: "https://ria.ru/export/rss2/index.xml", source: "РИА Новости" },
];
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
  const raw = value.trim();
  if (!raw) return "";
  // RSS 2.0 normally uses RFC-822; some feeds publish ISO dates without a timezone.
  // Normalize timezone-less ISO timestamps to UTC so VPS locale cannot shift freshness.
  const isoWithoutZone = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?)$/.exec(raw);
  const normalized = isoWithoutZone ? `${isoWithoutZone[1]}T${isoWithoutZone[2]}Z` : raw;
  const time = Date.parse(normalized);
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}
function firstTag(xml: string, names: string[]): string {
  for (const name of names) {
    const value = tag(xml, name);
    if (value) return value;
  }
  return "";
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
    const link = decode(href || tag(body, "guid"));
    // RSS 2.0, Atom and RDF feeds use different publication-date element names.
    const published = firstTag(body, ["pubDate", "published", "updated", "dc:date", "dcterms:issued", "date"]);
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
async function fetchFeed(feed: typeof FEEDS[number]): Promise<NewsItem[]> {
  let lastError: unknown = new Error(feed.source + "_failed");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(feed.url, {
        signal: AbortSignal.timeout(12_000),
        headers: { "User-Agent": "HiMeetWorld/1.0 (+https://himeet.online)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
      });
      if (!response.ok) throw new Error(feed.source + "_http_" + response.status);
      const items = parseFeed(await response.text(), feed.source);
      if (!items.length) throw new Error(feed.source + "_no_parseable_items");
      return items;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 750));
    }
  }
  throw lastError;
}
async function refresh(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const settled = await Promise.allSettled(FEEDS.map(fetchFeed));
    const successful = settled.filter((result): result is PromiseFulfilledResult<NewsItem[]> => result.status === "fulfilled");
    const failed = settled.length - successful.length;
    const diagnostics = settled.map((result, index) => result.status === "fulfilled"
      ? `${FEEDS[index].source}:${result.value.length}`
      : `${FEEDS[index].source}:ERROR:${(result.reason as Error)?.message || "unknown"}`);
    const unique = new Map<string, NewsItem>();
    for (const result of successful) for (const item of result.value) if (!unique.has(item.url)) unique.set(item.url, item);
    const now = Date.now();
    const freshItems = [...unique.values()]
      .filter((item) => isFresh(item, now))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .slice(0, 40);
    if (!freshItems.length) throw new Error("no_fresh_news; feeds=" + diagnostics.join("; "));
    const recentCache = cache.items.filter((item) => isFresh(item, now));
    const merged = new Map(freshItems.map((item) => [item.url, item]));
    if (failed) for (const item of recentCache) if (!merged.has(item.url)) merged.set(item.url, item);
    cache = { items: [...merged.values()].slice(0, 40), updatedAt: Date.now(), ...(failed ? { warning: "partial" } : {}) };
    fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
    const temp = CACHE_FILE + ".tmp";
    fs.writeFileSync(temp, JSON.stringify(cache), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(temp, CACHE_FILE);
    console.log("world-news refreshed:", freshItems.length, "items;", failed, "source errors;", diagnostics.join("; "));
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
const translationInFlight = new Map<string, Promise<NewsItem>>();
const TRANSLATION_RESPONSE_BUDGET_MS = 1_500;

function translateItemInBackground(item: NewsItem, language: string): Promise<NewsItem> {
  const key = language + ":" + item.id;
  const cached = translatedCache.get(key);
  if (cached) return Promise.resolve(cached);
  const existing = translationInFlight.get(key);
  if (existing) return existing;

  const task = (async (): Promise<NewsItem> => {
    try {
      const source = (item.title + (item.description ? "\n" + item.description : "")).slice(0, 1000);
      const result = await translateForPage(source, language, "worldnews01");
      if (!result.ok || result.same) return item;
      const split = result.text.split("\n");
      const translated = { ...item, title: (split[0] || item.title).slice(0, 300), description: (split.slice(1).join("\n") || item.description).slice(0, 500) };
      translatedCache.set(key, translated);
      while (translatedCache.size > 500) translatedCache.delete(translatedCache.keys().next().value as string);
      return translated;
    } catch (error) {
      console.error("world-news translation:", (error as Error).message);
      return item;
    } finally {
      translationInFlight.delete(key);
    }
  })();
  translationInFlight.set(key, task);
  return task;
}

async function translateItems(items: NewsItem[], language: string): Promise<NewsItem[]> {
  if (language === "en") return items;
  return Promise.all(items.map(async (item) => {
    const translation = translateItemInBackground(item, language);
    // Headlines are useful immediately in their source language. Do not make
    // the entire RSS response wait for sequential external translation APIs.
    return Promise.race([
      translation,
      new Promise<NewsItem>((resolve) => setTimeout(() => resolve(item), TRANSLATION_RESPONSE_BUDGET_MS)),
    ]);
  }));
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
  if (Date.now() - cache.updatedAt >= TTL) {
    // An old non-empty cache can still contain zero items inside the 72-hour
    // freshness window. Await refresh in that case instead of returning an
    // empty news panel while the background refresh is still running.
    const hasFreshCache = cache.items.some((item) => isFresh(item));
    if (!hasFreshCache) await refresh();
    else void refresh();
  }
  const requested = (url.searchParams.get("lang") || "en").toLowerCase().slice(0, 2);
  const city = (url.searchParams.get("city") || "").trim().slice(0, 80);
  const country = (url.searchParams.get("country") || "").trim().toUpperCase().slice(0, 2);
  const countryName = (url.searchParams.get("countryName") || "").trim().slice(0, 80);
  let selected = cache.items.filter((item) => isFresh(item)).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 10);
  let scope: "local" | "world" = "world";
  if (city && country && /^[A-Z]{2}$/.test(country)) {
    const regionLanguage: Record<string, string> = { NL: "nl", BE: "nl", DE: "de", FR: "fr", ES: "es", IT: "it", PT: "pt", GB: "en", US: "en", CA: "en", RU: "ru", UA: "uk", PL: "pl", TR: "tr", IN: "en", JP: "ja", KR: "ko", CN: "zh" };
    const feedLanguage = regionLanguage[country] || requested;
    const feedUrl = new URL("https://news.google.com/rss/search");
    feedUrl.searchParams.set("q", city + " " + country);
    feedUrl.searchParams.set("hl", feedLanguage);
    feedUrl.searchParams.set("gl", country);
    feedUrl.searchParams.set("ceid", country + ":" + feedLanguage);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await fetch(feedUrl, {
          signal: AbortSignal.timeout(12_000),
          headers: { "User-Agent": "HiMeetWorld/1.0 (+https://himeet.online)", Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
        });
        if (!response.ok) throw new Error("local_news_http_" + response.status);
        const localItems = parseFeed(await response.text(), "Local news")
          .filter((item) => isFresh(item))
          .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
          .slice(0, 10);
        if (localItems.length) { selected = localItems; scope = "local"; break; }
        if (attempt === 1) console.warn("local-news: feed returned no fresh parseable items for", city, country);
      } catch (error) {
        if (attempt === 1) console.error("local-news:", (error as Error).message);
      }
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 750));
    }
  }
  const items = await translateItems(selected.slice(0, 10), requested);
  return send(200, {
    ok: true,
    items,
    scope,
    location: scope === "local" ? { city, country, countryName: countryName || country } : null,
    sourceUpdatedAt: scope === "local" ? Date.now() : cache.updatedAt || null,
    stale: scope === "local" ? false : (!cache.updatedAt || Date.now() - cache.updatedAt >= TTL || cache.warning === "stale"),
    partial: scope === "local" ? false : cache.warning === "partial",
    language: requested,
  });
}
