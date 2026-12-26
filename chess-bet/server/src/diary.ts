import http from "node:http";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import Database from "better-sqlite3";
import { hasPush, pushTo } from "./push.js";
import { askStudioAi, readStudioAiBody, readTtsBody, synthesizeSpeech } from "./studioai.js";

type Json = Record<string, unknown>;

const SPHERES = [
  ["health", "Здоровье", "Health", "heart", "#35D07F", "sensitive", 1],
  ["sport", "Спорт", "Sport", "dumbbell", "#FF6B3D", "normal", 0],
  ["medicine", "Медицина", "Medicine", "pill", "#38BDF8", "sensitive", 0],
  ["travel", "Путешествия", "Travel", "plane", "#22E3FF", "normal", 0],
  ["leisure", "Отдых", "Leisure", "palm", "#A78BFA", "normal", 0],
  ["finance", "Финансы", "Finance", "coins", "#8CFF5A", "sensitive", 1],
  ["gifts", "Подарки", "Gifts", "gift", "#FF3D9A", "normal", 0],
  ["investments", "Инвестиции", "Investments", "chart", "#FFB020", "sensitive", 0],
  ["work", "Работа", "Work", "briefcase", "#6C4BFF", "normal", 1],
  ["hobby", "Хобби", "Hobby", "palette", "#F472B6", "normal", 0],
  ["holidays", "Праздник", "Holidays", "confetti", "#FF4D5E", "normal", 1],
  ["misc", "Прочее", "Miscellaneous", "inbox", "#94A3C9", "normal", 1],
] as const;

let database: Database.Database | undefined;

