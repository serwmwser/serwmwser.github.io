// Ядро автопубликации HiMeet: площадки, шифрование токенов, SQLite-хранилище подключений и заданий.
// Маршруты и оркестрация — publish.ts, OAuth и загрузка видео на площадки — publishproviders.ts.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import Database from "better-sqlite3";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
const KEY_FILE = process.env.PUBLISH_KEY_FILE || "./data/publish.key";
const MEDIA_DIR = process.env.MEDIA_DIR || "./data/media";

export type Aspect = "9:16" | "16:9";
export type AspectKey = "portrait" | "landscape";

/** Площадки, к которым подключается аккаунт (одна запись на площадку у пользователя). */
export const ACCOUNT_PLATFORMS = ["youtube", "tiktok", "instagram", "vk", "telegram", "max", "x", "pinterest", "twitch", "starmaker"] as const;
export type PlatformId = (typeof ACCOUNT_PLATFORMS)[number];

/** Куда именно публикуется ролик: у YouTube два формата (16:9 и Shorts 9:16). */
export const TARGETS = ["youtube", "youtube_shorts", "tiktok", "instagram", "vk", "telegram", "max", "x", "pinterest", "twitch", "starmaker"] as const;
export type TargetId = (typeof TARGETS)[number];

export const TARGET_PLATFORM: Record<TargetId, PlatformId> = {
  youtube: "youtube", youtube_shorts: "youtube", tiktok: "tiktok", instagram: "instagram", vk: "vk",
  telegram: "telegram", max: "max", x: "x", pinterest: "pinterest", twitch: "twitch", starmaker: "starmaker",
};
export const TARGET_ASPECT: Record<TargetId, Aspect> = {
  youtube: "16:9", youtube_shorts: "9:16", tiktok: "9:16", instagram: "9:16", vk: "9:16",
  telegram: "9:16", max: "9:16", x: "9:16", pinterest: "9:16", twitch: "9:16", starmaker: "9:16",
};

/** oauth — вход через сайт площадки; target — бот + chat id канала; unsupported — площадка не принимает видео через API;
 *  manual — у площадки нет публичного API загрузки: студия готовит файл, а пользователь загружает его в приложении площадки. */
