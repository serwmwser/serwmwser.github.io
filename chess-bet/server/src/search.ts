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

function externalSearchUrl(query: string, lang: string) {
  const url = new URL("https://html.duckduckgo.com/html/");
  url.searchParams.set("q", query);
  const regions: Record<string,string> = { en:"us-en", ru:"ru-ru", de:"de-de", fr:"fr-fr", es:"es-es", pt:"br-pt", zh:"cn-zh", ja:"jp-jp", ko:"kr-kr", hi:"in-en", ar:"xa-ar", tr:"tr-tr", pl:"pl-pl", uk:"ua-uk", uz:"uz-uz", ro:"ro-ro", nl:"nl-nl" };
  url.searchParams.set("kl", regions[lang] || "wt-wt");
  return url;
}

async function searchWeb(query: string, lang: string): Promise<Result[]> {
  const response = await fetch(externalSearchUrl(query, lang), {
    headers: { "user-agent": "Mozilla/5.0 (compatible; HiMeetSearch/1.0)", accept: "text/html" },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error("web_search_unavailable");
  const html = await response.text();
  const anchors = [...html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];
  if (!anchors.length) throw new Error("web_search_no_results_or_blocked");
  const results: Result[] = [];
  for (const match of anchors.slice(0, 10)) {
    let href = decode(match[1]);
    try {
      const parsed = new URL(href, "https://duckduckgo.com");
      const redirect = parsed.searchParams.get("uddg");
      if (redirect) href = decodeURIComponent(redirect);
      const target = new URL(href);
      if (!["http:", "https:"].includes(target.protocol)) continue;
      const title = clean(decode(match[2]), 180);
      if (!title) continue;
      const start = Math.max(0, (match.index || 0) - 100);
      const region = html.slice(start, (match.index || 0) + match[0].length + 1800);
      const snippetMatch = region.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/[^>]+>/i);
      results.push({ id: "web-" + results.length, type: "web", title, description: clean(decode(snippetMatch?.[1] || ""), 360), url: target.toString(), source: target.hostname });
    } catch { /* пропускаем некорректные ссылки */ }
  }
  return results;
}

function searchInternal(q: string): Record<string, Result[]> {
  const like = "%" + q.replace(/[\\%_]/g, "") + "%";
  const profiles = db.prepare("SELECT name,bio FROM users WHERE banned=0 AND (name LIKE ? OR bio LIKE ?) ORDER BY created DESC LIMIT 8").all(like, like) as Array<{name:string;bio:string}>;
  const posts = db.prepare("SELECT p.id,p.text,u.name FROM posts p JOIN users u ON u.addr=p.addr WHERE p.deleted=0 AND u.banned=0 AND p.text LIKE ? ORDER BY p.id DESC LIMIT 8").all(like) as Array<{id:number;text:string;name:string}>;
  const communities = db.prepare("SELECT slug,name,descr FROM communities WHERE status='active' AND visibility='open' AND (name LIKE ? OR descr LIKE ? OR slug LIKE ?) ORDER BY updated DESC LIMIT 8").all(like, like, like) as Array<{slug:string;name:string;descr:string}>;
  const ads = db.prepare("SELECT id,title,body,city,country FROM ads WHERE status='active' AND expires>? AND (title LIKE ? OR body LIKE ?) ORDER BY (pinned_until>?) DESC,id DESC LIMIT 8").all(Date.now(), like, like, Date.now()) as Array<{id:number;title:string;body:string;city:string;country:string}>;
  const services = db.prepare("SELECT id,kind,title,body,category FROM service_listings WHERE status='active' AND (title LIKE ? OR body LIKE ? OR category LIKE ?) ORDER BY created DESC LIMIT 8").all(like, like, like) as Array<{id:number;kind:string;title:string;body:string;category:string}>;
  return {
    profiles: profiles.map((x) => ({ id:"profile-"+x.name, type:"profile", title:"@"+x.name, description:clean(x.bio,240), url:"/u/?name="+encodeURIComponent(x.name), source:"HiMeet" })),
    posts: posts.map((x) => ({ id:"post-"+x.id, type:"post", title:"Публикация · @"+x.name, description:clean(x.text,260), url:"/feed/", source:"HiMeet" })),
    communities: communities.map((x) => ({ id:"community-"+x.slug, type:"community", title:x.name, description:clean(x.descr,240), url:"/communities/?q="+encodeURIComponent(x.name), source:"HiMeet" })),
    ads: ads.map((x) => ({ id:"ad-"+x.id, type:"ad", title:x.title, description:clean([x.city,x.country,x.body].filter(Boolean).join(" · "),260), url:"/ads/?q="+encodeURIComponent(x.title), source:"HiMeet" })),
    services: services.map((x) => ({ id:"service-"+x.id, type:"service", title:x.title, description:clean([x.category,x.body].filter(Boolean).join(" · "),260), url:"/services/?q="+encodeURIComponent(x.title), source:"HiMeet" })),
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
