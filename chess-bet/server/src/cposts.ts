// Посты сообщества: пишет владелец (или администратор); в обычных сообществах (не главном) писать, ставить лайки и комментировать могут и участники
// с действующим доступом. До 1500 знаков, до 3 фото; видео (YouTube, Vimeo, RuTube) и ссылку добавляет только владелец.
// В закрытых сообществах посты видят только участники с действующим доступом.
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import Database from "better-sqlite3";
import { hasAccess, parseVideo } from "./communities.js";
import { CPOST_MICRO, tchOnCommunityPost } from "./tch.js";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 3000");
db.exec(`
CREATE TABLE IF NOT EXISTS cposts(
  id INTEGER PRIMARY KEY AUTOINCREMENT, community TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', photos TEXT NOT NULL DEFAULT '[]',
  video TEXT NOT NULL DEFAULT '', thumb TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL, updated INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS cp_com ON cposts(community, deleted, id);
CREATE TABLE IF NOT EXISTS cpost_likes(post INTEGER NOT NULL, addr TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(post, addr));
CREATE TABLE IF NOT EXISTS cpost_comments(
  id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER NOT NULL, addr TEXT NOT NULL, text TEXT NOT NULL,
  created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS cpc_post ON cpost_comments(post, deleted, id);
`);
// автор поста (у старых постов пусто = автор владелец сообщества)
if (!(db.prepare("PRAGMA table_info(cposts)").all() as { name: string }[]).some((c) => c.name === "author")) {
  db.exec("ALTER TABLE cposts ADD COLUMN author TEXT NOT NULL DEFAULT ''");
}

const MAX_TEXT = 1500, MAX_PHOTOS = 3, PAGE = 20, MAX_COMMENT = 500, COMMENTS_PAGE = 30, DAY = 86400000;
const MAIN = "himeet"; // в общей ленте HiMeet писать может любой вошедший; в остальных сообществах — владелец, администратор и участники с доступом
const ADMINS = new Set((process.env.MOD_ADMIN || "").split(",").map((s) => s.trim().toLowerCase()).filter((s) => /^0x[0-9a-f]{40}$/.test(s)));
const isAdm = (a: string) => !!a && ADMINS.has(a.toLowerCase());
type Post = { id: number; community: string; text: string; photos: string; video: string; thumb: string; link: string; created: number; updated: number; deleted: number; author: string };
type PostRow = Post & { auth: string; aname: string | null; aavatar: string | null; likes: number; comments: number; liked: number };
type CommentRow = { id: number; addr: string; text: string; created: number; name: string | null; avatar: string | null };

const cleanText = (s: unknown, max: number) =>
  String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E]/g, "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, max);
