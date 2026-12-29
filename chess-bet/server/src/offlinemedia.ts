// «Свои аудио, видео и фото» из «Офлайн-сервисов»: 10 слотов каждого типа на профиль.
// Метаданные в SQLite (offline_media), сами файлы — через media.ts в MEDIA_DIR. Ссылка на запись публична.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type http from "node:http";
import Database from "better-sqlite3";
import { imageKind, videoKind, audioKind, saveMediaBuffer } from "./media.js";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.exec(`
CREATE TABLE IF NOT EXISTS offline_media(
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  kind TEXT NOT NULL,
  slot INTEGER NOT NULL,
  path TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  mime TEXT NOT NULL DEFAULT '',
  bytes INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  UNIQUE(owner, kind, slot)
);
CREATE INDEX IF NOT EXISTS offline_media_owner ON offline_media(owner, kind, slot);
`);

const ADDR_RE = /^0x[a-f0-9]{40}$/;
const ID_RE = /^[a-f0-9]{16}$/;
const SLOTS = 10;
const MIME: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", webm: "audio/webm",
  mp4: "video/mp4", webmv: "video/webm",
};
const limits: Record<string, number> = { audio: 32 * 1024 * 1024, video: 20 * 1024 * 1024, photo: 8 * 1024 * 1024 };
// Загрузки буферизуются в памяти: не больше одной на профиль и двух одновременно на сервере.
const MAX_ACTIVE_UPLOADS_PER_USER = 1;
const MAX_ACTIVE_UPLOADS_TOTAL = 2;
const activeUploads = new Map<string, number>();
let activeUploadsTotal = 0;

function acquireUpload(key: string): (() => void) | null {
  const mine = activeUploads.get(key) || 0;
  if (mine >= MAX_ACTIVE_UPLOADS_PER_USER || activeUploadsTotal >= MAX_ACTIVE_UPLOADS_TOTAL) return null;
  activeUploads.set(key, mine + 1);
  activeUploadsTotal += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeUploadsTotal -= 1;
    const left = (activeUploads.get(key) || 1) - 1;
    if (left <= 0) activeUploads.delete(key);
    else activeUploads.set(key, left);
  };
}

type Row = { id: string; owner: string; kind: string; slot: number; path: string; name: string; mime: string; bytes: number; created: number; updated: number };

const hits = new Map<string, number[]>();
function limited(key: string, max: number, ms: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < ms);
  if (arr.length >= max) { hits.set(key, arr); return true; }
  arr.push(now); hits.set(key, arr);
  if (hits.size > 20000) hits.clear();
  return false;
}

function readRaw(req: http.IncomingMessage, max: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"] || 0) > max) { reject(new Error("too_big")); return; }
    let n = 0;
    let done = false;
    const chunks: Buffer[] = [];
    const finish = (err?: Error, buf?: Buffer) => {
      if (done) return;
      done = true;
      if (err) reject(err); else resolve(buf as Buffer);
    };
    req.on("data", (c: Buffer) => {
      if (done) return;
      n += c.length;
      if (n > max) { finish(new Error("too_big")); req.destroy(); } else chunks.push(c);
    });
    req.on("end", () => finish(undefined, Buffer.concat(chunks)));
    req.on("aborted", () => finish(new Error("aborted")));
    req.on("error", (e) => finish(e));
    req.on("close", () => { if (!req.complete) finish(new Error("aborted")); });
  });
}

