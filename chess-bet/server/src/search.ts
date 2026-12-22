import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import Database from "better-sqlite3";

const FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(FILE), { recursive: true });
const db = new Database(FILE, { readonly: true, fileMustExist: true });
db.pragma("busy_timeout = 3000");

type Result = { id: string; type: string; title: string; description: string; url: string; source: string };
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/<[^>]*>/g, "").trim();
const ipHits = new Map<string, { at: number; count: number }>();

async function searchWeb(query: string, lang: string): Promise<Result[]> {
  const endpoint = new URL("/search", process.env.SEARXNG_URL || "http://127.0.0.1:8888");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("format", "json");
  endpoint.searchParams.set("categories", "general");

  const languages: Record<string, string> = {
    en:"en-US", ru:"ru-RU", de:"de-DE", fr:"fr-FR", es:"es-ES",
    pt:"pt-PT", zh:"zh-CN", ja:"ja-JP", ko:"ko-KR", hi:"hi-IN",
    ar:"ar-SA", tr:"tr-TR", pl:"pl-PL", uk:"uk-UA", uz:"uz-UZ",
    ro:"ro-RO", nl:"nl-NL"
  };
  if (languages[lang]) endpoint.searchParams.set("language", languages[lang]);

  const response = await fetch(endpoint, {
    headers: { "accept": "application/json", "user-agent": "HiMeetSearch/1.0" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("web_search_unavailable");

  const payload = await response.json() as {
    results?: Array<{ title?: unknown; content?: unknown; url?: unknown }>
  };
  if (!Array.isArray(payload.results)) throw new Error("web_search_invalid_response");

  const results: Result[] = [];
  for (const item of payload.results.slice(0, 10)) {
    try {
      const target = new URL(String(item.url || ""));
      if (!["http:", "https:"].includes(target.protocol)) continue;
      const title = clean(decode(String(item.title || "")), 180);
      if (!title) continue;
      results.push({
        id: "web-" + results.length,
        type: "web",
        title,
        description: clean(decode(String(item.content || "")), 360),
        url: target.toString(),
        source: target.hostname
      });
    } catch { /* пропускаем некорректные ссылки */ }
  }
  return results;
}

function searchInternal(q: string): Record<string, Result[]> {
  const tokens = [...new Set(q.toLowerCase().split(/\\s+/).map((v) => v.replace(/[^\\p{L}\\p{N}-]/gu, "")).filter((v) => v.length >= 2))].slice(0, 6);
  const fields = (columns: string[]) => ({
    where: tokens.length ? tokens.map(() => "(" + columns.map((c) => "LOWER(COALESCE(" + c + ",'')) LIKE ?").join(" OR ") + ")").join(" AND ") : "1=0",
    params: tokens.flatMap((t) => columns.map(() => "%" + t.replace(/[\\%_]/g, "") + "%")),
  });
  const like = "%" + q.replace(/[\\%_]/g, "") + "%";
  const profileMatch = fields(["name", "bio"]);
  const postMatch = fields(["p.text", "u.name"]);
  const communityMatch = fields(["name", "descr", "slug"]);
  const adMatch = fields(["title", "body", "city", "country"]);
  const serviceMatch = fields(["title", "body", "category"]);
  const profiles = db.prepare("SELECT name,bio FROM users WHERE banned=0 AND " + profileMatch.where + " ORDER BY CASE WHEN LOWER(name) LIKE ? THEN 0 ELSE 1 END, created DESC LIMIT 8").all(...profileMatch.params, like) as Array<{name:string;bio:string}>;
  const posts = db.prepare("SELECT p.id,p.text,u.name FROM posts p JOIN users u ON u.addr=p.addr WHERE p.deleted=0 AND u.banned=0 AND " + postMatch.where + " ORDER BY CASE WHEN LOWER(p.text) LIKE ? THEN 0 ELSE 1 END, p.id DESC LIMIT 8").all(...postMatch.params, like) as Array<{id:number;text:string;name:string}>;
  const communities = db.prepare("SELECT slug,name,descr FROM communities WHERE status='active' AND visibility='open' AND " + communityMatch.where + " ORDER BY CASE WHEN LOWER(name) LIKE ? THEN 0 WHEN LOWER(descr) LIKE ? THEN 1 ELSE 2 END, updated DESC LIMIT 8").all(...communityMatch.params, like, like) as Array<{slug:string;name:string;descr:string}>;
  const ads = db.prepare("SELECT id,title,body,city,country FROM ads WHERE status='active' AND expires>? AND " + adMatch.where + " ORDER BY CASE WHEN LOWER(title) LIKE ? THEN 0 ELSE 1 END, (pinned_until>?) DESC,id DESC LIMIT 8").all(Date.now(), ...adMatch.params, like, Date.now()) as Array<{id:number;title:string;body:string;city:string;country:string}>;
  const services = db.prepare("SELECT id,kind,title,body,category FROM service_listings WHERE status='active' AND " + serviceMatch.where + " ORDER BY CASE WHEN LOWER(title) LIKE ? THEN 0 ELSE 1 END, created DESC LIMIT 8").all(...serviceMatch.params, like) as Array<{id:number;kind:string;title:string;body:string;category:string}>;
  return {
    profiles: profiles.map((x) => ({ id:"profile-"+x.name, type:"profile", title:"@"+x.name, description:clean(x.bio,240), url:"/u/?name="+encodeURIComponent(x.name), source:"HiMeet" })),
    posts: posts.map((x) => ({ id:"post-"+x.id, type:"post", title:"Публикация · @"+x.name, description:clean(x.text,260), url:"/post/?id="+x.id, source:"HiMeet" })),
    communities: communities.map((x) => ({ id:"community-"+x.slug, type:"community", title:x.name, description:clean(x.descr,240), url:"/community/?slug="+encodeURIComponent(x.slug), source:"HiMeet" })),
    ads: ads.map((x) => ({ id:"ad-"+x.id, type:"ad", title:x.title, description:clean([x.city,x.country,x.body].filter(Boolean).join(" · "),260), url:"/ads/item/?id="+x.id, source:"HiMeet" })),
    services: services.map((x) => ({ id:"service-"+x.id, type:"service", title:x.title, description:clean([x.category,x.body].filter(Boolean).join(" · "),260), url:"/services/?id="+x.id, source:"HiMeet" })),
  };
}

export async function handleUnifiedSearch(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  if (url.pathname !== "/api/search" || req.method !== "GET") return false;
  const out = (code:number, data:unknown) => { res.writeHead(code, { "Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store" }); res.end(JSON.stringify(data)); return true; };
  const query = clean(url.searchParams.get("q"), 80);
  const mode = url.searchParams.get("mode") === "web" ? "web" : "all";
  const lang = clean(url.searchParams.get("lang"), 5).toLowerCase();
  if (query.length < 2) return out(400, { ok:false, error:"query_too_short" });
  const ip = clean(req.headers["x-forwarded-for"] || req.socket.remoteAddress, 80).split(",")[0];
  const now = Date.now(), hit = ipHits.get(ip);
  if (hit && now-hit.at < 60000 && hit.count >= 20) return out(429, {ok:false,error:"rate_limited"});
  if (!hit || now-hit.at >= 60000) ipHits.set(ip,{at:now,count:1}); else hit.count++;
  try {
    const internal = mode === "web" ? {} : searchInternal(query);
    let web: Result[] = [];
    let webError = false;
    if (mode === "web" || mode === "all") {
      try { web = await searchWeb(query, lang); } catch { webError = true; }
    }
    return out(200, { ok:true, query, mode, internal, web, webError, translation:{available:true, originalPreserved:true, endpoint:"/api/page-translate"} });
  } catch {
    return out(500, {ok:false,error:"search_failed"});
  }
}
