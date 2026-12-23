import type http from "node:http";
import crypto from "node:crypto";
import Database from "better-sqlite3";

type EntryType = "note" | "task" | "event" | "reminder";
type Sphere = "health" | "sport" | "medicine" | "travel" | "rest" | "finance" | "gifts" | "investments" | "work" | "hobbies" | "holidays" | "other";
type Entry = { id: string; type: EntryType; sphere: Sphere; title: string; body: string; due_at: number | null; starts_at: number | null; ends_at: number | null; completed: number; created_at: number; updated_at: number; version: number };

const TYPES = new Set<EntryType>(["note", "task", "event", "reminder"]);
const SPHERES = new Set<Sphere>(["health", "sport", "medicine", "travel", "rest", "finance", "gifts", "investments", "work", "hobbies", "holidays", "other"]);
const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
let db: Database.Database | null = null;

function diaryDb(): Database.Database {
  if (db) return db;
  const opened = new Database(DB_FILE);
  opened.pragma("busy_timeout = 5000");
  opened.exec("CREATE TABLE IF NOT EXISTS diary_entries (id TEXT NOT NULL, owner TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('note','task','event','reminder')), sphere TEXT NOT NULL DEFAULT 'other', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', due_at INTEGER, starts_at INTEGER, ends_at INTEGER, completed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1, deleted_at INTEGER, PRIMARY KEY(owner,id)); CREATE INDEX IF NOT EXISTS diary_entries_owner_updated ON diary_entries(owner,deleted_at,updated_at DESC); CREATE INDEX IF NOT EXISTS diary_entries_owner_due ON diary_entries(owner,deleted_at,due_at);");
  db = opened;
  return opened;
}

function send(res: http.ServerResponse, status: number, data: unknown): void {
  if (!res.headersSent) res.writeHead(status, { "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = "";
    let tooLarge = false;
    req.on("data", (chunk: Buffer | string) => { raw += chunk.toString(); if (raw.length > 24000) tooLarge = true; });
    req.on("end", () => {
      if (tooLarge) return reject(new Error("body_too_large"));
      try {
        const value: unknown = raw ? JSON.parse(raw) : {};
        if (!value || typeof value !== "object" || Array.isArray(value)) return reject(new Error("bad_json"));
        resolve(value as Record<string, unknown>);
      } catch { reject(new Error("bad_json")); }
    });
    req.on("error", reject);
  });
}