const IMG_RE = /^(https:\/\/[^\s"'<>]{3,300}|\/media\/[A-Za-z0-9._-]{3,80})$/;
const LINK_RE = /^https:\/\/[^\s"'<>]{4,300}$/;
// Ролик, аудио «Блогер-студии» и обложка — только файлы с нашего /media (см. server/src/media.ts, /api/upload-video, /api/upload-audio)
const MEDIA_VIDEO_RE = /^\/media\/[a-f0-9]{20}\.(mp4|webmv)$/;
const MEDIA_AUDIO_RE = /^\/media\/[a-f0-9]{20}\.(mp3|wav|m4a|ogg|webm)$/;
const MEDIA_LOCAL_RE = /^\/media\/[a-f0-9]{20}\.(mp4|webmv|mp3|wav|m4a|ogg|webm)$/;
const MEDIA_THUMB_RE = /^\/media\/[a-f0-9]{20}\.(jpg|png|webp)$/;
const communityRow = (slug: string) => db.prepare("SELECT slug, owner, visibility, status FROM communities WHERE slug=?").get(slug) as { slug: string; owner: string; visibility: string; status: string } | undefined;
const canManage = (viewer: string, owner: string) => !!viewer && (isAdm(viewer) || (!!owner && owner.toLowerCase() === viewer.toLowerCase()));

const hits = new Map<string, { n: number; t: number }>();
function limited(key: string, max: number, ms: number): boolean {
  const now = Date.now(); const h = hits.get(key);
  if (!h || now - h.t > ms) { hits.set(key, { n: 1, t: now }); if (hits.size > 20000) hits.clear(); return false; }
  h.n++; return h.n > max;
}
function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0;
    req.on("data", (c: Buffer) => { size += c.length; if (size > 20000) { reject(new Error("too_big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(new Error("bad_json")); } });
    req.on("error", () => reject(new Error("bad_json")));
  });
}
const shortAddr = (a: string) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
const same = (a: string, b: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
const shape = (r: PostRow, viewer: string, manage: boolean) => {
  let photos: string[] = [];
  try { const a = JSON.parse(r.photos || "[]"); if (Array.isArray(a)) photos = a.filter((x) => typeof x === "string"); } catch { /* пусто */ }
  return {
    id: r.id, community: r.community, text: r.text, photos, video: r.video, thumb: r.thumb, link: r.link, created: r.created, edited: r.updated > r.created,
    author: { name: r.aname || shortAddr(r.auth), avatar: r.aavatar || "" }, likes: r.likes, comments: r.comments, liked: !!r.liked,
    mine: same(r.auth, viewer), canEdit: manage || same(r.auth, viewer),
  };
};
const POST_SQL = `SELECT p.*, COALESCE(NULLIF(p.author,''), c.owner) AS auth, u.name AS aname, u.avatar AS aavatar,
  (SELECT COUNT(*) FROM cpost_likes l WHERE l.post=p.id) AS likes,
  (SELECT COUNT(*) FROM cpost_comments k WHERE k.post=p.id AND k.deleted=0) AS comments,
  (SELECT COUNT(*) FROM cpost_likes l WHERE l.post=p.id AND lower(l.addr)=lower(@v)) AS liked
  FROM cposts p JOIN communities c ON c.slug=p.community
  LEFT JOIN users u ON lower(u.addr)=lower(COALESCE(NULLIF(p.author,''), c.owner))`;
const loadPost = (id: number, viewer: string) => db.prepare(POST_SQL + " WHERE p.id=@id").get({ id, v: viewer }) as PostRow | undefined;
const cshape = (r: CommentRow, viewer: string, manage: boolean) => ({
  id: r.id, name: r.name || shortAddr(r.addr), avatar: r.avatar || "", text: r.text, created: r.created, mine: same(r.addr, viewer), canDelete: manage || same(r.addr, viewer),
});
const cleanComment = (s: unknown) => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E]/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_COMMENT);

// ---- Рейтинг сообщества считается по токенам TCH, реально начисленным за посты в этом сообществе (журнал tch_log, ключ «cp:<id поста>»).
const LEVELS = [0, 10_000, 50_000, 150_000, 500_000]; // порог в микро-TCH для уровней 1…5 (0,01 / 0,05 / 0,15 / 0,5 TCH)
const levelOf = (micro: number) => { let l = 1; for (let i = 1; i < LEVELS.length; i++) if (micro >= LEVELS[i]) l = i + 1; return l; };
const nextLevelAt = (micro: number) => LEVELS.find((t) => t > micro) ?? 0; // 0 = высший уровень
function earned(slug: string, since: number): Map<string, number> {
  const rows = db.prepare(`SELECT lower(l.addr) AS a, SUM(l.micro) AS m FROM tch_log l JOIN cposts p ON l.call_id='cp:'||p.id
    WHERE p.community=? AND l.kind='post' AND l.created>=? GROUP BY a`).all(slug, since) as { a: string; m: number }[];
  return new Map(rows.map((r) => [r.a, r.m]));
}

export async function handleCposts(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  const p = url.pathname;
  if (!p.startsWith("/api/cposts")) return false;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const bad = (e: string, code = 400) => out(code, { ok: false, error: e });
  try {
    if (req.method === "GET" && p === "/api/cposts") {
      const slug = String(url.searchParams.get("community") || "").toLowerCase().slice(0, 30);
      const c = communityRow(slug);
      if (!c || c.status !== "active") return bad("not_found", 404);
      const manage = canManage(viewer, c.owner);
      if (c.visibility !== "open" && !manage && !hasAccess(slug, viewer)) return out(200, { ok: true, items: [], manage: false, canPost: false, locked: true, more: false });
      const before = Number(url.searchParams.get("before")) || 0;
      const rows = db.prepare(POST_SQL + ` WHERE p.community=@s AND p.deleted=0 ${before ? "AND p.id<@b" : ""} ORDER BY p.id DESC LIMIT @n`)
        .all({ s: slug, v: viewer, b: before, n: PAGE + 1 }) as PostRow[];
      // писать может владелец, участник сообщества или любой вошедший — в общей ленте HiMeet (MAIN)
      const canPost = manage || slug === MAIN || hasAccess(slug, viewer);
      return out(200, { ok: true, items: rows.slice(0, PAGE).map((r) => shape(r, viewer, manage)), manage, canPost, locked: false, more: rows.length > PAGE });
    }
    if (req.method === "POST" && p === "/api/cposts/save") {
      if (!viewer) return bad("auth", 401);
      if (limited("cp:" + viewer, 40, 3600000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const id = Number(m.id) || 0;
      let slug = String(m.community ?? "").toLowerCase().slice(0, 30);
      const old = id ? (db.prepare("SELECT * FROM cposts WHERE id=? AND deleted=0").get(id) as Post | undefined) : undefined;
      if (id && !old) return bad("not_found", 404);
      if (old) slug = old.community;
      const c = communityRow(slug);
      if (!c || c.status !== "active") return bad("not_found", 404);
      const mgr = canManage(viewer, c.owner);
      if (old) { if (!mgr && !same(old.author, viewer)) return bad("forbidden", 403); }
      else if (!mgr) {
        if (slug !== MAIN && !hasAccess(slug, viewer)) return bad("forbidden", 403);
        if (limited("cpm:" + viewer, 10, 3600000)) return bad("slow_down", 429);
      }
      const text = cleanText(m.text, MAX_TEXT);
      const photosIn = Array.isArray(m.photos) ? m.photos.map((x) => String(x ?? "").trim()).filter(Boolean) : [];
      if (photosIn.length > MAX_PHOTOS || photosIn.some((x) => !IMG_RE.test(x))) return bad("bad_photos");
      let video = "", thumb = "";
      // Ролик или аудио из «Блогер-студии» приходит уже загруженным файлом /media/<hash>.(mp4|webmv|mp3|wav|m4a|ogg|webm) — его может приложить любой, кому можно писать.
      // Внешние ссылки (YouTube/Vimeo/RuTube) и ссылка-кнопка по-прежнему только у владельца сообщества.
      const vIn = String(m.video ?? "").trim();
      if (MEDIA_VIDEO_RE.test(vIn) || MEDIA_AUDIO_RE.test(vIn)) { video = vIn; thumb = MEDIA_VIDEO_RE.test(vIn) && MEDIA_THUMB_RE.test(String(m.thumb ?? "").trim()) ? String(m.thumb).trim() : ""; }
      else if (mgr && vIn) { const pv = parseVideo(vIn); if (!pv) return bad("bad_video"); video = pv.url; thumb = pv.thumb; }
      else if (vIn) return bad("bad_video");
      let link = mgr ? String(m.link ?? "").trim() : "";
      if (mgr && link && !LINK_RE.test(link)) return bad("bad_link");
      // участник редактирует свой пост: встроенное видео и ссылку владельца не стираем; свой загруженный ролик можно заменить, но не стереть пустым полем
      if (!mgr && old && old.video) {
        if (!MEDIA_LOCAL_RE.test(old.video)) { video = old.video; thumb = old.thumb; link = old.link; }
        else if (!video) { video = old.video; thumb = old.thumb; }
      }
      if (!text && !photosIn.length && !video && !link) return bad("empty");
      const now = Date.now();
      if (old) {
        db.prepare("UPDATE cposts SET text=?, photos=?, video=?, thumb=?, link=?, updated=? WHERE id=?").run(text, JSON.stringify(photosIn), video, thumb, link, now, old.id);
        return out(200, { ok: true, post: shape(loadPost(old.id, viewer)!, viewer, mgr) });
      }
      const r = db.prepare("INSERT INTO cposts(community,text,photos,video,thumb,link,created,updated,author) VALUES(?,?,?,?,?,?,?,?,?)").run(slug, text, JSON.stringify(photosIn), video, thumb, link, now, now, viewer);
      const newId = Number(r.lastInsertRowid);
      const reward = tchOnCommunityPost(viewer, newId, text) ? CPOST_MICRO : 0; // сколько микро-TCH начислено за пост (0 = не начислено)
      return out(200, { ok: true, post: shape(loadPost(newId, viewer)!, viewer, mgr), tch: reward });
    }
    if (req.method === "POST" && p === "/api/cposts/delete") {
      if (!viewer) return bad("auth", 401);
      const m = await readBody(req);
      const old = db.prepare("SELECT * FROM cposts WHERE id=? AND deleted=0").get(Number(m.id) || 0) as Post | undefined;
      if (!old) return bad("not_found", 404);
      const c = communityRow(old.community);
      if (!c || !(canManage(viewer, c.owner) || same(old.author, viewer))) return bad("forbidden", 403);
      db.prepare("UPDATE cposts SET deleted=1 WHERE id=?").run(old.id);
      return out(200, { ok: true });
    }
    // лайк: ставит и снимает участник с доступом (повторный запрос снимает)
    if (req.method === "POST" && p === "/api/cposts/like") {
      if (!viewer) return bad("auth", 401);
      if (limited("cpl:" + viewer, 120, 60000)) return bad("slow_down", 429);
      const m = await readBody(req);
      const post = db.prepare("SELECT * FROM cposts WHERE id=? AND deleted=0").get(Number(m.id) || 0) as Post | undefined;
      if (!post || !hasAccess(post.community, viewer)) return bad(post ? "forbidden" : "not_found", post ? 403 : 404);
      const had = db.prepare("DELETE FROM cpost_likes WHERE post=? AND lower(addr)=lower(?)").run(post.id, viewer).changes > 0;
      if (!had) db.prepare("INSERT OR IGNORE INTO cpost_likes(post,addr,created) VALUES(?,?,?)").run(post.id, viewer, Date.now());
      const n = (db.prepare("SELECT COUNT(*) AS n FROM cpost_likes WHERE post=?").get(post.id) as { n: number }).n;
      return out(200, { ok: true, liked: !had, likes: n });
    }
    // комментарии: читают все, кто видит пост; пишут участники с доступом
    if (req.method === "GET" && p === "/api/cposts/comments") {
      const post = db.prepare("SELECT * FROM cposts WHERE id=? AND deleted=0").get(Number(url.searchParams.get("post")) || 0) as Post | undefined;
      const c = post ? communityRow(post.community) : undefined;
      if (!post || !c || c.status !== "active") return bad("not_found", 404);
      const manage = canManage(viewer, c.owner);
      if (c.visibility !== "open" && !manage && !hasAccess(post.community, viewer)) return bad("forbidden", 403);
      const after = Number(url.searchParams.get("after")) || 0;
      const rows = db.prepare(`SELECT k.id,k.addr,k.text,k.created,u.name,u.avatar FROM cpost_comments k LEFT JOIN users u ON lower(u.addr)=lower(k.addr)
        WHERE k.post=? AND k.deleted=0 AND k.id>? AND (u.banned IS NULL OR u.banned=0) ORDER BY k.id ASC LIMIT ?`).all(post.id, after, COMMENTS_PAGE + 1) as CommentRow[];
      return out(200, { ok: true, comments: rows.slice(0, COMMENTS_PAGE).map((r) => cshape(r, viewer, manage)), more: rows.length > COMMENTS_PAGE });
    }
    if (req.method === "POST" && p === "/api/cposts/comment") {
      if (!viewer) return bad("auth", 401);
      const m = await readBody(req);
      const post = db.prepare("SELECT * FROM cposts WHERE id=? AND deleted=0").get(Number(m.post) || 0) as Post | undefined;
      if (!post || !hasAccess(post.community, viewer)) return bad(post ? "forbidden" : "not_found", post ? 403 : 404);
      const text = cleanComment(m.text);
      if (!text) return bad("empty");
      if ((text.match(/https?:\/\//gi) || []).length > 2) return bad("too_many_links");
      if (limited("cpc:" + viewer, 10, 60000) || limited("cpcday:" + viewer, 200, DAY)) return bad("slow_down", 429);
      const r = db.prepare("INSERT INTO cpost_comments(post,addr,text,created) VALUES(?,?,?,?)").run(post.id, viewer, text, Date.now());
      const row = db.prepare("SELECT k.id,k.addr,k.text,k.created,u.name,u.avatar FROM cpost_comments k LEFT JOIN users u ON lower(u.addr)=lower(k.addr) WHERE k.id=?").get(Number(r.lastInsertRowid)) as CommentRow;
      const n = (db.prepare("SELECT COUNT(*) AS n FROM cpost_comments WHERE post=? AND deleted=0").get(post.id) as { n: number }).n;
      return out(200, { ok: true, comment: cshape(row, viewer, canManage(viewer, communityRow(post.community)?.owner || "")), count: n });
    }
    if (req.method === "POST" && p === "/api/cposts/comment_delete") {
      if (!viewer) return bad("auth", 401);
      const m = await readBody(req);
      const row = db.prepare("SELECT k.id,k.addr,k.post,p.community FROM cpost_comments k JOIN cposts p ON p.id=k.post WHERE k.id=? AND k.deleted=0").get(Number(m.id) || 0) as { id: number; addr: string; post: number; community: string } | undefined;
      if (!row) return bad("not_found", 404);
      const c = communityRow(row.community);
      if (!c || !(same(row.addr, viewer) || canManage(viewer, c.owner))) return bad("forbidden", 403);
      db.prepare("UPDATE cpost_comments SET deleted=1 WHERE id=?").run(row.id);
      const n = (db.prepare("SELECT COUNT(*) AS n FROM cpost_comments WHERE post=? AND deleted=0").get(row.post) as { n: number }).n;
      return out(200, { ok: true, count: n });
    }
    // ---- рейтинг и участники (patch132): видят те же, кто видит посты сообщества
    if (req.method === "GET" && (p === "/api/cposts/leaders" || p === "/api/cposts/members")) {
      const slug = String(url.searchParams.get("community") || "").toLowerCase().slice(0, 30);
      const c = communityRow(slug);
      if (!c || c.status !== "active") return bad("not_found", 404);
      if (c.visibility !== "open" && !canManage(viewer, c.owner) && !hasAccess(slug, viewer)) return bad("forbidden", 403);
      const all = earned(slug, 0);
      const userOf = (a: string) => db.prepare("SELECT name, avatar, banned FROM users WHERE lower(addr)=?").get(a) as { name: string; avatar: string; banned: number } | undefined;
      if (p === "/api/cposts/leaders") {
        const month = earned(slug, Date.now() - 30 * DAY);
        const items: { name: string; avatar: string; tch: number; level: number }[] = [];
        for (const [a, micro] of [...month.entries()].filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1])) {
          const u = userOf(a);
          if (!u || u.banned) continue;
          items.push({ name: u.name, avatar: u.avatar || "", tch: micro, level: levelOf(all.get(a) || 0) });
          if (items.length >= 20) break;
        }
        const mine = all.get(viewer.toLowerCase()) || 0;
        return out(200, { ok: true, items, me: viewer ? { tch: mine, level: levelOf(mine), next: nextLevelAt(mine) } : null });
      }
      const rows = db.prepare(`SELECT lower(m.addr) AS a, m.role, m.joined, u.name, u.avatar FROM community_members m
        LEFT JOIN users u ON lower(u.addr)=lower(m.addr)
        WHERE m.community=? AND m.state='active' AND (m.expires=0 OR m.expires>?) AND (u.banned IS NULL OR u.banned=0) LIMIT 500`).all(slug, Date.now()) as { a: string; role: string; joined: number; name: string | null; avatar: string | null }[];
      const items = rows.filter((r) => r.name).map((r) => ({ name: r.name as string, avatar: r.avatar || "", role: r.role, joined: r.joined, tch: all.get(r.a) || 0, level: levelOf(all.get(r.a) || 0) }))
        .sort((x, y) => (y.role === "owner" ? 1 : 0) - (x.role === "owner" ? 1 : 0) || y.tch - x.tch || x.joined - y.joined).slice(0, 200);
      return out(200, { ok: true, items });
    }
    return bad("not_found", 404);
  } catch (e) {
    const m = (e as Error)?.message;
    return bad(m === "too_big" || m === "bad_json" ? m : "error", m === "too_big" ? 413 : 400);
  }
}
