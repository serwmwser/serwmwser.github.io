// Соцсеть: профили, подписки, посты, лента, лайки. База SQLite, вход по подписи кошелька (бесплатно, без транзакций).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type http from "node:http";
import Database from "better-sqlite3";
import { ethers } from "ethers";
import { checkSession } from "./session.js";
import { tchOnPost } from "./tch.js";

// Источник реального присутствия задаётся серверной точкой входа из WebSocket звонков.
let onlinePresence: (addr: string) => boolean = () => false;
export function setPresenceResolver(resolve: (addr: string) => boolean) { onlinePresence = resolve; }

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
const KEY_FILE = process.env.SOCIAL_KEY_FILE || "./data/social.key";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  addr TEXT PRIMARY KEY, name TEXT UNIQUE COLLATE NOCASE NOT NULL,
  bio TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '', banner TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, banned INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY AUTOINCREMENT, addr TEXT NOT NULL, text TEXT NOT NULL,
  media TEXT NOT NULL DEFAULT '[]', link TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS posts_addr ON posts(addr, id);
CREATE TABLE IF NOT EXISTS follows(a TEXT NOT NULL, b TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(a, b));
CREATE INDEX IF NOT EXISTS follows_b ON follows(b);
CREATE TABLE IF NOT EXISTS likes(post INTEGER NOT NULL, addr TEXT NOT NULL, PRIMARY KEY(post, addr));
CREATE TABLE IF NOT EXISTS comments(
  id INTEGER PRIMARY KEY AUTOINCREMENT, post INTEGER NOT NULL, addr TEXT NOT NULL, text TEXT NOT NULL,
  created INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS comments_post ON comments(post, id);
CREATE TABLE IF NOT EXISTS login_links(alt TEXT PRIMARY KEY, main TEXT NOT NULL, created INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS login_links_main ON login_links(main);
CREATE TABLE IF NOT EXISTS contacts(a TEXT NOT NULL, b TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(a,b));
CREATE INDEX IF NOT EXISTS contacts_a ON contacts(a, created);
`);

/** Основной профиль для адреса входа: если этот способ входа привязан к другому профилю, возвращает его адрес */
export function mainOf(addr: string): string {
  const r = db.prepare("SELECT main FROM login_links WHERE alt=?").get(addr) as { main: string } | undefined;
  return r ? r.main : addr;
}

try { db.exec("ALTER TABLE posts ADD COLUMN edited INTEGER NOT NULL DEFAULT 0"); } catch { /* колонка уже есть */ }
try { db.exec("ALTER TABLE posts ADD COLUMN link TEXT NOT NULL DEFAULT ''"); } catch { /* колонка уже есть */ } // ссылка к посту ленты
try { db.exec("ALTER TABLE users ADD COLUMN langs TEXT NOT NULL DEFAULT ''"); } catch { /* колонка уже есть */ } // HiMeet langs
try { db.exec("ALTER TABLE users ADD COLUMN interests TEXT NOT NULL DEFAULT ''"); } catch { /* колонка уже есть */ } // HiMeet interests
try { db.exec("ALTER TABLE users ADD COLUMN seen_at INTEGER NOT NULL DEFAULT 0"); } catch { /* колонка уже есть */ } // HiMeet seen
try { db.exec("ALTER TABLE users ADD COLUMN socials TEXT NOT NULL DEFAULT ''"); } catch { /* колонка уже есть */ } // визитка: Telegram, VK, X, Instagram
// Активность: пишем в базу не чаще раза в минуту на пользователя
const seenMap = new Map<string, number>();
function touchSeen(addr: string): void {
  const now = Date.now();
  if (now - (seenMap.get(addr) ?? 0) < 60000) return;
  seenMap.set(addr, now);
  if (seenMap.size > 50000) seenMap.clear();
  try { db.prepare("UPDATE users SET seen_at=? WHERE addr=?").run(now, addr); } catch { /* не критично */ }
}
// 2 = подтверждённое активное WebSocket-соединение; 1 = был(а) недавно (до 24 ч); 0 = не показываем.
// seen_at отражает последнюю активность API и сам по себе не доказывает, что пользователь сейчас онлайн.
function presenceOf(seen?: number, addr?: string): number {
  if (addr && onlinePresence(addr)) return 2;
  const d = Date.now() - (seen || 0);
  return !seen ? 0 : d < 86400000 ? 1 : 0;
}

// Секрет для токенов входа: создаётся один раз и хранится в data/
let SECRET = "";
try { SECRET = fs.readFileSync(KEY_FILE, "utf8").trim(); } catch { /* ещё нет */ }
if (!SECRET) { SECRET = crypto.randomBytes(32).toString("hex"); fs.writeFileSync(KEY_FILE, SECRET, { mode: 0o600 }); }

const TOKEN_DAYS = 14;
const NAME_RE = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set(["admin", "administrator", "support", "chessbet", "chess_bet", "official", "moderator", "mod", "root", "system", "null", "undefined", "api", "www"]);
const POST_MAX = 500;
const PAGE = 20;

const sign = (s: string) => crypto.createHmac("sha256", SECRET).update(s).digest("hex").slice(0, 40);
const makeToken = (addr: string) => {
  const exp = Date.now() + TOKEN_DAYS * 86400000;
  return `${addr}.${exp}.${sign(`${addr}.${exp}`)}`;
};
export function viewerOf(req: http.IncomingMessage): string {
  const w = String(req.headers["x-wallet"] || "").toLowerCase(); // общий токен сайта: одна подпись на 14 дней
  if (w) {
    const h0 = String(req.headers.authorization || "");
    if (!/^0x[0-9a-f]{40}$/.test(w) || !checkSession(w, h0.startsWith("Bearer ") ? h0.slice(7) : "")) return "";
    const mw = mainOf(w); // привязанный вход работает как основной профиль
    const row = db.prepare("SELECT banned,name FROM users WHERE addr=?").get(mw) as { banned: number; name: string } | undefined;
    if (row?.banned) return "";
    if (!row) ensureUser(mw); else if (AUTO_RE.test(row.name)) seedFromLegacy(mw);
    touchSeen(mw);
    return mw;
  }
  const h = String(req.headers.authorization || "");
  const t = h.startsWith("Bearer ") ? h.slice(7) : "";
  const [addr, exp, mac] = t.split(".");
  if (!addr || !exp || !mac || Number(exp) < Date.now()) return "";
  const good = sign(`${addr}.${exp}`);
  if (mac.length !== good.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(good))) return "";
  const u = db.prepare("SELECT banned FROM users WHERE addr=?").get(addr) as { banned: number } | undefined;
  if (u && !u.banned) { touchSeen(addr); return addr; }
  return "";
}

// Вызовы входа (одноразовые тексты для подписи)
const challenges = new Map<string, { addr: string; exp: number }>();
const loginText = (addr: string, nonce: string) =>
  `HiMeet: вход в соцсеть\nКошелёк: ${addr}\nКод: ${nonce}\nПодпись бесплатна и не тратит деньги.`;

// Ограничение частоты действий
const hits = new Map<string, number[]>();
function limited(key: string, max: number, ms: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < ms);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 20000) hits.clear();
  return false;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of challenges) if (v.exp < now) challenges.delete(k);
}, 60000).unref();

const clean = (s: unknown, max: number) =>
  String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E]/g, "").trim().slice(0, max);
/** Ссылка к посту ленты: только https, без пробелов и кавычек (как в постах сообществ) */
const LINK_RE = /^https:\/\/[^\s"'<>]{4,300}$/;

type U = { addr: string; name: string; bio: string; country: string; link: string; avatar: string; banner: string; created: number; langs?: string; interests?: string; seen_at?: number; socials?: string };
const userByName = (n: string) => db.prepare("SELECT * FROM users WHERE name=? AND banned=0").get(n) as U | undefined;
const userByAddr = (a: string) => db.prepare("SELECT * FROM users WHERE addr=? AND banned=0").get(a) as U | undefined;

const AUTO_RE = /^u[0-9a-f]{8}$/;
export type Legacy = { name?: string; bio?: string; link?: string; avatar?: string };
let legacyGet: (addr: string) => Legacy | null = () => null;
let legacyOwner: (name: string) => string = () => "";
/** index.ts подключает старые профили игроков: данные для первого входа и занятые ники */
export function setLegacy(get: (addr: string) => Legacy | null, owner: (name: string) => string) { legacyGet = get; legacyOwner = owner; }
/** Ник и аватар для партий: единый профиль соцсети */
export function socialPublic(addr: string): { name: string; avatar: string } | null {
  const u = userByAddr(String(addr).toLowerCase());
  return u ? { name: u.name, avatar: u.avatar } : null;
}
export const socialNameOwner = (name: string): string => userByName(String(name).toLowerCase())?.addr ?? "";

const MEDIA_DIR = process.env.MEDIA_DIR || "./data/media";
/** Старый аватар (data:image/...;base64) -> файл на сервере, возвращает путь /media/... */
function saveDataImage(d: string): string {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(d || "");
  if (!m) return "";
  const buf = Buffer.from(m[2], "base64");
  if (buf.length < 100 || buf.length > 400_000) return "";
  const name = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 20) + "." + (m[1] === "jpeg" ? "jpg" : m[1]);
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const f = path.join(MEDIA_DIR, name);
  if (!fs.existsSync(f)) { fs.writeFileSync(f + ".tmp", buf); fs.renameSync(f + ".tmp", f); }
  return "/media/" + name;
}
/** Переносит ник, «о себе», ссылку и аватар из старого профиля кабинета (один раз, пока ник автоматический) */
function seedFromLegacy(addr: string) {
  const l = legacyGet(addr);
  const u = userByAddr(addr);
  if (!l || !u || !AUTO_RE.test(u.name)) return;
  const name = clean(l.name, 20).toLowerCase();
  const nameOk = NAME_RE.test(name) && !RESERVED.has(name) && !userByName(name);
  const link = /^https:\/\/[^\s]+$/i.test(clean(l.link, 120)) ? clean(l.link, 120) : "";
  let avatar = u.avatar;
  try { avatar = u.avatar || saveDataImage(String(l.avatar || "")); } catch { /* без аватара */ }
  db.prepare("UPDATE users SET name=?, bio=?, link=?, avatar=? WHERE addr=?").run(nameOk ? name : u.name, clean(l.bio, 160) || u.bio, link || u.link, avatar, addr);
}

function ensureUser(addr: string): U {
  const ex = userByAddr(addr);
  if (ex) return ex;
  let name = "u" + addr.slice(2, 10);
  for (let i = 0; userByName(name) && i < 5; i++) name = "u" + crypto.randomBytes(4).toString("hex");
  db.prepare("INSERT INTO users(addr,name,created) VALUES(?,?,?)").run(addr, name, Date.now());
  seedFromLegacy(addr);
  return userByAddr(addr)!;
}

const LANG_CODES = new Set(["en", "ru", "es", "de", "fr", "it", "pt", "zh", "ja", "ko", "ar", "tr", "pl", "uk", "hi"]);
const langsOf = (s: string | undefined) => String(s ?? "").split(",").filter((x) => LANG_CODES.has(x));
const INTEREST_CODES = new Set(["travel", "music", "movies", "books", "sport", "games", "chess", "food", "art", "tech", "photo", "nature"]);
const intsOf = (s: string | undefined) => String(s ?? "").split(",").filter((x) => INTEREST_CODES.has(x));

// Визитка: Telegram (профиль или бот), VK, X, Instagram, YouTube, TikTok, MAX, Pinterest, Twitch, StarMaker, HiMeet — те же площадки, что в панели блогера.
// Принимаем @имя, домен/имя или полную ссылку, храним только проверенный https-адрес. url: true — ссылка с любым путём на этом домене (каналы YouTube, короткие ссылки pin.it).
const SOC_KINDS = ["hm", "yt", "tt", "ig", "vk", "tg", "max", "x", "pin", "tw", "sm"] as const;
type SocKind = (typeof SOC_KINDS)[number];
const SOC_RULES: Record<SocKind, { hosts: RegExp; name?: RegExp; base?: string; url?: boolean }> = {
  hm: { hosts: /^himeet\.online$/i, name: /^[A-Za-z0-9_.-]{2,64}$/, base: "https://himeet.online/u/", url: true },
  yt: { hosts: /^(m\.)?(youtube\.com|youtu\.be)$/i, name: /^[A-Za-z0-9_.-]{3,30}$/, base: "https://youtube.com/@", url: true },
  tt: { hosts: /^tiktok\.com$/i, name: /^[A-Za-z0-9_.]{2,24}$/, base: "https://tiktok.com/@", url: true },
  ig: { hosts: /^(instagram\.com|instagr\.am)$/i, name: /^[A-Za-z0-9._]{1,30}$/, base: "https://instagram.com/" },
  vk: { hosts: /^(m\.)?vk\.(com|ru)$/i, name: /^[A-Za-z0-9_.]{2,40}$/, base: "https://vk.com/" },
  tg: { hosts: /^(t\.me|telegram\.me|telegram\.dog)$/i, name: /^[A-Za-z][A-Za-z0-9_]{4,31}$/, base: "https://t.me/" },
  max: { hosts: /^max\.ru$/i, name: /^[A-Za-z0-9_.-]{2,64}$/, base: "https://max.ru/", url: true },
  x: { hosts: /^(x|twitter)\.com$/i, name: /^[A-Za-z0-9_]{1,15}$/, base: "https://x.com/" },
  pin: { hosts: /^(pinterest\.[a-z.]+|pin\.it)$/i, name: /^[A-Za-z0-9_]{2,30}$/, base: "https://pinterest.com/", url: true },
  tw: { hosts: /^twitch\.tv$/i, name: /^[A-Za-z0-9_]{3,25}$/, base: "https://twitch.tv/", url: true },
  // У StarMaker нет сайта-профиля: принимаем любую https-ссылку с путём.
  sm: { hosts: /^([a-z0-9-]+\.)+[a-z]{2,}$/i, url: true },
};
function normSocial(kind: SocKind, raw: string): string | null {
  const r = SOC_RULES[kind];
  const v = raw.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  if (v.includes("/")) {
    const [host, ...rest] = v.split("/");
    if (!r.hosts.test(host)) return null;
    if (r.url) {
      const path = "/" + rest.join("/").split(/[?#]/)[0].replace(/\/+$/, "");
      return path === "/" ? null : "https://" + host.toLowerCase() + path;
    }
    const name = (rest[0] || "").split(/[?#]/)[0].replace(/^@/, "");
    return r.name && r.base && r.name.test(name) ? r.base + name : null;
  }
  if (r.hosts.test(v) || !r.name || !r.base) return null; // только домен без имени или площадка без короткого имени
  const name = v.replace(/^@/, "");
  return r.name.test(name) ? r.base + name : null;
}
function socialsOf(s: string | undefined): Record<string, string> {
  try {
    const o = JSON.parse(s || "{}") as Record<string, unknown>;
    const res: Record<string, string> = {};
    for (const k of SOC_KINDS) { const v = o[k]; if (typeof v === "string" && v && normSocial(k, v) === v) res[k] = v; }
    return res;
  } catch { return {}; }
}

function profile(u: U, viewer: string) {
  const c = (sql: string, ...p: string[]) => (db.prepare(sql).get(...p) as { n: number }).n;
  return {
    name: u.name, bio: u.bio, country: u.country, link: u.link, avatar: u.avatar, banner: u.banner, joined: u.created, langs: langsOf(u.langs), interests: intsOf(u.interests), socials: socialsOf(u.socials),
    following: c("SELECT COUNT(*) n FROM follows WHERE a=?", u.addr),
    followers: c("SELECT COUNT(*) n FROM follows WHERE b=?", u.addr),
    posts: c("SELECT COUNT(*) n FROM posts WHERE addr=? AND deleted=0", u.addr),
    presence: viewer === u.addr ? 0 : presenceOf(u.seen_at, u.addr),
    me: viewer === u.addr,
    follows: viewer && viewer !== u.addr ? !!db.prepare("SELECT 1 FROM follows WHERE a=? AND b=?").get(viewer, u.addr) : false,
    contact: viewer && viewer !== u.addr ? !!db.prepare("SELECT 1 FROM contacts WHERE a=? AND b=?").get(viewer, u.addr) : false,
    followsMe: viewer && viewer !== u.addr ? !!db.prepare("SELECT 1 FROM follows WHERE a=? AND b=?").get(u.addr, viewer) : false, // HiMeet friends
    ...(viewer === u.addr ? { addr: u.addr } : {}),
  };
}

type PRow = { id: number; edited: number; text: string; media: string; link: string; created: number; name: string; avatar: string; likes: number; liked: number; comments: number };
const POST_SELECT = `SELECT p.id,p.edited,p.text,p.media,p.link,p.created,u.name,u.avatar,
  (SELECT COUNT(*) FROM likes l WHERE l.post=p.id) likes,
  EXISTS(SELECT 1 FROM likes l WHERE l.post=p.id AND l.addr=@v) liked,
  (SELECT COUNT(*) FROM comments cm JOIN users cu ON cu.addr=cm.addr WHERE cm.post=p.id AND cm.deleted=0 AND cu.banned=0) comments
  FROM posts p JOIN users u ON u.addr=p.addr`;
const shape = (r: PRow) => {
  let media: string[] = [];
  try { media = JSON.parse(r.media); } catch { /* пусто */ }
  return { id: r.id, edited: r.edited, text: r.text, media, link: r.link || "", created: r.created, user: { name: r.name, avatar: r.avatar }, likes: r.likes, liked: !!r.liked, comments: r.comments };
};

function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => { n += c.length; if (n > 32768) { reject(new Error("too_big")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(new Error("bad_json")); } });
    req.on("error", reject);
  });
}

/** Обработчик маршрутов /api/*. Возвращает true, если запрос обработан. */
export async function handleSocial(req: http.IncomingMessage, res: http.ServerResponse, url: URL): Promise<boolean> {
  const p = url.pathname;
  if (!p.startsWith("/api/")) return false;
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const bad = (e: string, code = 400) => out(code, { ok: false, error: e });
  const q = url.searchParams;
  const viewer = viewerOf(req);
  const before = Number(q.get("before")) || 9e15;

  try {
    // ---------- чтение ----------
    if (req.method === "GET") {
      if (p === "/api/user") {
        const u = q.get("name") ? userByName(clean(q.get("name"), 20).toLowerCase()) : viewer ? userByAddr(viewer) : undefined;
        return u ? out(200, { ok: true, user: profile(u, viewer) }) : bad("not_found", 404);
      }
      if (p === "/api/contacts") { // мои контакты: те, кого я добавил в мессенджере
        if (!viewer) return bad("auth", 401);
        const rows = db.prepare("SELECT u.addr AS addr, u.name AS name, u.avatar AS avatar, u.seen_at AS seen_at, c.created AS added FROM contacts c JOIN users u ON u.addr=c.b WHERE c.a=? AND u.banned=0 ORDER BY c.created DESC LIMIT 500").all(viewer) as { addr: string; name: string; avatar: string; seen_at: number; added: number }[];
        return out(200, { ok: true, items: rows.map((r) => ({ name: r.name, avatar: r.avatar, presence: presenceOf(r.seen_at, r.addr), added: r.added })) });
      }
      if (p === "/api/posts") { // посты пользователя или общая лента новых постов
        const n = clean(q.get("name"), 20).toLowerCase();
        if (n) {
          const u = userByName(n);
          if (!u) return bad("not_found", 404);
          const rows = db.prepare(`${POST_SELECT} WHERE p.deleted=0 AND p.addr=@a AND p.id<@b ORDER BY p.id DESC LIMIT ${PAGE}`).all({ v: viewer, a: u.addr, b: before }) as PRow[];
          return out(200, { ok: true, posts: rows.map(shape) });
        }
        const rows = db.prepare(`${POST_SELECT} WHERE p.deleted=0 AND u.banned=0 AND p.id<@b ORDER BY p.id DESC LIMIT ${PAGE}`).all({ v: viewer, b: before }) as PRow[];
        return out(200, { ok: true, posts: rows.map(shape) });
      }
      if (p === "/api/feed") { // лента подписок + свои посты
        if (!viewer) return bad("auth", 401);
        const rows = db.prepare(`${POST_SELECT} WHERE p.deleted=0 AND u.banned=0 AND p.id<@b AND (p.addr=@v OR p.addr IN (SELECT b FROM follows WHERE a=@v)) ORDER BY p.id DESC LIMIT ${PAGE}`).all({ v: viewer, b: before }) as PRow[];
        return out(200, { ok: true, posts: rows.map(shape) });
      }
      if (p === "/api/post") { // один пост (страница поста по ссылке)
        const r = db.prepare(`${POST_SELECT} WHERE p.id=@id AND p.deleted=0 AND u.banned=0`).get({ v: viewer, id: Number(q.get("id")) || 0 }) as PRow | undefined;
        return r ? out(200, { ok: true, post: shape(r) }) : bad("not_found", 404);
      }
      if (p === "/api/people") { // поиск людей по нику
        const s = clean(q.get("q"), 20).toLowerCase().replace(/[^a-z0-9_]/g, "");
        const lg = clean(q.get("lang"), 5).toLowerCase();
        const lang = LANG_CODES.has(lg) ? lg : "";
        const rows = db.prepare("SELECT addr,name,avatar,bio,langs,seen_at FROM users WHERE banned=0 AND name LIKE ? AND (? = '' OR (',' || langs || ',') LIKE ?) ORDER BY created DESC LIMIT 20")
          .all(s + "%", lang, "%," + lang + ",%") as { addr: string; name: string; avatar: string; bio: string; langs: string; seen_at: number }[];
        return out(200, { ok: true, users: rows.map((r) => ({ name: r.name, avatar: r.avatar, bio: r.bio, langs: langsOf(r.langs), presence: presenceOf(r.seen_at, r.addr) })) });
      }
      return bad("not_found", 404);
    }

    if (req.method !== "POST") return bad("method", 405);
    const m = await readBody(req);

    // ---------- вход ----------
    if (p === "/api/auth/challenge") {
      if (!ethers.isAddress(String(m.addr))) return bad("bad_addr");
      if (challenges.size > 5000 || limited("ch:" + req.socket.remoteAddress, 20, 60000)) return bad("busy", 429);
      const addr = String(m.addr).toLowerCase();
      const nonce = crypto.randomBytes(8).toString("hex");
      challenges.set(nonce, { addr, exp: Date.now() + 600000 });
      return out(200, { ok: true, nonce, message: loginText(addr, nonce) });
    }
    if (p === "/api/auth/login") {
      const addr = String(m.addr || "").toLowerCase();
      const c = challenges.get(String(m.nonce));
      if (!c || c.exp < Date.now() || c.addr !== addr) return bad("expired");
      let who = "";
      try { who = ethers.verifyMessage(loginText(addr, String(m.nonce)), String(m.sig)).toLowerCase(); } catch { return bad("bad_sig"); }
      if (who !== addr) return bad("bad_sig");
      challenges.delete(String(m.nonce));
      const banned = db.prepare("SELECT banned FROM users WHERE addr=?").get(addr) as { banned: number } | undefined;
      if (banned?.banned) return bad("banned", 403);
      const u = ensureUser(addr);
      return out(200, { ok: true, token: makeToken(addr), user: profile(u, addr) });
    }

    // ---------- действия (нужен вход) ----------
    if (!viewer) return bad("auth", 401);
    if (limited("act:" + viewer, 60, 60000)) return bad("slow_down", 429);

    if (p === "/api/profile") {
      const u = userByAddr(viewer)!;
      const name = m.name !== undefined ? clean(m.name, 20).toLowerCase() : u.name;
      if (!NAME_RE.test(name) || RESERVED.has(name)) return bad("bad_name");
      const taken = userByName(name);
      if (taken && taken.addr !== viewer) return bad("name_taken", 409);
      const lo = legacyOwner(name);
      if (lo && lo !== viewer) return bad("name_taken", 409);
      let link = clean(m.link ?? u.link, 120);
      if (link && !/^https:\/\/[^\s]+$/i.test(link)) return bad("bad_link");
      const pick = (k: string, cur: string, max: number) => (m[k] !== undefined ? clean(m[k], max) : cur);
      const media = (k: string, cur: string) => {
        const v = m[k] !== undefined ? clean(m[k], 200) : cur;
        return v === "" || /^\/media\/[a-z0-9_.-]+$/i.test(v) ? v : cur; // только загруженные на нашем сервере
      };
      const langs = Array.isArray(m.langs) ? Array.from(new Set((m.langs as unknown[]).map((x) => String(x))).values()).filter((x) => LANG_CODES.has(x)).slice(0, 8).join(",") : String(u.langs ?? "");
      const interests = Array.isArray(m.interests) ? Array.from(new Set((m.interests as unknown[]).map((x) => String(x))).values()).filter((x) => INTEREST_CODES.has(x)).slice(0, 8).join(",") : String(u.interests ?? "");
      let socials = u.socials || "";
      if (m.socials && typeof m.socials === "object") {
        const cur = socialsOf(u.socials);
        const inp = m.socials as Record<string, unknown>;
        for (const k of SOC_KINDS) {
          if (inp[k] === undefined) continue;
          const v = clean(inp[k], 120);
          if (!v) { delete cur[k]; continue; }
          const n = normSocial(k, v);
          if (!n) return bad("bad_social");
          cur[k] = n;
        }
        socials = JSON.stringify(cur);
      }
      db.prepare("UPDATE users SET name=?, bio=?, country=?, link=?, avatar=?, banner=?, langs=?, interests=?, socials=? WHERE addr=?")
        .run(name, pick("bio", u.bio, 160), pick("country", u.country, 40), link, media("avatar", u.avatar), media("banner", u.banner), langs, interests, socials, viewer);
      return out(200, { ok: true, user: profile(userByAddr(viewer)!, viewer) });
    }
    if (p === "/api/contact") {
      const t = userByName(clean(m.name, 20).toLowerCase());
      if (!t || t.addr === viewer) return bad("not_found", 404);
      if (limited("contact:" + viewer, 60, 60000)) return bad("slow_down", 429);
      if (m.on) {
        const n = (db.prepare("SELECT COUNT(*) n FROM contacts WHERE a=?").get(viewer) as { n: number }).n;
        if (n >= 500) return bad("too_many", 400);
        db.prepare("INSERT OR IGNORE INTO contacts(a,b,created) VALUES(?,?,?)").run(viewer, t.addr, Date.now());
      } else db.prepare("DELETE FROM contacts WHERE a=? AND b=?").run(viewer, t.addr);
      return out(200, { ok: true, user: profile(t, viewer) });
    }
    if (p === "/api/follow") {
      const t = userByName(clean(m.name, 20).toLowerCase());
      if (!t || t.addr === viewer) return bad("not_found", 404);
      if (m.on) db.prepare("INSERT OR IGNORE INTO follows(a,b,created) VALUES(?,?,?)").run(viewer, t.addr, Date.now());
      else db.prepare("DELETE FROM follows WHERE a=? AND b=?").run(viewer, t.addr);
      return out(200, { ok: true, user: profile(t, viewer) });
    }
    if (p === "/api/post") {
      const text = clean(m.text, POST_MAX);
      const media = Array.isArray(m.media) ? m.media.map((x) => clean(x, 200)).filter((x) => /^\/media\/[a-z0-9_.-]+$/i.test(x)).slice(0, 4) : [];
      const link = clean(m.link, 300).trim();
      if (link && !LINK_RE.test(link)) return bad("bad_link");
      if (!text && !media.length && !link) return bad("empty");
      if (limited("post:" + viewer, 10, 60000) || limited("postday:" + viewer, 200, 86400000)) return bad("slow_down", 429);
      const r = db.prepare("INSERT INTO posts(addr,text,media,link,created) VALUES(?,?,?,?,?)").run(viewer, text, JSON.stringify(media), link, Date.now());
      tchOnPost(viewer, Number(r.lastInsertRowid), text); // награда TCH за пост (с лимитами)
      const row = db.prepare(`${POST_SELECT} WHERE p.id=@id`).get({ v: viewer, id: r.lastInsertRowid }) as PRow;
      return out(200, { ok: true, post: shape(row) });
    }
    if (p === "/api/post/edit") {
      const id = Number(m.id), text = clean(m.text, POST_MAX);
      const row = db.prepare("SELECT media, link FROM posts WHERE id=? AND addr=? AND deleted=0").get(id, viewer) as { media: string; link: string } | undefined;
      if (!row) return bad("not_found", 404);
      if (!text && row.media === "[]" && !row.link) return bad("empty");
      if (limited("edit:" + viewer, 30, 60000)) return bad("slow_down", 429);
      db.prepare("UPDATE posts SET text=?, edited=? WHERE id=?").run(text, Date.now(), id);
      const r = db.prepare(`${POST_SELECT} WHERE p.id=@id`).get({ v: viewer, id }) as PRow;
      return out(200, { ok: true, post: shape(r) });
    }
    if (p === "/api/like") {
      const id = Number(m.id);
      if (!db.prepare("SELECT 1 FROM posts WHERE id=? AND deleted=0").get(id)) return bad("not_found", 404);
      if (m.on) db.prepare("INSERT OR IGNORE INTO likes(post,addr) VALUES(?,?)").run(id, viewer);
      else db.prepare("DELETE FROM likes WHERE post=? AND addr=?").run(id, viewer);
      const n = (db.prepare("SELECT COUNT(*) n FROM likes WHERE post=?").get(id) as { n: number }).n;
      return out(200, { ok: true, likes: n, liked: !!m.on });
    }
    if (p === "/api/delete") {
      db.prepare("UPDATE posts SET deleted=1 WHERE id=? AND addr=?").run(Number(m.id), viewer);
      return out(200, { ok: true });
    }
    return bad("not_found", 404);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "error";
    if (msg === "too_big" || msg === "bad_json") return bad(msg);
    console.error("social", e);
    return bad("server", 500);
  }
}