function db(): Database.Database {
  if (database) return database;
  const file = process.env.SOCIAL_DB || "./data/social.db";
  fs.mkdirSync(path.dirname(file), { recursive: true });
  database = new Database(file);
  database.pragma("journal_mode = WAL");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE IF NOT EXISTS diary_schema_migrations (
      version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL
    );
  `);
  const version = Number((database.prepare("SELECT MAX(version) AS v FROM diary_schema_migrations").get() as { v: number | null }).v || 0);
  if (version < 1) {
    const migrate = database.transaction(() => {
      database!.exec(`
        CREATE TABLE diary_categories (
          id TEXT PRIMARY KEY, user_id TEXT, key TEXT NOT NULL, title TEXT NOT NULL,
          icon TEXT NOT NULL, color TEXT NOT NULL, privacy TEXT NOT NULL DEFAULT 'normal',
          enabled INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL DEFAULT 0,
          schema_json TEXT NOT NULL DEFAULT '{}', created_at INTEGER NOT NULL,
          UNIQUE(user_id, key)
        );
        CREATE INDEX diary_categories_owner ON diary_categories(user_id, position);
        CREATE TABLE diary_user_categories (
          user_id TEXT NOT NULL, category_key TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY(user_id, category_key)
        );
        CREATE TABLE diary_entries (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('note','task','event')),
          title TEXT NOT NULL DEFAULT '', body_md TEXT NOT NULL DEFAULT '', body_plain TEXT NOT NULL DEFAULT '',
          lang TEXT NOT NULL DEFAULT 'en', category_key TEXT NOT NULL DEFAULT 'misc', payload_json TEXT NOT NULL DEFAULT '{}',
          pinned INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, deleted_at INTEGER,
          due_at INTEGER, start_at INTEGER, end_at INTEGER, tz TEXT NOT NULL DEFAULT 'UTC',
          priority INTEGER NOT NULL DEFAULT 0, rrule TEXT, status TEXT NOT NULL DEFAULT 'open',
          parent_id TEXT, position INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
        );
        CREATE INDEX diary_entries_owner_updated ON diary_entries(user_id, updated_at DESC);
        CREATE INDEX diary_entries_owner_due ON diary_entries(user_id, due_at);
        CREATE INDEX diary_entries_owner_category ON diary_entries(user_id, category_key, updated_at DESC);
        CREATE TABLE diary_tags (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL DEFAULT '#94A3B8',
          created_at INTEGER NOT NULL, UNIQUE(user_id, name)
        );
        CREATE TABLE diary_entry_tags (
          entry_id TEXT NOT NULL REFERENCES diary_entries(id) ON DELETE CASCADE,
          tag_id TEXT NOT NULL REFERENCES diary_tags(id) ON DELETE CASCADE,
          PRIMARY KEY(entry_id, tag_id)
        );
        CREATE INDEX diary_entry_tags_tag ON diary_entry_tags(tag_id);
        CREATE TABLE diary_versions (
          id TEXT PRIMARY KEY, entry_id TEXT NOT NULL REFERENCES diary_entries(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL, title TEXT NOT NULL, body_md TEXT NOT NULL, created_at INTEGER NOT NULL
        );
        CREATE INDEX diary_versions_owner_entry ON diary_versions(user_id, entry_id, created_at DESC);
        CREATE TABLE diary_settings (
          user_id TEXT PRIMARY KEY, ui_lang TEXT NOT NULL DEFAULT 'en', tz TEXT NOT NULL DEFAULT 'UTC',
          week_start INTEGER NOT NULL DEFAULT 1, clock_format TEXT NOT NULL DEFAULT '24h',
          quiet_hours_json TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL
        );
        CREATE TABLE diary_records (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, category_key TEXT NOT NULL, kind TEXT NOT NULL,
          payload_json TEXT NOT NULL, amount_num REAL, unit TEXT, recorded_at INTEGER NOT NULL,
          entry_id TEXT REFERENCES diary_entries(id) ON DELETE SET NULL, created_at INTEGER NOT NULL
        );
        CREATE INDEX diary_records_owner_category_date ON diary_records(user_id, category_key, recorded_at DESC);
        INSERT INTO diary_schema_migrations(version, applied_at) VALUES (1, strftime('%s','now') * 1000);
      `);
      const insert = database!.prepare("INSERT OR IGNORE INTO diary_categories(id,user_id,key,title,icon,color,privacy,enabled,position,created_at) VALUES(?,NULL,?,?,?,?,?,?,?,?)");
      SPHERES.forEach((s, i) => insert.run("system-" + s[0], s[0], s[1], s[3], s[4], s[5], s[6], i, Date.now()));
    });
    migrate();
  }
  if (version < 2) {
    database.transaction(() => {
      database!.exec(
        "CREATE TABLE IF NOT EXISTS diary_attachments (" +
        "id TEXT PRIMARY KEY, entry_id TEXT NOT NULL REFERENCES diary_entries(id) ON DELETE CASCADE, " +
        "user_id TEXT NOT NULL, file_name TEXT NOT NULL, mime_type TEXT NOT NULL, " +
        "size_bytes INTEGER NOT NULL, storage_key TEXT NOT NULL UNIQUE, encrypted INTEGER NOT NULL DEFAULT 0, " +
        "created_at INTEGER NOT NULL); " +
        "CREATE INDEX IF NOT EXISTS diary_attachments_owner_entry ON diary_attachments(user_id,entry_id,created_at); " +
        "INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (2,strftime('%s','now')*1000);"
      );
    })();
  }
  if (version < 3) {
    database.transaction(() => {
      database!.exec(`
        CREATE TABLE IF NOT EXISTS diary_tools (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('timer','alarm')),
          label TEXT NOT NULL DEFAULT '', fire_at INTEGER, duration_ms INTEGER, time_of_day TEXT,
          tz TEXT NOT NULL DEFAULT 'UTC', enabled INTEGER NOT NULL DEFAULT 1,
          created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS diary_tools_owner_enabled ON diary_tools(user_id,enabled,type);
        INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (3,strftime('%s','now')*1000);
      `);
    })();
  }
  if (version < 4) {
    database.transaction(() => {
      const columns = database!.prepare("PRAGMA table_info(diary_tools)").all() as { name: string }[];
      if (!columns.some(column => column.name === "repeat_daily")) {
        database!.exec("ALTER TABLE diary_tools ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 1");
      }
      database!.prepare("INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (4,?)").run(Date.now());
    })();
  }
  if (version < 5) {
    database.transaction(() => {
      const columns = database!.prepare("PRAGMA table_info(diary_tools)").all() as { name: string }[];
      if (!columns.some(column => column.name === "last_fired_at")) database!.exec("ALTER TABLE diary_tools ADD COLUMN last_fired_at INTEGER NOT NULL DEFAULT 0");
      if (!columns.some(column => column.name === "next_fire_at")) database!.exec("ALTER TABLE diary_tools ADD COLUMN next_fire_at INTEGER");
      database!.exec("INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (5,strftime('%s','now')*1000)");
    })();
  }
  if (version < 6) {
    database.transaction(() => {
      database!.exec(`
        CREATE TABLE IF NOT EXISTS diary_pomodoro_sessions (
          id TEXT PRIMARY KEY, user_id TEXT NOT NULL,
          mode TEXT NOT NULL CHECK(mode IN ('focus','short_break','long_break')),
          status TEXT NOT NULL CHECK(status IN ('running','paused','completed','cancelled')),
          planned_seconds INTEGER NOT NULL, elapsed_seconds INTEGER NOT NULL DEFAULT 0,
          current_started_at INTEGER, started_at INTEGER NOT NULL, ended_at INTEGER
        );
        CREATE INDEX IF NOT EXISTS diary_pomodoro_owner_status ON diary_pomodoro_sessions(user_id,status,started_at DESC);
        CREATE INDEX IF NOT EXISTS diary_pomodoro_owner_started ON diary_pomodoro_sessions(user_id,started_at DESC);
        CREATE UNIQUE INDEX IF NOT EXISTS diary_pomodoro_one_active ON diary_pomodoro_sessions(user_id) WHERE status IN ('running','paused');
        INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (6,strftime('%s','now')*1000);
      `);
    })();
  }
  if (version < 7) {
    database.transaction(() => {
      const columns = database!.prepare("PRAGMA table_info(diary_entries)").all() as { name: string }[];
      if (!columns.some(column => column.name === "reminder_sent_at")) {
        database!.exec("ALTER TABLE diary_entries ADD COLUMN reminder_sent_at INTEGER");
      }
      database!.exec("INSERT OR IGNORE INTO diary_schema_migrations(version,applied_at) VALUES (7,strftime('%s','now')*1000)");
    })();
  }
  return database;
}

function send(res: http.ServerResponse, status: number, data: Json): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}

function readBody(req: http.IncomingMessage, limit = 128_000): Promise<Json> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString("utf8");
      if (raw.length > limit) { reject(new Error("body_too_large")); req.destroy(); }
    });
    req.on("end", () => {
      try {
        const value = raw ? JSON.parse(raw) : {};
        if (!value || typeof value !== "object" || Array.isArray(value)) return reject(new Error("bad_json"));
        resolve(value as Json);
      } catch { reject(new Error("bad_json")); }
    });
    req.on("error", reject);
  });
}

function clean(value: unknown, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

function encryptionKey(): Buffer {
  const secret = process.env.DIARY_ENCRYPTION_KEY || "";
  if (secret.length < 32) throw new Error("diary_encryption_unconfigured");
  return crypto.createHash("sha256").update(secret, "utf8").digest();
}

function protect(value: string, sensitive: boolean): string {
  if (!sensitive) return value;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return "enc:v1:" + Buffer.concat([iv, tag, encrypted]).toString("base64");
}

function protectBytes(value: Buffer): Buffer {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value), cipher.final()]);
  return Buffer.concat([Buffer.from("HMD1"), iv, cipher.getAuthTag(), encrypted]);
}

function revealBytes(value: Buffer): Buffer {
  if (value.length < 32 || value.subarray(0, 4).toString("ascii") !== "HMD1") throw new Error("diary_attachment_ciphertext_invalid");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), value.subarray(4, 16));
  decipher.setAuthTag(value.subarray(16, 32));
  return Buffer.concat([decipher.update(value.subarray(32)), decipher.final()]);
}

function diaryStorageDir(): string {
  const dbFile = process.env.SOCIAL_DB || "./data/social.db";
  return path.resolve(process.env.DIARY_STORAGE_DIR || path.join(path.dirname(dbFile), "diary-private"));
}

const DIARY_FILE_TYPES = new Set([
  "image/jpeg","image/png","image/webp","image/gif","application/pdf","text/plain","text/csv",
  "application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "audio/webm","audio/ogg","audio/mp4","audio/mpeg","audio/wav","audio/x-wav"
]);

function reveal(value: string, sensitive: boolean): string {
  if (!sensitive || !value.startsWith("enc:v1:")) return value;
  const packed = Buffer.from(value.slice(7), "base64");
  // AES-256-GCM stores a 12-byte IV and 16-byte tag even for an empty plaintext.
  // Therefore 28 decoded bytes is a valid encrypted empty string.
  if (packed.length < 28) throw new Error("diary_ciphertext_invalid");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), packed.subarray(0, 12));
  decipher.setAuthTag(packed.subarray(12, 28));
  return Buffer.concat([decipher.update(packed.subarray(28)), decipher.final()]).toString("utf8");
}

function revealEntry<T extends Json>(row: T): T {
  const sensitive = SPHERES.some((s) => s[0] === row.category_key && s[5] === "sensitive");
  if (!sensitive) return row;
  return {
    ...row,
    title: reveal(String(row.title ?? ""), true),
    body_md: reveal(String(row.body_md ?? ""), true),
    body_plain: reveal(String(row.body_plain ?? ""), true),
    payload_json: reveal(String(row.payload_json ?? "{}"), true),
  };
}

function normalizeTagIds(value: unknown): string[] | null {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 20) return null;
  const ids = [...new Set(value.map((item) => String(item)))];
  if (ids.some((id) => !/^[a-f0-9-]{36}$/i.test(id))) return null;
  return ids;
}

function tagsBelongToUser(database: Database.Database, viewer: string, ids: string[]): boolean {
  if (!ids.length) return true;
  const placeholders = ids.map(() => "?").join(",");
  const row = database.prepare("SELECT COUNT(*) AS count FROM diary_tags WHERE user_id=? AND id IN (" + placeholders + ")").get(viewer, ...ids) as { count: number };
  return row.count === ids.length;
}

function syncEntryTags(database: Database.Database, entryId: string, ids: string[]): void {
  database.prepare("DELETE FROM diary_entry_tags WHERE entry_id=?").run(entryId);
  const insert = database.prepare("INSERT INTO diary_entry_tags(entry_id,tag_id) VALUES(?,?)");
  for (const tagId of ids) insert.run(entryId, tagId);
}


function localDateParts(timestamp: number, tz: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { year: Number(values.year), month: Number(values.month), day: Number(values.day) };
}

function localTimeToEpoch(year: number, month: number, day: number, hour: number, minute: number, tz: string): number {
  const target = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guess = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date(guess));
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    const represented = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
    const delta = target - represented;
    if (!delta) break;
    guess += delta;
  }
  return guess;
}

function nextAlarmAfter(time: string, tzValue: string, after: number): number {
  let tz = tzValue || "UTC";
  try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { tz = "UTC"; }
  const [hour, minute] = time.split(":").map(Number);
  const local = localDateParts(after, tz);
  const day = new Date(Date.UTC(local.year, local.month - 1, local.day));
  for (let offset = 0; offset < 3; offset++) {
    const candidateDay = new Date(day.getTime() + offset * 86400000);
    const candidate = localTimeToEpoch(candidateDay.getUTCFullYear(), candidateDay.getUTCMonth() + 1, candidateDay.getUTCDate(), hour, minute, tz);
    if (candidate > after) return candidate;
  }
  return after + 86400000;
}

const diaryAiHits = new Map<string, number[]>();
async function askDiaryAssistant(viewer: string, text: string, lang: string, tz: string, history: { role: "user" | "assistant"; content: string }[]): Promise<Json> {
  const now = Date.now();
  const recent = (diaryAiHits.get(viewer) || []).filter(value => now - value < 60_000);
  if (recent.length >= 8) throw new Error("diary_ai_rate_limited");
  recent.push(now); diaryAiHits.set(viewer, recent);
  if (diaryAiHits.size > 10_000) diaryAiHits.clear();
  const baseValue = process.env.DIARY_AI_BASE_URL || "http://127.0.0.1:11434/v1";
  const base = baseValue.endsWith("/") ? baseValue.slice(0, -1) : baseValue;
  const model = process.env.DIARY_AI_MODEL || "qwen2.5:3b-instruct";
  const apiKey = process.env.DIARY_AI_API_KEY || "";
  const system = lang === "ru"
    ? "Ты голосовой AI-помощник личного ежедневника HiMeet. Отвечай кратко и полезно. Извлекай только явно сказанные пользователем задачи. Не выдумывай даты, сроки, участников или факты. Верни строго JSON-объект с полями reply (строка), tasks (массив объектов title и due_at), note (строка или null). due_at — ISO 8601 с часовым поясом только если срок явно определён; иначе null. Не создавай ничего сам, только предложи."
    : "You are the HiMeet personal diary voice assistant. Be concise and useful. Extract only tasks explicitly stated by the user. Never invent dates, deadlines, people, or facts. Return a strict JSON object with reply (string), tasks (array of objects with title and due_at), and note (string or null). due_at must be ISO 8601 with timezone only when the user gave a clear deadline; otherwise null. Suggest actions only; do not claim they were saved.";

  const response = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", ...(apiKey ? { authorization: "Bearer " + apiKey } : {}) },
    signal: AbortSignal.timeout(35_000),
    body: JSON.stringify({ model, temperature: 0.2, response_format: { type: "json_object" }, messages: [
      { role: "system", content: system },
      ...history,
      { role: "user", content: JSON.stringify({ current_time: new Date(now).toISOString(), timezone: tz, language: lang, request: text }) },
    ] }),
  });
  if (!response.ok) throw new Error("diary_ai_provider_" + response.status);
  const result = await response.json() as { choices?: { message?: { content?: string } }[] };
  let content = String(result.choices?.[0]?.message?.content || "").trim();
  content = content.replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");

  const first = content.indexOf("{"), last = content.lastIndexOf("}");
  if (first < 0 || last <= first) throw new Error("diary_ai_bad_response");
  const parsed = JSON.parse(content.slice(first, last + 1)) as Json;
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks.slice(0, 12).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Json, title = clean(row.title, 180);
    if (!title) return [];
    let due_at: number | null = null;
    if (typeof row.due_at === "string" && row.due_at.length <= 64) {
      const parsedDate = Date.parse(row.due_at);
      if (Number.isFinite(parsedDate) && parsedDate > now - 60_000 && parsedDate < now + 5 * 366 * 86400000) due_at = parsedDate;
    }
    return [{ title, due_at }];
  }) : [];
  return { reply: clean(parsed.reply, 3000), tasks, note: typeof parsed.note === "string" ? clean(parsed.note, 5000) : null };
}

function featureEnabled(): boolean {
  return process.env.FEATURE_DIARY === "true";
}


let diaryScheduler: ReturnType<typeof setInterval> | null = null;

function createNextPomodoroSession(database: Database.Database, userId: string, completedMode: string, now: number): { id: string; mode: "focus" | "short_break" | "long_break" } | null {
  let mode: "focus" | "short_break" | "long_break";
  if (completedMode === "focus") {
    const row = database.prepare(`SELECT COUNT(*) AS count FROM diary_pomodoro_sessions
      WHERE user_id=? AND mode='focus' AND status='completed'
      AND started_at > COALESCE((SELECT MAX(started_at) FROM diary_pomodoro_sessions
        WHERE user_id=? AND mode='long_break' AND status='completed'),0)`).get(userId, userId) as { count: number };
    mode = Number(row.count) > 0 && Number(row.count) % 4 === 0 ? "long_break" : "short_break";
  } else {
    mode = "focus";
  }
  const planned = mode === "focus" ? 25 * 60 : mode === "short_break" ? 5 * 60 : 15 * 60;
  const id = crypto.randomUUID();
  try {
    database.prepare(`INSERT INTO diary_pomodoro_sessions(id,user_id,mode,status,planned_seconds,elapsed_seconds,current_started_at,started_at,ended_at)
      VALUES(?,?,?,'running',?,0,?,?,NULL)`).run(id, userId, mode, planned, now, now);
    return { id, mode };
  } catch (error) {
    if ((error as Error).message.includes("UNIQUE")) return null;
    throw error;
  }
}

function diaryIsRussian(database: Database.Database, userId: string): boolean {
  const row = database.prepare("SELECT ui_lang FROM diary_settings WHERE user_id=?").get(userId) as { ui_lang?: string } | undefined;
  return row?.ui_lang === "ru";
}

function pomodoroTransitionText(mode: string, isRu: boolean): string {
  if (isRu) return mode === "focus" ? "Началась работа." : mode === "long_break" ? "Начался длинный отдых." : "Начался короткий отдых.";
  return mode === "focus" ? "Focus session started." : mode === "long_break" ? "Long break started." : "Short break started.";
}

function processDiaryDue(): void {
  if (!featureEnabled()) return;
  const database = db();
  const now = Date.now();
  const timers = database.prepare("SELECT id,user_id,label FROM diary_tools WHERE type='timer' AND enabled=1 AND fire_at IS NOT NULL AND fire_at<=?").all(now) as { id: string; user_id: string; label: string }[];
  for (const timer of timers) {
    const result = database.prepare("UPDATE diary_tools SET enabled=0,last_fired_at=?,updated_at=? WHERE id=? AND user_id=? AND type='timer' AND enabled=1 AND fire_at<=?")
      .run(now, now, timer.id, timer.user_id, now);
    if (result.changes) pushTo(timer.user_id, { title: "HiMeet · Timer finished", body: timer.label || "Your timer has finished.", url: "/diary/", tag: "diary-timer-" + timer.id });
  }
  const alarms = database.prepare("SELECT id,user_id,label,time_of_day,tz,repeat_daily,next_fire_at FROM diary_tools WHERE type='alarm' AND enabled=1").all() as { id: string; user_id: string; label: string; time_of_day: string; tz: string; repeat_daily: number; next_fire_at: number | null }[];
  for (const alarm of alarms) {
    const dueAt = Number(alarm.next_fire_at || 0) || nextAlarmAfter(alarm.time_of_day, alarm.tz || "UTC", now);
    if (!alarm.next_fire_at) {
      database.prepare("UPDATE diary_tools SET next_fire_at=? WHERE id=? AND user_id=? AND enabled=1 AND next_fire_at IS NULL").run(dueAt, alarm.id, alarm.user_id);
    }
    if (dueAt > now) continue;
    const next = alarm.repeat_daily ? nextAlarmAfter(alarm.time_of_day, alarm.tz || "UTC", dueAt + 60_000) : null;
    const result = database.prepare("UPDATE diary_tools SET last_fired_at=?,next_fire_at=?,enabled=?,updated_at=? WHERE id=? AND user_id=? AND enabled=1 AND next_fire_at=?")
      .run(dueAt, next, alarm.repeat_daily ? 1 : 0, now, alarm.id, alarm.user_id, dueAt);
    if (result.changes) pushTo(alarm.user_id, { title: "HiMeet · Alarm", body: alarm.label || "Your alarm is ringing.", url: "/diary/", tag: "diary-alarm-" + alarm.id + "-" + dueAt, alarm: true });
  }
  const dueEvents = database.prepare(`SELECT id,user_id,start_at FROM diary_entries
    WHERE type='event' AND status NOT IN ('cancelled','done') AND archived=0 AND deleted_at IS NULL AND start_at IS NOT NULL
      AND reminder_sent_at IS NULL AND start_at>? AND start_at<=?`).all(now, now + 5 * 60_000) as { id: string; user_id: string; start_at: number }[];
  for (const event of dueEvents) {
    if (!hasPush(event.user_id)) continue;
    const sent = database.prepare(`UPDATE diary_entries SET reminder_sent_at=?
      WHERE id=? AND user_id=? AND type='event' AND start_at=? AND reminder_sent_at IS NULL
        AND status<>'cancelled' AND archived=0 AND deleted_at IS NULL`).run(now, event.id, event.user_id, event.start_at);
    if (sent.changes) {
      const isRu = diaryIsRussian(database, event.user_id);
      pushTo(event.user_id, {
        title: isRu ? "HiMeet · Напоминание календаря" : "HiMeet · Calendar reminder",
        body: isRu ? "Событие начнётся через 5 минут." : "Your event starts in 5 minutes.",
        url: "/diary/",
        tag: "diary-event-" + event.id + "-" + event.start_at,
        alarm: true,
      });
    }
  }
  const sessions = database.prepare("SELECT id,user_id,mode,planned_seconds,elapsed_seconds,current_started_at FROM diary_pomodoro_sessions WHERE status='running'").all() as { id: string; user_id: string; mode: string; planned_seconds: number; elapsed_seconds: number; current_started_at: number | null }[];
  for (const session of sessions) {
    const elapsed = Number(session.elapsed_seconds || 0) + Math.max(0, Math.floor((now - Number(session.current_started_at || now)) / 1000));
    if (elapsed < session.planned_seconds) continue;
    const result = database.prepare("UPDATE diary_pomodoro_sessions SET status='completed',elapsed_seconds=planned_seconds,current_started_at=NULL,ended_at=? WHERE id=? AND user_id=? AND status='running'").run(now, session.id, session.user_id);
    if (result.changes) {
      const next = createNextPomodoroSession(database, session.user_id, session.mode, now);
      const isRu = diaryIsRussian(database, session.user_id);
      const title = session.mode === "focus"
        ? (isRu ? "HiMeet · Рабочий интервал завершён" : "HiMeet · Work period complete")
        : (isRu ? "HiMeet · Перерыв завершён" : "HiMeet · Break complete");
      const body = next ? pomodoroTransitionText(next.mode, isRu) : (isRu ? "Время Pomodoro завершено." : "Your Pomodoro timer has finished.");
      pushTo(session.user_id, { title, body, url: "/diary/", tag: "diary-pomodoro-" + session.id, alarm: true });
    }
  }
}

export function startDiaryScheduler(): void {
  if (diaryScheduler || !featureEnabled()) return;
  const tick = () => { try { processDiaryDue(); } catch (error) { console.error("diary scheduler:", (error as Error).message); } };
  tick();
  diaryScheduler = setInterval(tick, 10_000);
  diaryScheduler.unref?.();
}

export async function handleDiary(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<void> {
  if (!featureEnabled()) return send(res, 404, { ok: false, error: "not_found" });
  if (!viewer) return send(res, 401, { ok: false, error: "auth" });
  try {
    const database = db();
    const p = url.pathname.replace(/\/+$/, "") || "/";
    const now = Date.now();

    if (p === "/api/diary/assistant" && req.method === "POST") {
      const body = await readBody(req, 32_000);
      const text = clean(body.text, 12_000);
      const lang = body.lang === "ru" ? "ru" : "en";
      const tz = clean(body.tz, 80) || "UTC";
      if (!text) return send(res, 400, { ok: false, error: "diary_ai_empty_text" });
      try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { return send(res, 400, { ok: false, error: "bad_timezone" }); }
      const history = Array.isArray(body.history) ? body.history.slice(-8).flatMap(item => {
        if (!item || typeof item !== "object") return [];
        const row = item as Json;
        const role = row.role === "assistant" ? "assistant" : row.role === "user" ? "user" : "";
        const content = clean(row.content, 1500);
        return role && content ? [{ role, content } as { role: "user" | "assistant"; content: string }] : [];
      }) : [];
      try {
        const assistant = await askDiaryAssistant(viewer, text, lang, tz, history);
        return send(res, 200, { ok: true, assistant });
      } catch (error) {
        const message = (error as Error).message;
        const status = message === "diary_ai_rate_limited" ? 429 : message.startsWith("diary_ai_provider_") ? 502 : message === "diary_ai_bad_response" ? 502 : 503;
        return send(res, status, { ok: false, error: message === "diary_ai_rate_limited" || message.startsWith("diary_ai_provider_") || message === "diary_ai_bad_response" ? message : "diary_ai_unavailable" });
      }
    }

    if (p === "/api/diary/studio-ai" && req.method === "POST") {
      const body = await readBody(req, 16_000);
      const input = readStudioAiBody(body);
      if (!input) return send(res, 400, { ok: false, error: "studio_ai_bad_request" });
      try {
        const text = await askStudioAi(viewer, input.kind, input.ctx, input.lang);
        return send(res, 200, { ok: true, text });
      } catch (error) {
        const message = (error as Error).message;
        const status = message === "studio_ai_rate_limited" ? 429 : message === "studio_ai_unavailable" ? 503 : 502;
        return send(res, status, { ok: false, error: message === "studio_ai_rate_limited" ? message : "studio_ai_unavailable" });
      }
    }

    if (p === "/api/ai/tts" && req.method === "POST") {
      const body = await readBody(req, 8_000);
      const text = readTtsBody(body);
      if (!text) return send(res, 400, { ok: false, error: "tts_bad_request" });
      try {
        const audio = await synthesizeSpeech(viewer, text);
        res.statusCode = 200;
        res.setHeader("content-type", "audio/mpeg");
        res.setHeader("content-length", String(audio.byteLength));
        res.setHeader("cache-control", "no-store");
        res.end(Buffer.from(audio));
        return;
      } catch (error) {
        const message = (error as Error).message;
        return send(res, message === "tts_rate_limited" ? 429 : 503, { ok: false, error: message === "tts_rate_limited" ? message : "tts_unavailable" });
      }
    }

    if (p === "/api/diary/categories" && req.method === "GET") {
      const rows = database.prepare("SELECT c.key,c.title,c.icon,c.color,c.privacy,COALESCE(u.enabled,1) AS enabled,c.position FROM diary_categories c LEFT JOIN diary_user_categories u ON u.category_key=c.key AND u.user_id=? WHERE c.user_id IS NULL OR c.user_id=? ORDER BY c.position").all(viewer, viewer);
      return send(res, 200, { ok: true, categories: rows });
    }

    if (p === "/api/diary/categories" && req.method === "PUT") {
      const body = await readBody(req);
      if (!Array.isArray(body.categories) || body.categories.length > 32) return send(res, 400, { ok: false, error: "bad_categories" });
      const update = database.prepare("INSERT INTO diary_user_categories(user_id,category_key,enabled) VALUES(?,?,?) ON CONFLICT(user_id,category_key) DO UPDATE SET enabled=excluded.enabled");
      const run = database.transaction((items: unknown[]) => {
        for (const item of items) {
          if (!item || typeof item !== "object") continue;
          const row = item as Json;
          const key = clean(row.key, 32);
          if (!SPHERES.some((s) => s[0] === key)) continue;
          update.run(viewer, key, row.enabled ? 1 : 0);
        }
      });
      run(body.categories);
      return send(res, 200, { ok: true });
    }

    if (p === "/api/diary/settings" && req.method === "GET") {
      const row = database.prepare("SELECT ui_lang,tz,week_start,clock_format,quiet_hours_json,updated_at FROM diary_settings WHERE user_id=?").get(viewer);
      return send(res, 200, { ok: true, settings: row || { ui_lang: "en", tz: clean(url.searchParams.get("tz"), 80) || "UTC", week_start: 1, clock_format: "24h", quiet_hours_json: "{}", updated_at: now } });
    }

    if (p === "/api/diary/settings" && req.method === "PUT") {
      const body = await readBody(req, 16_000);
      const lang = ["ru", "en", "es", "de", "fr", "tr", "uk", "zh", "ar"].includes(String(body.ui_lang)) ? String(body.ui_lang) : "en";
      const tz = clean(body.tz, 80) || "UTC";
      try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { return send(res, 400, { ok: false, error: "bad_timezone" }); }
      const week = Number(body.week_start);
      const format = body.clock_format === "12h" ? "12h" : "24h";
      const quiet = body.quiet_hours && typeof body.quiet_hours === "object" ? JSON.stringify(body.quiet_hours) : "{}";
      database.prepare(`INSERT INTO diary_settings(user_id,ui_lang,tz,week_start,clock_format,quiet_hours_json,updated_at)
        VALUES(?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET ui_lang=excluded.ui_lang,tz=excluded.tz,
        week_start=excluded.week_start,clock_format=excluded.clock_format,quiet_hours_json=excluded.quiet_hours_json,updated_at=excluded.updated_at`)
        .run(viewer, lang, tz, week === 0 || week === 6 ? week : 1, format, quiet, now);
      return send(res, 200, { ok: true });
    }

    if (p === "/api/diary/pomodoro" && req.method === "GET") {
      const tz = clean(url.searchParams.get("tz"), 80) || "UTC";
      try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { return send(res, 400, { ok: false, error: "bad_timezone" }); }
      const day = localDateParts(now, tz);
      const dayStart = localTimeToEpoch(day.year, day.month, day.day, 0, 0, tz);
      const active = database.prepare("SELECT * FROM diary_pomodoro_sessions WHERE user_id=? AND status IN ('running','paused') ORDER BY started_at DESC LIMIT 1").get(viewer) as Json | undefined;
      const recent = database.prepare("SELECT id,mode,status,planned_seconds,elapsed_seconds,started_at,ended_at FROM diary_pomodoro_sessions WHERE user_id=? AND ended_at IS NOT NULL ORDER BY started_at DESC LIMIT 12").all(viewer);
      const focus = database.prepare("SELECT COALESCE(SUM(elapsed_seconds),0) AS seconds FROM diary_pomodoro_sessions WHERE user_id=? AND mode='focus' AND status='completed' AND ended_at>=?").get(viewer, dayStart) as { seconds: number };
      let activeSession: Json | null = null;
      let todayFocusSeconds = Number(focus.seconds || 0);
      if (active) {
        const elapsed = Number(active.elapsed_seconds || 0);
        const liveElapsed = elapsed + (active.status === "running" ? Math.max(0, Math.floor((now - Number(active.current_started_at || now)) / 1000)) : 0);
        activeSession = { ...active, elapsed_seconds: liveElapsed, current_started_at: active.status === "running" ? now : null, remaining_seconds: Math.max(0, Number(active.planned_seconds) - liveElapsed) };
        if (active.mode === "focus" && Number(active.started_at) >= dayStart) todayFocusSeconds += liveElapsed;
      }
      return send(res, 200, { ok: true, active: activeSession, today_focus_seconds: todayFocusSeconds, recent });
    }
    if (p === "/api/diary/pomodoro" && req.method === "POST") {
      const body = await readBody(req, 4_000);
      const mode = ["focus","short_break","long_break"].includes(String(body.mode)) ? String(body.mode) : "";
      const seconds = Number(body.planned_seconds);
      if (!mode || !Number.isSafeInteger(seconds) || seconds < 60 || seconds > 4 * 60 * 60) return send(res, 400, { ok: false, error: "bad_pomodoro_session" });
      const active = database.prepare("SELECT id FROM diary_pomodoro_sessions WHERE user_id=? AND status IN ('running','paused') LIMIT 1").get(viewer);
      if (active) return send(res, 409, { ok: false, error: "pomodoro_already_active" });
      const id = crypto.randomUUID();
      try {
        database.prepare("INSERT INTO diary_pomodoro_sessions(id,user_id,mode,status,planned_seconds,elapsed_seconds,current_started_at,started_at,ended_at) VALUES(?,?,?,'running',?,0,?,?,NULL)")
          .run(id, viewer, mode, seconds, now, now);
      } catch (error) {
        if ((error as Error).message.includes("UNIQUE")) return send(res, 409, { ok: false, error: "pomodoro_already_active" });
        throw error;
      }
      return send(res, 201, { ok: true, session: { id, mode, status: "running", planned_seconds: seconds, elapsed_seconds: 0, remaining_seconds: seconds, current_started_at: now, started_at: now } });
    }
    const pomodoroMatch = p.match(/^\/api\/diary\/pomodoro\/([a-f0-9-]{36})$/i);
    if (pomodoroMatch && req.method === "PATCH") {
      const body = await readBody(req, 4_000);
      const action = clean(body.action, 16);
      const session = database.prepare("SELECT * FROM diary_pomodoro_sessions WHERE id=? AND user_id=?").get(pomodoroMatch[1], viewer) as Json | undefined;
      if (!session) return send(res, 404, { ok: false, error: "not_found" });
      if (!["running","paused"].includes(String(session.status))) return send(res, 409, { ok: false, error: "pomodoro_not_active" });
      let elapsed = Number(session.elapsed_seconds || 0);
      if (session.status === "running") elapsed += Math.max(0, Math.floor((now - Number(session.current_started_at || now)) / 1000));
      if (action === "pause" && session.status === "running") {
        const updated = database.prepare("UPDATE diary_pomodoro_sessions SET status='paused',elapsed_seconds=?,current_started_at=NULL WHERE id=? AND user_id=? AND status='running'").run(elapsed, pomodoroMatch[1], viewer);
        if (!updated.changes) return send(res, 409, { ok: false, error: "pomodoro_not_active" });
      } else if (action === "resume" && session.status === "paused") {
        const updated = database.prepare("UPDATE diary_pomodoro_sessions SET status='running',current_started_at=? WHERE id=? AND user_id=? AND status='paused'").run(now, pomodoroMatch[1], viewer);
        if (!updated.changes) return send(res, 409, { ok: false, error: "pomodoro_not_active" });
      } else if (action === "complete" || action === "cancel") {
        if (action === "complete") elapsed = Math.min(Number(session.planned_seconds), elapsed);
        const updated = database.prepare("UPDATE diary_pomodoro_sessions SET status=?,elapsed_seconds=?,current_started_at=NULL,ended_at=? WHERE id=? AND user_id=? AND status IN ('running','paused')")
          .run(action === "complete" ? "completed" : "cancelled", elapsed, now, pomodoroMatch[1], viewer);
        if (!updated.changes) return send(res, 409, { ok: false, error: "pomodoro_not_active" });
        if (action === "complete" && elapsed >= Number(session.planned_seconds)) {
          const next = createNextPomodoroSession(database, viewer, String(session.mode), now);
          if (hasPush(viewer)) {
            const isRu = diaryIsRussian(database, viewer);
            const title = session.mode === "focus"
              ? (isRu ? "HiMeet · Рабочий интервал завершён" : "HiMeet · Work period complete")
              : (isRu ? "HiMeet · Перерыв завершён" : "HiMeet · Break complete");
            const body = next ? pomodoroTransitionText(next.mode, isRu) : (isRu ? "Время Pomodoro завершено." : "Your Pomodoro timer has finished.");
            pushTo(viewer, { title, body, url: "/diary/", tag: "diary-pomodoro-" + pomodoroMatch[1], alarm: true });
          }
        }
      } else return send(res, 400, { ok: false, error: "bad_pomodoro_action" });
      return send(res, 200, { ok: true });
    }

    if (p === "/api/diary/tools" && req.method === "GET") {
      const tools = database.prepare("SELECT id,type,label,fire_at,duration_ms,time_of_day,repeat_daily,tz,enabled,last_fired_at,next_fire_at,created_at,updated_at FROM diary_tools WHERE user_id=? AND enabled=1 ORDER BY created_at DESC").all(viewer);
      return send(res, 200, { ok: true, tools });
    }

    if (p === "/api/diary/tools" && req.method === "POST") {
      const body = await readBody(req, 8_000);
      const type = clean(body.type, 8);
      const label = clean(body.label, 80);
      const id = crypto.randomUUID();
      if (type === "timer") {
        const seconds = Number(body.duration_seconds);
        if (!Number.isSafeInteger(seconds) || seconds < 1 || seconds > 604800) return send(res, 400, { ok: false, error: "bad_timer_duration" });
        database.prepare("INSERT INTO diary_tools(id,user_id,type,label,fire_at,duration_ms,time_of_day,tz,enabled,created_at,updated_at) VALUES(?,?, 'timer',?,?,?,NULL,'UTC',1,?,?)")
          .run(id, viewer, label || "Timer", now + seconds * 1000, seconds * 1000, now, now);
        return send(res, 201, { ok: true, tool: { id, type, label: label || "Timer", fire_at: now + seconds * 1000, duration_ms: seconds * 1000, enabled: 1 } });
      }
      if (type === "alarm") {
        const timeOfDay = clean(body.time_of_day, 5);
        const tz = clean(body.tz, 80) || "UTC";
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeOfDay)) return send(res, 400, { ok: false, error: "bad_alarm_time" });
        try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { return send(res, 400, { ok: false, error: "bad_timezone" }); }
        const repeatDaily = body.repeat_daily === false ? 0 : 1;
        const nextFireAt = nextAlarmAfter(timeOfDay, tz, now);
        database.prepare("INSERT INTO diary_tools(id,user_id,type,label,fire_at,duration_ms,time_of_day,repeat_daily,tz,enabled,last_fired_at,next_fire_at,created_at,updated_at) VALUES(?,?, 'alarm',?,NULL,NULL,?,?,?,1,0,?,?,?)")
          .run(id, viewer, label || "Alarm", timeOfDay, repeatDaily, tz, nextFireAt, now, now);
        return send(res, 201, { ok: true, tool: { id, type, label: label || "Alarm", time_of_day: timeOfDay, repeat_daily: repeatDaily, tz, next_fire_at: nextFireAt, enabled: 1 } });
      }
      return send(res, 400, { ok: false, error: "bad_tool_type" });
    }

    const diaryToolMatch = p.match(/^\/api\/diary\/tools\/([a-f0-9-]{36})$/i);
    if (diaryToolMatch && req.method === "DELETE") {
      const result = database.prepare("DELETE FROM diary_tools WHERE id=? AND user_id=?").run(diaryToolMatch[1], viewer);
      return send(res, result.changes ? 200 : 404, result.changes ? { ok: true } : { ok: false, error: "not_found" });
    }

    if (p === "/api/diary/tags" && req.method === "GET") {
      const tags = database.prepare("SELECT id,name,color,created_at FROM diary_tags WHERE user_id=? ORDER BY name COLLATE NOCASE").all(viewer);
      return send(res, 200, { ok: true, tags });
    }

    if (p === "/api/diary/tags" && req.method === "POST") {
      const body = await readBody(req, 8_000);
      const name = clean(body.name, 40);
      const color = clean(body.color, 7) || "#94A3B8";
      if (!name || !/^#[0-9a-f]{6}$/i.test(color)) return send(res, 400, { ok: false, error: "bad_tag" });
      const id = crypto.randomUUID();
      try { database.prepare("INSERT INTO diary_tags(id,user_id,name,color,created_at) VALUES(?,?,?,?,?)").run(id, viewer, name, color, now); }
      catch (error) { if ((error as Error).message.includes("UNIQUE")) return send(res, 409, { ok: false, error: "tag_exists" }); throw error; }
      return send(res, 201, { ok: true, tag: { id, name, color, created_at: now } });
    }

    const tagMatch = p.match(/^\/api\/diary\/tags\/([a-f0-9-]{36})$/i);
    if (tagMatch) {
      const id = tagMatch[1];
      const ownedTag = database.prepare("SELECT id,name,color,created_at FROM diary_tags WHERE id=? AND user_id=?").get(id, viewer) as { id: string; name: string; color: string; created_at: number } | undefined;
      if (!ownedTag) return send(res, 404, { ok: false, error: "not_found" });
      if (req.method === "DELETE") { database.prepare("DELETE FROM diary_tags WHERE id=? AND user_id=?").run(id, viewer); return send(res, 200, { ok: true }); }
      if (req.method === "PATCH") {
        const body = await readBody(req, 8_000);
        const name = body.name === undefined ? ownedTag.name : clean(body.name, 40);
        const color = body.color === undefined ? ownedTag.color : clean(body.color, 7);
        if (!name || !/^#[0-9a-f]{6}$/i.test(color)) return send(res, 400, { ok: false, error: "bad_tag" });
        try { database.prepare("UPDATE diary_tags SET name=?,color=? WHERE id=? AND user_id=?").run(name, color, id, viewer); }
        catch (error) { if ((error as Error).message.includes("UNIQUE")) return send(res, 409, { ok: false, error: "tag_exists" }); throw error; }
        return send(res, 200, { ok: true });
      }
      res.setHeader("Allow", "PATCH, DELETE");
      return send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    if (p === "/api/diary/entries" && req.method === "GET") {
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
      const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
      const before = Number(url.searchParams.get("before")) || Number.MAX_SAFE_INTEGER;
      const category = clean(url.searchParams.get("category"), 32);
      const tagId = clean(url.searchParams.get("tag"), 36);
      const rows = database.prepare(`SELECT id,type,title,body_md,body_plain,lang,category_key,payload_json,pinned,archived,
        due_at,start_at,end_at,tz,priority,rrule,status,parent_id,position,created_at,updated_at
        FROM diary_entries WHERE user_id=? AND deleted_at IS NULL AND updated_at<?
        AND (?='' OR category_key=?)
        AND (?='' OR EXISTS (SELECT 1 FROM diary_entry_tags et JOIN diary_tags t ON t.id=et.tag_id WHERE et.entry_id=diary_entries.id AND t.user_id=? AND et.tag_id=?))
        ORDER BY pinned DESC, updated_at DESC, id DESC LIMIT ? OFFSET ?`)
        .all(viewer, before, category, category, tagId, viewer, tagId, limit + 1, offset) as Json[];
      const hasMore = rows.length > limit;
      const visible = rows.slice(0, limit).map((row) => revealEntry(row));
      const entries = visible;
      const entryIds = entries.map((entry) => String(entry.id));
      const tagMap = new Map<string, { id: string; name: string; color: string }[]>();
      if (entryIds.length) {
        const placeholders = entryIds.map(() => "?").join(",");
        const links = database.prepare("SELECT et.entry_id,t.id,t.name,t.color FROM diary_entry_tags et JOIN diary_tags t ON t.id=et.tag_id WHERE t.user_id=? AND et.entry_id IN (" + placeholders + ") ORDER BY t.name COLLATE NOCASE").all(viewer, ...entryIds) as { entry_id: string; id: string; name: string; color: string }[];
        for (const tag of links) { const list = tagMap.get(tag.entry_id) || []; list.push({ id: tag.id, name: tag.name, color: tag.color }); tagMap.set(tag.entry_id, list); }
      }
      const attachmentMap = new Map<string, { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: number; url: string }[]>();
      if (entryIds.length) {
        const placeholders = entryIds.map(() => "?").join(",");
        const attachments = database.prepare("SELECT a.id,a.entry_id,a.file_name,a.mime_type,a.size_bytes,a.created_at,e.category_key FROM diary_attachments a JOIN diary_entries e ON e.id=a.entry_id WHERE a.user_id=? AND e.user_id=? AND e.deleted_at IS NULL AND a.entry_id IN (" + placeholders + ") ORDER BY a.created_at").all(viewer, viewer, ...entryIds) as { id: string; entry_id: string; file_name: string; mime_type: string; size_bytes: number; created_at: number; category_key: string }[];
        for (const item of attachments) { const list = attachmentMap.get(item.entry_id) || []; const sensitive = SPHERES.some(s => s[0] === item.category_key && s[5] === "sensitive"); list.push({ id: item.id, file_name: reveal(item.file_name, sensitive), mime_type: item.mime_type, size_bytes: item.size_bytes, created_at: item.created_at, url: "/api/diary/attachments/" + item.id }); attachmentMap.set(item.entry_id, list); }
      }
      return send(res, 200, { ok: true, entries: entries.map((entry) => ({ ...entry, tags: tagMap.get(String(entry.id)) || [], attachments: attachmentMap.get(String(entry.id)) || [] })), has_more: hasMore, next_offset: offset + entries.length });
    }

    if (p === "/api/diary/trash" && req.method === "GET") {
      const cutoff = now - 30 * 24 * 60 * 60 * 1000;
      const expired = database.prepare("SELECT id FROM diary_entries WHERE user_id=? AND deleted_at IS NOT NULL AND deleted_at<=? ORDER BY deleted_at LIMIT 200").all(viewer, cutoff) as { id: string }[];
      if (expired.length) {
        const ids = expired.map(item => item.id);
        const placeholders = ids.map(() => "?").join(",");
        const files = database.prepare("SELECT storage_key FROM diary_attachments WHERE user_id=? AND entry_id IN (" + placeholders + ")").all(viewer, ...ids) as { storage_key: string }[];
        database.transaction(() => {
          database.prepare("DELETE FROM diary_entries WHERE user_id=? AND id IN (" + placeholders + ") AND deleted_at<=?").run(viewer, ...ids, cutoff);
        })();
        for (const file of files) if (/^[a-f0-9-]{36}\.bin$/i.test(file.storage_key)) {
          try { fs.unlinkSync(path.join(diaryStorageDir(), file.storage_key)); } catch {}
        }
      }
      const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 50));
      const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
      const rows = database.prepare(`SELECT id,type,title,body_md,body_plain,lang,category_key,payload_json,pinned,archived,
        due_at,start_at,end_at,tz,priority,rrule,status,parent_id,position,created_at,updated_at,deleted_at
        FROM diary_entries WHERE user_id=? AND deleted_at IS NOT NULL AND deleted_at>? ORDER BY deleted_at DESC,id DESC LIMIT ? OFFSET ?`)
        .all(viewer, cutoff, limit + 1, offset) as Json[];
      const hasMore = rows.length > limit;
      const entries = rows.slice(0, limit).map(row => ({ ...revealEntry(row), tags: [], attachments: [] }));
      return send(res, 200, { ok: true, entries, has_more: hasMore, next_offset: offset + entries.length });
    }

    const restoreDeletedMatch = p.match(/^\/api\/diary\/entries\/([a-f0-9-]{36})\/restore$/i);
    if (restoreDeletedMatch && req.method === "POST") {
      const id = restoreDeletedMatch[1];
      const cutoff = now - 30 * 24 * 60 * 60 * 1000;
      const result = database.prepare("UPDATE diary_entries SET deleted_at=NULL,updated_at=? WHERE id=? AND user_id=? AND deleted_at>?").run(now, id, viewer, cutoff);
      if (!result.changes) return send(res, 404, { ok: false, error: "not_found_or_expired" });
      return send(res, 200, { ok: true });
    }

    if (p === "/api/diary/entries" && req.method === "POST") {
      const body = await readBody(req);
      const type = String(body.type ?? "note");
      if (!["note", "task", "event"].includes(type)) return send(res, 400, { ok: false, error: "bad_type" });
      const dueAt = body.due_at == null || body.due_at === "" ? null : Number(body.due_at);
      const startAt = body.start_at == null || body.start_at === "" ? null : Number(body.start_at);
      const endAt = body.end_at == null || body.end_at === "" ? null : Number(body.end_at);
      if ([dueAt, startAt, endAt].some((v) => v !== null && (!Number.isSafeInteger(v) || v < 0))) return send(res, 400, { ok: false, error: "bad_date" });
      if (startAt !== null && endAt !== null && endAt < startAt) return send(res, 400, { ok: false, error: "bad_date_range" });
      const title = clean(body.title, 240);
      const bodyMd = clean(body.body_md, 40_000);
      const category = clean(body.category_key, 32) || "misc";
      const id = crypto.randomUUID();
      const tz = clean(body.tz, 80) || "UTC";
      try { new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { return send(res, 400, { ok: false, error: "bad_timezone" }); }
      if (!SPHERES.some((s) => s[0] === category)) return send(res, 400, { ok: false, error: "bad_category" });
      const sensitive = SPHERES.some((s) => s[0] === category && s[5] === "sensitive");
      const safeTitle = protect(title, sensitive);
      const safeBody = protect(bodyMd, sensitive);
      const plain = bodyMd.replace(/[#*_`>!()-]/g, " ").slice(0, 40_000);
      const safePlain = protect(plain, sensitive);
      const safePayload = protect(JSON.stringify(body.payload && typeof body.payload === "object" ? body.payload : {}), sensitive);
      const requestedTags = normalizeTagIds(body.tag_ids);
      if (!requestedTags) return send(res, 400, { ok: false, error: "bad_tags" });
      if (!tagsBelongToUser(database, viewer, requestedTags)) return send(res, 400, { ok: false, error: "bad_tags" });
      const insert = database.transaction(() => {
        database.prepare(`INSERT INTO diary_entries(id,user_id,type,title,body_md,body_plain,lang,category_key,payload_json,tz,
          due_at,start_at,end_at,priority,rrule,status,created_at,updated_at)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, viewer, type, safeTitle, safeBody, safePlain,
          clean(body.lang, 8) || "en", category, safePayload,
          tz, dueAt, startAt, endAt,
          Math.max(0, Math.min(3, Number(body.priority) || 0)), clean(body.rrule, 500) || null, "open", now, now);
        database.prepare("INSERT INTO diary_versions(id,entry_id,user_id,title,body_md,created_at) VALUES(?,?,?,?,?,?)")
          .run(crypto.randomUUID(), id, viewer, safeTitle, safeBody, now);
        syncEntryTags(database, id, requestedTags);
      });
      insert();
      return send(res, 201, { ok: true, id });
    }

    const attachmentCollection = p.match(/^\/api\/diary\/entries\/([a-f0-9-]{36})\/attachments$/i);
    if (attachmentCollection) {
      const entryId = attachmentCollection[1];
      const ownedEntry = database.prepare("SELECT id,category_key FROM diary_entries WHERE id=? AND user_id=? AND deleted_at IS NULL").get(entryId, viewer) as { id: string; category_key: string } | undefined;
      if (!ownedEntry) return send(res, 404, { ok: false, error: "not_found" });
      if (req.method === "GET") {
        const attachments = database.prepare("SELECT a.id,a.file_name,a.mime_type,a.size_bytes,a.created_at,e.category_key FROM diary_attachments a JOIN diary_entries e ON e.id=a.entry_id WHERE a.entry_id=? AND a.user_id=? AND e.user_id=? AND e.deleted_at IS NULL ORDER BY a.created_at").all(entryId, viewer, viewer) as { id: string; file_name: string; mime_type: string; size_bytes: number; created_at: number; category_key: string }[];
        return send(res, 200, { ok: true, attachments: attachments.map(item => ({ ...item, file_name: reveal(item.file_name, SPHERES.some(s => s[0] === item.category_key && s[5] === "sensitive")), url: "/api/diary/attachments/" + item.id })) });
      }
      if (req.method === "POST") {
        const body = await readBody(req, 6_000_000);
        const fileName = clean(body.file_name, 180).replace(/[\\/:*?"<>|]/g, "_").replace(/[\u0000-\u001f]/g, "") || "attachment";
        const mimeType = clean(body.mime_type, 120).toLowerCase().split(";")[0];
        const encoded = String(body.data_base64 ?? "");
        if (!DIARY_FILE_TYPES.has(mimeType) || !encoded) return send(res, 400, { ok: false, error: "bad_attachment" });
        if (encoded.length > 5_600_000) return send(res, 413, { ok: false, error: "attachment_too_large" });
        const bytes = Buffer.from(encoded, "base64");
        if (!bytes.length || bytes.length > 4 * 1024 * 1024 || bytes.toString("base64") !== encoded) return send(res, 413, { ok: false, error: "attachment_too_large_or_invalid" });
        const quota = database.prepare("SELECT COUNT(*) AS count,COALESCE(SUM(size_bytes),0) AS total FROM diary_attachments WHERE entry_id=? AND user_id=?").get(entryId, viewer) as { count: number; total: number };
        if (quota.count >= 10 || quota.total + bytes.length > 20 * 1024 * 1024) return send(res, 413, { ok: false, error: "attachment_quota_exceeded" });
        const id = crypto.randomUUID();
        const storageKey = id + ".bin";
        const sensitive = SPHERES.some(s => s[0] === ownedEntry.category_key && s[5] === "sensitive");
        const stored = sensitive ? protectBytes(bytes) : bytes;
        const dir = diaryStorageDir();
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
        fs.chmodSync(dir, 0o700);
        fs.writeFileSync(path.join(dir, storageKey), stored, { flag: "wx", mode: 0o600 });
        try {
          database.prepare("INSERT INTO diary_attachments(id,entry_id,user_id,file_name,mime_type,size_bytes,storage_key,encrypted,created_at) VALUES(?,?,?,?,?,?,?,?,?)")
            .run(id, entryId, viewer, protect(fileName, sensitive), mimeType, bytes.length, storageKey, sensitive ? 1 : 0, now);
        } catch (error) { try { fs.unlinkSync(path.join(dir, storageKey)); } catch {} throw error; }
        return send(res, 201, { ok: true, attachment: { id, file_name: fileName, mime_type: mimeType, size_bytes: bytes.length, created_at: now, url: "/api/diary/attachments/" + id } });
      }
      res.setHeader("Allow", "GET, POST");
      return send(res, 405, { ok: false, error: "method_not_allowed" });
    }

    const attachmentMatch = p.match(/^\/api\/diary\/attachments\/([a-f0-9-]{36})(?:\/delete)?$/i);
    if (attachmentMatch) {
      const id = attachmentMatch[1];
      const item = database.prepare("SELECT a.id,a.file_name,a.mime_type,a.size_bytes,a.storage_key,a.encrypted,e.category_key FROM diary_attachments a JOIN diary_entries e ON e.id=a.entry_id WHERE a.id=? AND a.user_id=? AND e.user_id=? AND e.deleted_at IS NULL").get(id, viewer, viewer) as { id: string; file_name: string; mime_type: string; size_bytes: number; storage_key: string; encrypted: number; category_key: string } | undefined;
      if (!item || !/^[a-f0-9-]{36}\.bin$/i.test(item.storage_key)) return send(res, 404, { ok: false, error: "not_found" });
      if (req.method === "DELETE" || (req.method === "POST" && p.endsWith("/delete"))) {
        database.prepare("DELETE FROM diary_attachments WHERE id=? AND user_id=?").run(id, viewer);
        try { fs.unlinkSync(path.join(diaryStorageDir(), item.storage_key)); } catch {}
        return send(res, 200, { ok: true });
      }
      if (req.method !== "GET") { res.setHeader("Allow", "GET, POST, DELETE"); return send(res, 405, { ok: false, error: "method_not_allowed" }); }
      const storedContent = fs.readFileSync(path.join(diaryStorageDir(), item.storage_key));
      const content = item.encrypted ? Buffer.from(revealBytes(storedContent)) : storedContent;
      const fileName = reveal(item.file_name, SPHERES.some(s => s[0] === item.category_key && s[5] === "sensitive"));
      const disposition = "inline; filename*=UTF-8''" + encodeURIComponent(fileName);
      res.writeHead(200, { "Content-Type": item.mime_type, "Content-Length": content.length, "Content-Disposition": disposition, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" });
      res.end(content);
      return;
    }

    const versionsMatch = p.match(/^\/api\/diary\/entries\/([a-f0-9-]{36})\/versions$/i);
    if (versionsMatch) {
      if (req.method !== "GET") { res.setHeader("Allow", "GET"); return send(res, 405, { ok: false, error: "method_not_allowed" }); }
      const entryId = versionsMatch[1];
      const entry = database.prepare("SELECT id FROM diary_entries WHERE id=? AND user_id=? AND deleted_at IS NULL").get(entryId, viewer);
      if (!entry) return send(res, 404, { ok: false, error: "not_found" });
      const versions = database.prepare("SELECT id,title,created_at FROM diary_versions WHERE entry_id=? AND user_id=? ORDER BY created_at DESC,id DESC LIMIT 10")
        .all(entryId, viewer) as { id: string; title: string; created_at: number }[];
      return send(res, 200, { ok: true, versions: versions.map(version => ({
        id: version.id,
        title: reveal(version.title, version.title.startsWith("enc:v1:")),
        created_at: version.created_at,
      })) });
    }

    const restoreMatch = p.match(/^\/api\/diary\/entries\/([a-f0-9-]{36})\/restore\/([a-f0-9-]{36})$/i);
    if (restoreMatch) {
      if (req.method !== "POST") { res.setHeader("Allow", "POST"); return send(res, 405, { ok: false, error: "method_not_allowed" }); }
      const entryId = restoreMatch[1];
      const versionId = restoreMatch[2];
      const ownedEntry = database.prepare("SELECT * FROM diary_entries WHERE id=? AND user_id=? AND deleted_at IS NULL")
        .get(entryId, viewer) as (Json & { title: string; body_md: string; category_key: string }) | undefined;
      if (!ownedEntry) return send(res, 404, { ok: false, error: "not_found" });
      const version = database.prepare("SELECT title,body_md FROM diary_versions WHERE id=? AND entry_id=? AND user_id=?")
        .get(versionId, entryId, viewer) as { title: string; body_md: string } | undefined;
      if (!version) return send(res, 404, { ok: false, error: "version_not_found" });
      const sensitive = SPHERES.some(s => s[0] === ownedEntry.category_key && s[5] === "sensitive");
      const restoredTitle = reveal(version.title, version.title.startsWith("enc:v1:"));
      const restoredBody = reveal(version.body_md, version.body_md.startsWith("enc:v1:"));
      const safeTitle = protect(restoredTitle, sensitive);
      const safeBody = protect(restoredBody, sensitive);
      const safePlain = protect(restoredBody.replace(/[#*_\x60>!()-]/g, " ").slice(0, 40_000), sensitive);
      database.transaction(() => {
        // Preserve the current state before applying the selected historical snapshot.
        database.prepare("INSERT INTO diary_versions(id,entry_id,user_id,title,body_md,created_at) VALUES(?,?,?,?,?,?)")
          .run(crypto.randomUUID(), entryId, viewer, ownedEntry.title, ownedEntry.body_md, now);
        database.prepare("UPDATE diary_entries SET title=?,body_md=?,body_plain=?,updated_at=? WHERE id=? AND user_id=?")
          .run(safeTitle, safeBody, safePlain, now, entryId, viewer);
        // Record the restored state as a new version; history remains chronological.
        database.prepare("INSERT INTO diary_versions(id,entry_id,user_id,title,body_md,created_at) VALUES(?,?,?,?,?,?)")
          .run(crypto.randomUUID(), entryId, viewer, safeTitle, safeBody, now);
        database.prepare("DELETE FROM diary_versions WHERE entry_id=? AND user_id=? AND id NOT IN (SELECT id FROM diary_versions WHERE entry_id=? AND user_id=? ORDER BY created_at DESC,id DESC LIMIT 10)")
          .run(entryId, viewer, entryId, viewer);
      })();
      return send(res, 200, { ok: true });
    }

    const match = p.match(/^\/api\/diary\/entries\/([a-f0-9-]{36})$/i);
    if (match) {
      const id = match[1];
      const owned = database.prepare("SELECT * FROM diary_entries WHERE id=? AND user_id=? AND deleted_at IS NULL").get(id, viewer) as (Json & { title: string; body_md: string }) | undefined;
      if (!owned) return send(res, 404, { ok: false, error: "not_found" });
      const current = revealEntry(owned);
      if (req.method === "GET") return send(res, 200, { ok: true, entry: current });
      if (req.method === "DELETE") {
        database.prepare("UPDATE diary_entries SET deleted_at=?,updated_at=? WHERE id=? AND user_id=?").run(now, now, id, viewer);
        return send(res, 200, { ok: true });
      }
      if (req.method === "PATCH") {
        const body = await readBody(req);
        const title = body.title === undefined ? String(current.title) : clean(body.title, 240);
        const bodyMd = body.body_md === undefined ? String(current.body_md) : clean(body.body_md, 40_000);
        const category = body.category_key === undefined ? String(current.category_key) : clean(body.category_key, 32);
        const type = body.type === undefined ? String(owned.type) : String(body.type);
        if (!["note", "task", "event"].includes(type)) return send(res, 400, { ok: false, error: "bad_type" });
        if (!SPHERES.some((s) => s[0] === category)) return send(res, 400, { ok: false, error: "bad_category" });
        const wasSensitive = SPHERES.some((s) => s[0] === owned.category_key && s[5] === "sensitive");
        const willBeSensitive = SPHERES.some((s) => s[0] === category && s[5] === "sensitive");
        const dueAt = body.due_at === undefined ? (owned.due_at == null ? null : Number(owned.due_at)) : body.due_at === null || body.due_at === "" ? null : Number(body.due_at);
        const startAt = body.start_at === undefined ? (owned.start_at == null ? null : Number(owned.start_at)) : body.start_at === null || body.start_at === "" ? null : Number(body.start_at);
        const endAt = body.end_at === undefined ? (owned.end_at == null ? null : Number(owned.end_at)) : body.end_at === null || body.end_at === "" ? null : Number(body.end_at);
        if ([dueAt, startAt, endAt].some((v) => v !== null && (!Number.isSafeInteger(v) || v < 0))) return send(res, 400, { ok: false, error: "bad_date" });
        if (startAt !== null && endAt !== null && endAt < startAt) return send(res, 400, { ok: false, error: "bad_date_range" });
        const status = body.status === undefined ? String(owned.status) : clean(body.status, 24);
        if (!["open", "done", "cancelled", "in_progress"].includes(status)) return send(res, 400, { ok: false, error: "bad_status" });
        const requestedTags = body.tag_ids === undefined ? null : normalizeTagIds(body.tag_ids);
        if (body.tag_ids !== undefined && !requestedTags) return send(res, 400, { ok: false, error: "bad_tags" });
        if (requestedTags && !tagsBelongToUser(database, viewer, requestedTags)) return send(res, 400, { ok: false, error: "bad_tags" });
        const sensitive = SPHERES.some((s) => s[0] === category && s[5] === "sensitive");
        const safeTitle = protect(title, sensitive);
        const safeBody = protect(bodyMd, sensitive);
        const safePlain = protect(bodyMd.replace(/[#*_\x60>!()-]/g, " ").slice(0, 40_000), sensitive);
        const stagedAttachments: { id: string; oldStorageKey: string; newStorageKey: string; fileName: string }[] = [];
        if (wasSensitive !== willBeSensitive) {
          const attachments = database.prepare("SELECT id,file_name,storage_key,encrypted FROM diary_attachments WHERE entry_id=? AND user_id=?")
            .all(id, viewer) as { id: string; file_name: string; storage_key: string; encrypted: number }[];
          const dir = diaryStorageDir();
          fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
          fs.chmodSync(dir, 0o700);
          try {
            for (const attachment of attachments) {
              if (!/^[a-f0-9-]{36}\.bin$/i.test(attachment.storage_key)) throw new Error("diary_attachment_storage_key_invalid");
              const oldPath = path.join(dir, attachment.storage_key);
              if (!fs.existsSync(oldPath)) throw new Error("diary_attachment_file_missing");
              const stored = fs.readFileSync(oldPath);
              const plain = attachment.encrypted ? revealBytes(stored) : stored;
              const nextStored = willBeSensitive ? protectBytes(plain) : plain;
              const nextFileName = protect(reveal(attachment.file_name, wasSensitive), willBeSensitive);
              const newStorageKey = crypto.randomUUID() + ".bin";
              fs.writeFileSync(path.join(dir, newStorageKey), nextStored, { flag: "wx", mode: 0o600 });
              stagedAttachments.push({
                id: attachment.id,
                oldStorageKey: attachment.storage_key,
                newStorageKey,
                fileName: nextFileName,
              });
            }
          } catch (error) {
            for (const attachment of stagedAttachments) {
              try { fs.unlinkSync(path.join(dir, attachment.newStorageKey)); } catch {}
            }
            throw error;
          }
        }
        try {
          database.transaction(() => {
            if (wasSensitive !== willBeSensitive) {
              const currentCount = (database.prepare("SELECT COUNT(*) AS count FROM diary_attachments WHERE entry_id=? AND user_id=?").get(id, viewer) as { count: number }).count;
              if (currentCount !== stagedAttachments.length) throw new Error("diary_attachments_changed_during_privacy_update");
            }
            for (const attachment of stagedAttachments) {
              const updated = database.prepare("UPDATE diary_attachments SET storage_key=?,encrypted=?,file_name=? WHERE id=? AND entry_id=? AND user_id=? AND storage_key=?")
                .run(attachment.newStorageKey, willBeSensitive ? 1 : 0, attachment.fileName, attachment.id, id, viewer, attachment.oldStorageKey);
              if (updated.changes !== 1) throw new Error("diary_attachments_changed_during_privacy_update");
            }
            database.prepare(`UPDATE diary_entries SET type=?,title=?,body_md=?,body_plain=?,category_key=?,due_at=?,start_at=?,end_at=?,pinned=?,archived=?,status=?,
              reminder_sent_at=CASE WHEN type<>? OR COALESCE(start_at,-1)<>COALESCE(?,-1) THEN NULL ELSE reminder_sent_at END,updated_at=?
              WHERE id=? AND user_id=?`).run(type, safeTitle, safeBody, safePlain, category, dueAt, startAt, endAt,
              body.pinned === undefined ? Number(owned.pinned) : body.pinned ? 1 : 0,
              body.archived === undefined ? Number(owned.archived) : body.archived ? 1 : 0,
              status, type, startAt, now, id, viewer);
            if (requestedTags) syncEntryTags(database, id, requestedTags);
            if (body.title !== undefined || body.body_md !== undefined || body.category_key !== undefined) {
              database.prepare("INSERT INTO diary_versions(id,entry_id,user_id,title,body_md,created_at) VALUES(?,?,?,?,?,?)")
                .run(crypto.randomUUID(), id, viewer, safeTitle, safeBody, now);
              database.prepare("DELETE FROM diary_versions WHERE entry_id=? AND user_id=? AND id NOT IN (SELECT id FROM diary_versions WHERE entry_id=? AND user_id=? ORDER BY created_at DESC LIMIT 10)")
                .run(id, viewer, id, viewer);
            }
          })();
        } catch (error) {
          for (const attachment of stagedAttachments) {
            try { fs.unlinkSync(path.join(diaryStorageDir(), attachment.newStorageKey)); } catch {}
          }
          throw error;
        }
        for (const attachment of stagedAttachments) {
          try { fs.unlinkSync(path.join(diaryStorageDir(), attachment.oldStorageKey)); } catch {}
        }
        return send(res, 200, { ok: true });
      }
    }

    if (p === "/api/diary/entries" || p === "/api/diary/categories" || p === "/api/diary/settings" || p === "/api/diary/tags" || p === "/api/diary/tools" || p === "/api/diary/pomodoro") {
      res.setHeader("Allow", "GET, POST, PUT, PATCH, DELETE");
      return send(res, 405, { ok: false, error: "method_not_allowed" });
    }
    return send(res, 404, { ok: false, error: "not_found" });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    const message = err.message;
    const requestId = crypto.randomUUID();
    const status = message === "bad_json" ? 400 : message === "body_too_large" ? 413 : 500;
    if (status === 500) {
      const details = error as Error & { code?: string; errno?: number };
      console.error("[diary] request failed", JSON.stringify({
        requestId,
        method: req.method || "UNKNOWN",
        path: url.pathname,
        errorName: err.name,
        errorCode: details.code || null,
        errorNumber: details.errno ?? null,
        errorMessage: err.message,
        stack: err.stack || null,
      }));
    }
    return send(res, status, {
      ok: false,
      error: status === 500 ? "diary_internal_error" : message,
      ...(status === 500 ? { request_id: requestId } : {}),
    });
  }
}