export type PlatformKind = "oauth" | "target" | "unsupported" | "manual";
export const PLATFORM_META: Record<PlatformId, { kind: PlatformKind; title: string; needsTarget: boolean; targetHint?: string; env?: [string, string] }> = {
  youtube: { kind: "oauth", title: "YouTube", needsTarget: false, env: ["YT_CLIENT_ID", "YT_CLIENT_SECRET"] },
  tiktok: { kind: "oauth", title: "TikTok", needsTarget: false, env: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"] },
  instagram: { kind: "oauth", title: "Instagram", needsTarget: false, env: ["IG_CLIENT_ID", "IG_CLIENT_SECRET"] },
  vk: { kind: "oauth", title: "VK", needsTarget: false, env: ["VK_CLIENT_ID", "VK_CLIENT_SECRET"] },
  telegram: { kind: "target", title: "Telegram", needsTarget: true, targetHint: "@канал или -100… (бот — администратор канала)", env: ["PUBLISH_TG_BOT_TOKEN", ""] },
  max: { kind: "target", title: "MAX", needsTarget: true, targetHint: "числовой chat id канала (бот добавлен в канал)", env: ["PUBLISH_MAX_BOT_TOKEN", ""] },
  x: { kind: "oauth", title: "X (Twitter)", needsTarget: false, env: ["X_CLIENT_ID", "X_CLIENT_SECRET"] },
  pinterest: { kind: "oauth", title: "Pinterest", needsTarget: true, targetHint: "доска", env: ["PINTEREST_CLIENT_ID", "PINTEREST_CLIENT_SECRET"] },
  twitch: { kind: "unsupported", title: "Twitch", needsTarget: false },
  // StarMaker (караоке и онлайн-выступления) не открывает публичного API загрузки: ролик 9:16 или песня готовятся в студии и загружаются в приложении StarMaker
  starmaker: { kind: "manual", title: "StarMaker", needsTarget: false },
};

export function platformConfigured(p: PlatformId): boolean {
  if (p === "vk") {
    const mode = (process.env.VK_OAUTH_MODE || "id").trim().toLowerCase();
    return Boolean(process.env.VK_CLIENT_ID && (mode === "legacy" ? process.env.VK_CLIENT_SECRET : true));
  }
  if (PLATFORM_META[p].kind === "manual") return true; // подключение на сервере не нужно: файл готовит студия
  const env = PLATFORM_META[p].env;
  if (!env || !env[0]) return false;
  return Boolean(process.env[env[0]] && (!env[1] || process.env[env[1]]));
}

export const publicBase = () => (process.env.PUBLISH_PUBLIC_URL || "https://api.himeet.online").replace(/\/+$/, "");
export const webBase = () => (process.env.PUBLISH_WEB_URL || process.env.SITE_URL || "https://himeet.online").replace(/\/+$/, "");

// ─── секреты: ключ шифрования токенов и подписи OAuth-state ────────────────────────────────

let master: Buffer | null = null;
function masterKey(): Buffer {
  if (master) return master;
  let raw = (process.env.PUBLISH_SECRET || "").trim();
  if (!raw) {
    try { raw = fs.readFileSync(KEY_FILE, "utf8").trim(); } catch { raw = ""; }
    if (!raw) {
      raw = crypto.randomBytes(32).toString("hex");
      try {
        fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
        fs.writeFileSync(KEY_FILE, raw, { mode: 0o600 });
      } catch { /* без файла ключ живёт до перезапуска: подключения придётся повторить */ }
    }
  }
  master = crypto.scryptSync(raw, "himeet-publish-v1", 32);
  return master;
}

export function encryptSecret(plain: string): string {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", masterKey(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return "v1." + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}

export function decryptSecret(enc: string): string {
  try {
    if (!enc || !enc.startsWith("v1.")) return "";
    const b = Buffer.from(enc.slice(3), "base64url");
    if (b.length < 29) return "";
    const d = crypto.createDecipheriv("aes-256-gcm", masterKey(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch { return ""; }
}

function sign(data: string): string {
  return crypto.createHmac("sha256", masterKey()).update(data).digest("base64url");
}

/** Подписанный state для OAuth: площадка + кто подключает + nonce + срок. */
export function signState(platform: PlatformId, viewer: string, nonce: string, ttlMs = 15 * 60_000): string {
  const payload = Buffer.from(JSON.stringify({ p: platform, v: viewer, n: nonce, e: Date.now() + ttlMs })).toString("base64url");
  return payload + "." + sign(payload);
}

export function readState(state: string): { platform: PlatformId; viewer: string; nonce: string } | null {
  const [payload, sig] = String(state || "").split(".");
  if (!payload || !sig) return null;
  const expect = sign(payload);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const o = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { p?: string; v?: string; n?: string; e?: number };
    if (!o.p || !(ACCOUNT_PLATFORMS as readonly string[]).includes(o.p) || !o.v || !o.n || typeof o.e !== "number" || o.e < Date.now()) return null;
    return { platform: o.p as PlatformId, viewer: o.v, nonce: o.n };
  } catch { return null; }
}

export const nonceId = (nonce: string) => crypto.createHash("sha256").update(nonce).digest("hex").slice(0, 32);

// ─── SQLite ─────────────────────────────────────────────────────────────────────────────────

let database: Database.Database | null = null;
export function db(): Database.Database {
  if (database) return database;
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  const d = new Database(DB_FILE);
  d.pragma("journal_mode = WAL");
  d.exec(`
    CREATE TABLE IF NOT EXISTS publish_accounts (
      viewer TEXT NOT NULL, platform TEXT NOT NULL, account_name TEXT NOT NULL DEFAULT '', account_id TEXT NOT NULL DEFAULT '',
      target TEXT NOT NULL DEFAULT '', scopes TEXT NOT NULL DEFAULT '', access_enc TEXT NOT NULL, refresh_enc TEXT NOT NULL DEFAULT '',
      expires_at INTEGER NOT NULL DEFAULT 0, meta_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'connected',
      status_text TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (viewer, platform)
    );
    CREATE TABLE IF NOT EXISTS publish_oauth_pending (
      id TEXT PRIMARY KEY, platform TEXT NOT NULL, viewer TEXT NOT NULL, verifier TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS publish_jobs (
      id TEXT PRIMARY KEY, viewer TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
      request_json TEXT NOT NULL, result_json TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, finished_at INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS publish_jobs_due ON publish_jobs(status, at);
  `);
  database = d;
  return d;
}

export type AccountRow = {
  viewer: string; platform: PlatformId; account_name: string; account_id: string; target: string; scopes: string;
  access_enc: string; refresh_enc: string; expires_at: number; meta_json: string; status: string; status_text: string; created_at: number; updated_at: number;
};
export type Board = { id: string; name: string };
export type PublicAccount = {
  name: string; accountId: string; target: string; targetLabel?: string; boards?: Board[]; connectedAt: number; expiresAt: number; status: string; statusText: string;
};

export function getAccount(viewer: string, platform: PlatformId): AccountRow | null {
  const row = db().prepare("SELECT * FROM publish_accounts WHERE viewer=? AND platform=?").get(viewer, platform) as AccountRow | undefined;
  return row || null;
}

export function listAccounts(viewer: string): AccountRow[] {
  return db().prepare("SELECT * FROM publish_accounts WHERE viewer=?").all(viewer) as AccountRow[];
}

export function publicAccount(row: AccountRow): PublicAccount {
  let boards: Board[] | undefined;
  let targetLabel: string | undefined;
  try {
    const m = JSON.parse(row.meta_json || "{}") as { boards?: Board[]; targetLabel?: string };
    if (Array.isArray(m.boards)) boards = m.boards;
    targetLabel = m.targetLabel;
  } catch { /* пустые метаданные */ }
  return { name: row.account_name, accountId: row.account_id, target: row.target, targetLabel, boards, connectedAt: row.created_at, expiresAt: row.expires_at, status: row.status, statusText: row.status_text };
}

export function saveAccount(viewer: string, platform: PlatformId, a: {
  name: string; accountId: string; target?: string; scopes?: string; accessToken: string; refreshToken?: string; expiresAt?: number; meta?: Record<string, unknown>;
}): void {
  const now = Date.now();
  db().prepare(`INSERT INTO publish_accounts (viewer, platform, account_name, account_id, target, scopes, access_enc, refresh_enc, expires_at, meta_json, status, status_text, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'connected', '', ?, ?)
    ON CONFLICT(viewer, platform) DO UPDATE SET account_name=excluded.account_name, account_id=excluded.account_id, target=excluded.target,
      scopes=excluded.scopes, access_enc=excluded.access_enc, refresh_enc=excluded.refresh_enc, expires_at=excluded.expires_at,
      meta_json=excluded.meta_json, status='connected', status_text='', updated_at=excluded.updated_at`)
    .run(viewer, platform, a.name.slice(0, 120), a.accountId.slice(0, 120), (a.target || "").slice(0, 200), (a.scopes || "").slice(0, 300),
      encryptSecret(a.accessToken), encryptSecret(a.refreshToken || ""), a.expiresAt || 0, JSON.stringify(a.meta || {}), now, now);
}

export function updateAccountTokens(viewer: string, platform: PlatformId, t: { accessToken: string; refreshToken?: string; expiresAt?: number }): void {
  const row = getAccount(viewer, platform);
  if (!row) return;
  db().prepare("UPDATE publish_accounts SET access_enc=?, refresh_enc=?, expires_at=?, updated_at=? WHERE viewer=? AND platform=?")
    .run(encryptSecret(t.accessToken), t.refreshToken ? encryptSecret(t.refreshToken) : row.refresh_enc, t.expiresAt ?? row.expires_at, Date.now(), viewer, platform);
}

export function setAccountMeta(viewer: string, platform: PlatformId, patch: { target?: string; meta?: Record<string, unknown> }): void {
  const row = getAccount(viewer, platform);
  if (!row) return;
  let meta: Record<string, unknown> = {};
  try { meta = JSON.parse(row.meta_json || "{}"); } catch { meta = {}; }
  db().prepare("UPDATE publish_accounts SET target=?, meta_json=?, updated_at=? WHERE viewer=? AND platform=?")
    .run(patch.target ?? row.target, JSON.stringify({ ...meta, ...(patch.meta || {}) }), Date.now(), viewer, platform);
}

export function setAccountStatus(viewer: string, platform: PlatformId, status: string, text: string): void {
  db().prepare("UPDATE publish_accounts SET status=?, status_text=?, updated_at=? WHERE viewer=? AND platform=?").run(status, text.slice(0, 300), Date.now(), viewer, platform);
}

export function deleteAccount(viewer: string, platform: PlatformId): void {
  db().prepare("DELETE FROM publish_accounts WHERE viewer=? AND platform=?").run(viewer, platform);
}

export function savePending(platform: PlatformId, viewer: string, nonce: string, verifier: string): void {
  const now = Date.now();
  db().prepare("DELETE FROM publish_oauth_pending WHERE created_at < ?").run(now - 3_600_000);
  db().prepare("INSERT OR REPLACE INTO publish_oauth_pending (id, platform, viewer, verifier, created_at) VALUES (?, ?, ?, ?, ?)").run(nonceId(nonce), platform, viewer, verifier, now);
}

export function takePending(nonce: string): { platform: PlatformId; viewer: string; verifier: string } | null {
  const id = nonceId(nonce);
  const row = db().prepare("SELECT platform, viewer, verifier, created_at FROM publish_oauth_pending WHERE id=?").get(id) as { platform: PlatformId; viewer: string; verifier: string; created_at: number } | undefined;
  db().prepare("DELETE FROM publish_oauth_pending WHERE id=?").run(id);
  if (!row || Date.now() - row.created_at > 1_800_000) return null;
  return { platform: row.platform, viewer: row.viewer, verifier: row.verifier };
}

// ─── задания (отложенная публикация) ────────────────────────────────────────────────────────

export type PublishRequest = {
  targets: TargetId[];
  videos: Partial<Record<AspectKey, string>>;
  title: string;
  caption: string;
  link?: string;
};
export type JobRow = { id: string; viewer: string; at: number; status: string; request_json: string; result_json: string; created_at: number; finished_at: number };

export function createJob(viewer: string, at: number, req: PublishRequest): string {
  const id = crypto.randomBytes(9).toString("base64url");
  db().prepare("INSERT INTO publish_jobs (id, viewer, at, status, request_json, created_at) VALUES (?, ?, ?, 'pending', ?, ?)").run(id, viewer, at, JSON.stringify(req), Date.now());
  return id;
}

export function dueJobs(now: number): JobRow[] {
  return db().prepare("SELECT * FROM publish_jobs WHERE status='pending' AND at<=? ORDER BY at LIMIT 5").all(now) as JobRow[];
}

export function claimJob(id: string): boolean {
  return db().prepare("UPDATE publish_jobs SET status='running' WHERE id=? AND status='pending'").run(id).changes === 1;
}

export function finishJob(id: string, status: "done" | "failed" | "canceled", result: unknown): void {
  db().prepare("UPDATE publish_jobs SET status=?, result_json=?, finished_at=? WHERE id=?").run(status, JSON.stringify(result), Date.now(), id);
}

export function listJobs(viewer: string, limit = 15): JobRow[] {
  return db().prepare("SELECT * FROM publish_jobs WHERE viewer=? ORDER BY created_at DESC LIMIT ?").all(viewer, limit) as JobRow[];
}

export function cancelJob(viewer: string, id: string): boolean {
  return db().prepare("UPDATE publish_jobs SET status='canceled', finished_at=? WHERE id=? AND viewer=? AND status='pending'").run(Date.now(), id, viewer).changes === 1;
}

// ─── медиа ──────────────────────────────────────────────────────────────────────────────────

const MEDIA_RE = /^\/media\/([a-f0-9]{20}\.(mp4|webmv))$/;

/** Файл ролика из /media/<sha20>.mp4|webmv; null — путь не наш или файла нет. */
export function mediaFile(mediaPath: string): { file: string; name: string } | null {
  const m = MEDIA_RE.exec(mediaPath || "");
  if (!m) return null;
  const file = path.join(MEDIA_DIR, m[1]);
  try { if (!fs.statSync(file).isFile()) return null; } catch { return null; }
  return { file, name: m[1] };
}

export function mediaUrl(mediaPath: string): string {
  return publicBase() + mediaPath;
}

export function mediaBuffer(mediaPath: string): Buffer | null {
  const f = mediaFile(mediaPath);
  if (!f) return null;
  try { return fs.readFileSync(f.file); } catch { return null; }
}
