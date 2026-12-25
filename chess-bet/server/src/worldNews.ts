import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import { translateForPage } from "./translate.js";

type NewsItem = { id: string; title: string; description: string; url: string; source: string; publishedAt: string };
type NewsCache = { items: NewsItem[]; updatedAt: number; warning?: "partial" | "stale" };

const CACHE_FILE = path.resolve(process.env.WORLD_NEWS_CACHE_FILE || "./data/world-news-cache.json");
const REFRESH_INTERVAL = 15 * 60_000;
const MAX_AGE = 72 * 60 * 60_000;
const FUTURE_TOLERANCE = 10 * 60_000;
const REQUEST_TIMEOUT = 12_000;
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
let cacheLoaded = false;
let refreshing: Promise<void> | null = null;
const translatedCache = new Map<string, NewsItem>();
const translationsInFlight = new Map<string, Promise<NewsItem>>();

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, digits: string) => {
      const point = Number(digits);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : " ";
    })
    .replace(/&#x([\da-f]+);/gi, (_, digits: string) => {
      const point = Number.parseInt(digits, 16);
      return Number.isInteger(point) && point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : " ";
    });
}

function cleanText(input: string): string {
  let value = input.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  for (let i = 0; i < 4; i++) value = decodeEntities(value);
  return decodeEntities(value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/<\/?[a-z][^\s>]*(?:\s|$)/gi, " "))
    .replace(/\s+/g, " ").trim();
}

function readTag(xml: string, name: string): string {
  const escaped = name.replace(/[.*+?^\${}()|[\]\\]/g, "\\$&");
  return new RegExp("<" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)<\\/" + escaped + "\\s*>", "i").exec(xml)?.[1] || "";
}

function firstTag(xml: string, names: string[]): string {
  for (const name of names) {
    const value = readTag(xml, name);
    if (value) return value;
  }
  return "";
}

function normalizeDate(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  const withoutZone = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?)$/.exec(raw);
  const timestamp = Date.parse(withoutZone ? withoutZone[1] + "T" + withoutZone[2] + "Z" : raw);
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : "";
}

function isFresh(item: NewsItem, now = Date.now()): boolean {
  const published = Date.parse(item.publishedAt);
  return Number.isFinite(published) && published <= now + FUTURE_TOLERANCE && now - published <= MAX_AGE;
}

function parseFeed(xml: string, source: string): NewsItem[] {
  const entries = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1\s*>/gi)];
  const result: NewsItem[] = [];
  for (const entry of entries) {
    const body = entry[2];
    const title = cleanText(readTag(body, "title"));
    const description = cleanText(readTag(body, "description") || readTag(body, "summary") || readTag(body, "content:encoded") || readTag(body, "content"));
    const linkElement = /<link\b([^>]*)>([\s\S]*?)<\/link>|<link\b([^>]*)\/?\s*>/i.exec(body);
    const href = linkElement?.[2]?.trim() || /href=["']([^"']+)["']/i.exec(linkElement?.[1] || linkElement?.[3] || "")?.[1] || "";
    const rawUrl = cleanText(href || readTag(body, "guid"));
    const publishedAt = normalizeDate(firstTag(body, ["pubDate", "published", "updated", "dc:date", "dcterms:issued", "date"]));
    let url = "";
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") url = parsed.toString();
    } catch { /* malformed feed link */ }
    if (!title || !url || !publishedAt) continue;
    result.push({ id: url, title: title.slice(0, 300), description: description.slice(0, 500), url, source, publishedAt });
  }
  return result;
}

function loadCache(): void {
  if (cacheLoaded) return;
  cacheLoaded = true;
  try {
    const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")) as NewsCache;
    if (Array.isArray(parsed.items) && Number.isFinite(parsed.updatedAt)) {
      cache = {
        items: parsed.items.filter((item) => item && typeof item.title === "string" && typeof item.url === "string" && typeof item.publishedAt === "string"),
        updatedAt: parsed.updatedAt,
        ...(parsed.warning === "partial" || parsed.warning === "stale" ? { warning: parsed.warning } : {}),
      };
    }
  } catch { /* missing/corrupt cache is rebuilt from feeds */ }
}

async function fetchFeed(feed: (typeof FEEDS)[number]): Promise<NewsItem[]> {
  let lastError: unknown = new Error(feed.source + ": request failed");
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(feed.url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        headers: {
          "User-Agent": "HiMeetWorld/2.0 (+https://himeet.online)",
          Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
        },
      });
      if (!response.ok) throw new Error(feed.source + ": HTTP " + response.status);
      const items = parseFeed(await response.text(), feed.source);
      if (!items.length) throw new Error(feed.source + ": no parseable entries");
      return items;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  throw lastError;
}

function saveCache(): void {
  fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
  const temporary = CACHE_FILE + "." + process.pid + ".tmp";
  fs.writeFileSync(temporary, JSON.stringify(cache), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(temporary, CACHE_FILE);
}

async function refreshNews(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const settled = await Promise.allSettled(FEEDS.map(fetchFeed));
    const successful = settled.filter((entry): entry is PromiseFulfilledResult<NewsItem[]> => entry.status === "fulfilled");
    const failed = settled.length - successful.length;
    const diagnostics = settled.map((entry, index) => entry.status === "fulfilled"
      ? FEEDS[index].source + ":" + entry.value.length
      : FEEDS[index].source + ":ERROR:" + (entry.reason instanceof Error ? entry.reason.message : "unknown"));
    const unique = new Map<string, NewsItem>();
    for (const batch of successful) for (const item of batch.value) if (!unique.has(item.url)) unique.set(item.url, item);

    const now = Date.now();
    const fresh = [...unique.values()].filter((item) => isFresh(item, now))
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 40);
    if (!fresh.length) throw new Error("No fresh RSS articles. " + diagnostics.join("; "));

    const merged = new Map(fresh.map((item) => [item.url, item]));
    if (failed) for (const item of cache.items) if (isFresh(item, now) && !merged.has(item.url)) merged.set(item.url, item);
    cache = {
      items: [...merged.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 40),
      updatedAt: Date.now(),
      ...(failed ? { warning: "partial" as const } : {}),
    };
    saveCache();
    console.log("[world-news] refreshed", fresh.length, "fresh items;", failed, "failed feeds;", diagnostics.join(" | "));
  })().catch((error) => {
    console.error("[world-news] refresh failed:", error instanceof Error ? error.message : String(error));
    cache = { ...cache, warning: "stale" };
  }).finally(() => { refreshing = null; });
  return refreshing;
}