function cleanName(raw: string): string {
  return String(raw || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
}

function publicItem(r: Row) {
  return { id: r.id, owner: r.owner, kind: r.kind, slot: r.slot, path: r.path, name: r.name, mime: r.mime, bytes: r.bytes, updated: r.updated };
}

function ownerInfo(owner: string): { addr: string; name: string; avatar: string; known: boolean } | null {
  const u = db.prepare("SELECT addr, name, avatar, banned FROM users WHERE addr=?").get(owner) as { addr: string; name: string; avatar: string; banned: number } | undefined;
  if (u?.banned) return null;
  if (u) return { addr: u.addr, name: u.name || "", avatar: u.avatar || "", known: true };
  // Запись о профиле могла не сохраниться у старого входа — файл всё равно должен открываться по ссылке.
  return { addr: owner, name: "", avatar: "", known: false };
}

export async function handleOfflineMedia(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<void> {
  const json = (code: number, o: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    res.end(JSON.stringify(o));
  };

  if (req.method === "GET" && url.pathname === "/api/offline-media/public") {
    const owner = String(url.searchParams.get("owner") || "").toLowerCase();
    if (!ADDR_RE.test(owner)) return json(400, { ok: false, error: "bad_owner" });
    const info = ownerInfo(owner);
    if (!info) return json(404, { ok: false, error: "not_found" });
    const publicOwner = { addr: info.addr, name: info.name, avatar: info.avatar };
    const id = String(url.searchParams.get("id") || "");
    if (id) {
      if (!ID_RE.test(id)) return json(400, { ok: false, error: "bad_id" });
      const row = db.prepare("SELECT * FROM offline_media WHERE id=? AND owner=?").get(id, owner) as Row | undefined;
      return row ? json(200, { ok: true, owner: publicOwner, item: publicItem(row) }) : json(404, { ok: false, error: "not_found" });
    }
    const rows = db.prepare("SELECT * FROM offline_media WHERE owner=? ORDER BY kind, slot").all(owner) as Row[];
    if (!info.known && !rows.length) return json(404, { ok: false, error: "not_found" });
    return json(200, { ok: true, owner: publicOwner, items: rows.map(publicItem) });
  }

  if (url.pathname !== "/api/offline-media") return json(404, { ok: false, error: "not_found" });
  if (!viewer) return json(401, { ok: false, error: "auth" });

  if (req.method === "GET") {
    const rows = db.prepare("SELECT * FROM offline_media WHERE owner=? ORDER BY kind, slot").all(viewer) as Row[];
    return json(200, { ok: true, items: rows.map(publicItem) });
  }

  if (req.method === "POST") {
    const kind = String(url.searchParams.get("kind") || "");
    const slot = Number(url.searchParams.get("slot") || "0");
    if (!(kind in limits) || !Number.isInteger(slot) || slot < 1 || slot > SLOTS) return json(400, { ok: false, error: "bad_slot" });
    if (limited("om:" + viewer, 60, 3600000) || limited("omd:" + viewer, 200, 86400000)) return json(429, { ok: false, error: "slow_down" });
    const release = acquireUpload(viewer);
    if (!release) return json(429, { ok: false, error: "slow_down" });
    try {
      let buf: Buffer;
      try { buf = await readRaw(req, limits[kind]); } catch { return json(413, { ok: false, error: "too_big" }); }
      if (!buf.length) return json(400, { ok: false, error: "empty" });
      const ext = kind === "photo" ? imageKind(buf) : kind === "video" ? videoKind(buf) : audioKind(buf);
      if (!ext) return json(400, { ok: false, error: kind === "photo" ? "bad_image" : kind === "video" ? "bad_video" : "bad_audio" });
      let saved: string;
      try { saved = saveMediaBuffer(buf, ext); } catch { return json(500, { ok: false, error: "storage" }); }
      const now = Date.now();
      const id = crypto.randomBytes(8).toString("hex");
      const name = cleanName(String(url.searchParams.get("name") || ""));
      const mime = MIME[ext] || "application/octet-stream";
      db.prepare(`INSERT INTO offline_media(id, owner, kind, slot, path, name, mime, bytes, created, updated)
        VALUES(?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(owner, kind, slot) DO UPDATE SET id=excluded.id, path=excluded.path, name=excluded.name, mime=excluded.mime, bytes=excluded.bytes, updated=excluded.updated`).run(id, viewer, kind, slot, saved, name, mime, buf.length, now, now);
      const row = db.prepare("SELECT * FROM offline_media WHERE owner=? AND kind=? AND slot=?").get(viewer, kind, slot) as Row;
      return json(200, { ok: true, item: publicItem(row) });
    } finally {
      release();
    }
  }

  if (req.method === "DELETE") {
    const id = String(url.searchParams.get("id") || "");
    if (!ID_RE.test(id)) return json(400, { ok: false, error: "bad_id" });
    const r = db.prepare("DELETE FROM offline_media WHERE id=? AND owner=?").run(id, viewer);
    return json(200, { ok: true, deleted: r.changes > 0 });
  }

  return json(405, { ok: false, error: "method" });
}