function timeValue(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

export async function handleDiary(req: http.IncomingMessage, res: http.ServerResponse, url: URL, owner: string): Promise<void> {
  if (process.env.FEATURE_DIARY !== "1") return send(res, 404, { ok: false, error: "feature_disabled" });
  if (!owner) return send(res, 401, { ok: false, error: "unauthorized" });
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts[0] !== "api" || parts[1] !== "diary") return send(res, 404, { ok: false, error: "not_found" });

  try {
    const database = diaryDb();
    if (parts.length === 3 && parts[2] === "entries" && req.method === "GET") {
      const rows = database.prepare("SELECT id,type,sphere,title,body,due_at,starts_at,ends_at,completed,created_at,updated_at,version FROM diary_entries WHERE owner=? AND deleted_at IS NULL ORDER BY COALESCE(due_at,starts_at,created_at) ASC LIMIT 500").all(owner) as Entry[];
      return send(res, 200, { ok: true, entries: rows });
    }

    if (parts.length === 3 && parts[2] === "entries" && req.method === "POST") {
      const body = await readJson(req);
      const type = String(body.type || "note") as EntryType;
      const sphere = String(body.sphere || "other") as Sphere;
      const title = String(body.title || "").trim().slice(0, 160);
      const content = String(body.body || "").slice(0, 20000);
      const due = timeValue(body.due_at);
      const starts = timeValue(body.starts_at);
      const ends = timeValue(body.ends_at);
      if (!TYPES.has(type) || !SPHERES.has(sphere) || !title || due === undefined || starts === undefined || ends === undefined) {
        return send(res, 400, { ok: false, error: "invalid_entry" });
      }
      const now = Date.now();
      const id = typeof body.id === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(body.id) ? body.id : crypto.randomUUID();
      database.prepare("INSERT INTO diary_entries(id,owner,type,sphere,title,body,due_at,starts_at,ends_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(owner,id) DO NOTHING")
        .run(id, owner, type, sphere, title, content, due ?? null, starts ?? null, ends ?? null, now, now);
      const entry = database.prepare("SELECT id,type,sphere,title,body,due_at,starts_at,ends_at,completed,created_at,updated_at,version FROM diary_entries WHERE owner=? AND id=? AND deleted_at IS NULL").get(owner, id) as Entry | undefined;
      return entry ? send(res, 201, { ok: true, entry }) : send(res, 409, { ok: false, error: "entry_conflict" });
    }

    if (parts.length === 4 && parts[2] === "entries" && req.method === "PATCH") {
      const id = parts[3];
      const body = await readJson(req);
      const current = database.prepare("SELECT version FROM diary_entries WHERE owner=? AND id=? AND deleted_at IS NULL").get(owner, id) as { version: number } | undefined;
      if (!current) return send(res, 404, { ok: false, error: "not_found" });
      if (!Number.isSafeInteger(Number(body.version)) || Number(body.version) !== current.version) return send(res, 409, { ok: false, error: "version_conflict" });
      const sets: string[] = [];
      const values: unknown[] = [];
      if (body.type !== undefined) { const v = String(body.type) as EntryType; if (!TYPES.has(v)) return send(res, 400, { ok: false, error: "invalid_type" }); sets.push("type=?"); values.push(v); }
      if (body.sphere !== undefined) { const v = String(body.sphere) as Sphere; if (!SPHERES.has(v)) return send(res, 400, { ok: false, error: "invalid_sphere" }); sets.push("sphere=?"); values.push(v); }
      if (body.title !== undefined) { const v = String(body.title).trim().slice(0, 160); if (!v) return send(res, 400, { ok: false, error: "invalid_title" }); sets.push("title=?"); values.push(v); }
      if (body.body !== undefined) { sets.push("body=?"); values.push(String(body.body).slice(0, 20000)); }
      for (const key of ["due_at", "starts_at", "ends_at"] as const) {
        if (body[key] !== undefined) { const v = timeValue(body[key]); if (v === undefined) return send(res, 400, { ok: false, error: "invalid_time" }); sets.push(key + "=?"); values.push(v); }
      }
      if (body.completed !== undefined) { sets.push("completed=?"); values.push(body.completed === true || body.completed === 1 ? 1 : 0); }
      if (!sets.length) return send(res, 400, { ok: false, error: "nothing_to_update" });
      sets.push("updated_at=?"); values.push(Date.now()); sets.push("version=version+1"); values.push(owner, id, current.version);
      const changed = database.prepare("UPDATE diary_entries SET " + sets.join(",") + " WHERE owner=? AND id=? AND version=? AND deleted_at IS NULL").run(...values);
      if (!changed.changes) return send(res, 409, { ok: false, error: "version_conflict" });
      const entry = database.prepare("SELECT id,type,sphere,title,body,due_at,starts_at,ends_at,completed,created_at,updated_at,version FROM diary_entries WHERE owner=? AND id=?").get(owner, id) as Entry;
      return send(res, 200, { ok: true, entry });
    }

    if (parts.length === 4 && parts[2] === "entries" && req.method === "DELETE") {
      const now = Date.now();
      const changed = database.prepare("UPDATE diary_entries SET deleted_at=?,updated_at=?,version=version+1 WHERE owner=? AND id=? AND deleted_at IS NULL").run(now, now, owner, parts[3]);
      return send(res, changed.changes ? 200 : 404, changed.changes ? { ok: true } : { ok: false, error: "not_found" });
    }
    return send(res, 404, { ok: false, error: "not_found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "diary_error";
    const status = message === "body_too_large" ? 413 : message === "bad_json" ? 400 : 500;
    return send(res, status, { ok: false, error: status === 500 ? "diary_error" : message });
  }
}