export function startWorldNewsRefresh(): void {
  loadCache();
  if (!cache.updatedAt || Date.now() - cache.updatedAt >= REFRESH_INTERVAL) void refreshNews();
  const timer = setInterval(() => {
    if (Date.now() - cache.updatedAt >= REFRESH_INTERVAL) void refreshNews();
  }, REFRESH_INTERVAL);
  timer.unref?.();
}

function translateItem(item: NewsItem, language: string): Promise<NewsItem> {
  const key = language + ":" + item.id;
  const cached = translatedCache.get(key);
  if (cached) return Promise.resolve(cached);
  const pending = translationsInFlight.get(key);
  if (pending) return pending;
  const task = (async () => {
    try {
      const source = (item.title + (item.description ? "\n" + item.description : "")).slice(0, 1000);
      const result = await translateForPage(source, language, "worldnews01");
      if (!result.ok || result.same) return item;
      const parts = result.text.split("\n");
      const translated = {
        ...item,
        title: (parts[0] || item.title).slice(0, 300),
        description: (parts.slice(1).join("\n") || item.description).slice(0, 500),
      };
      translatedCache.set(key, translated);
      while (translatedCache.size > 500) {
        const oldest = translatedCache.keys().next().value;
        if (!oldest) break;
        translatedCache.delete(oldest);
      }
      return translated;
    } catch (error) {
      console.warn("[world-news] translation failed:", error instanceof Error ? error.message : String(error));
      return item;
    } finally {
      translationsInFlight.delete(key);
    }
  })();
  translationsInFlight.set(key, task);
  return task;
}

async function translateItems(items: NewsItem[], language: string): Promise<NewsItem[]> {
  if (language === "en") return items;
  return Promise.all(items.map((item) => Promise.race([
    translateItem(item, language),
    new Promise<NewsItem>((resolve) => setTimeout(() => resolve(item), 1500)),
  ])));
}

function languageForCountry(country: string, requested: string): string {
  const languages: Record<string, string> = {
    NL: "nl", BE: "nl", DE: "de", FR: "fr", ES: "es", IT: "it", PT: "pt",
    GB: "en", US: "en", CA: "en", RU: "ru", UA: "uk", PL: "pl", TR: "tr",
    IN: "en", JP: "ja", KR: "ko", CN: "zh",
  };
  return languages[country] || requested;
}

async function fetchLocalNews(city: string, country: string, language: string): Promise<NewsItem[]> {
  const feedUrl = new URL("https://news.google.com/rss/search");
  feedUrl.searchParams.set("q", city + " " + country);
  feedUrl.searchParams.set("hl", language);
  feedUrl.searchParams.set("gl", country);
  feedUrl.searchParams.set("ceid", country + ":" + language);
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(feedUrl, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        headers: { "User-Agent": "HiMeetWorld/2.0 (+https://himeet.online)", Accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8" },
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return parseFeed(await response.text(), "Local news").filter((item) => isFresh(item))
        .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 10);
    } catch (error) {
      if (attempt === 1) console.warn("[world-news] local feed failed:", error instanceof Error ? error.message : String(error));
      else await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }
  return [];
}

export async function handleWorldNews(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  if (url.pathname !== "/api/world-news") return false;
  const send = (status: number, body: unknown): boolean => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      Pragma: "no-cache", Expires: "0", "Surrogate-Control": "no-store",
    });
    res.end(JSON.stringify(body));
    return true;
  };
  if (req.method !== "GET") return send(405, { ok: false, error: "method_not_allowed" });

  loadCache();
  if (!cache.updatedAt || Date.now() - cache.updatedAt >= REFRESH_INTERVAL) {
    if (cache.items.some((item) => isFresh(item))) void refreshNews();
    else await refreshNews();
  }

  const requested = (url.searchParams.get("lang") || "en").toLowerCase().slice(0, 2);
  const city = (url.searchParams.get("city") || "").trim().slice(0, 80);
  const country = (url.searchParams.get("country") || "").trim().toUpperCase().slice(0, 2);
  const countryName = (url.searchParams.get("countryName") || "").trim().slice(0, 80);
  let selected = cache.items.filter((item) => isFresh(item))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).slice(0, 10);
  let scope: "world" | "local" = "world";

  if (city && /^[A-Z]{2}$/.test(country)) {
    const local = await fetchLocalNews(city, country, languageForCountry(country, requested));
    if (local.length) {
      selected = local;
      scope = "local";
    }
  }

  const items = await translateItems(selected.slice(0, 10), requested);
  return send(200, {
    ok: true, items, scope,
    location: scope === "local" ? { city, country, countryName: countryName || country } : null,
    sourceUpdatedAt: scope === "local" ? Date.now() : cache.updatedAt || null,
    stale: scope === "local" ? false : (!cache.updatedAt || Date.now() - cache.updatedAt >= REFRESH_INTERVAL || cache.warning === "stale"),
    partial: scope === "local" ? false : cache.warning === "partial",
    language: requested,
  });
}
