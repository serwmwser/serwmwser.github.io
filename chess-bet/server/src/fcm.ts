// Firebase Cloud Messaging: входящий звонок в закрытом APK-приложении Android.
// Токены устройств хранятся в social.db, отправка — через FCM HTTP v1 с сервисным аккаунтом из FCM_SA_JSON
// (путь к JSON-файлу или сам JSON). Без ключа всё выключено: звонки идут как раньше (web push и Telegram).
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import Database from "better-sqlite3";

const DB_FILE = process.env.SOCIAL_DB || "./data/social.db";
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
const db = new Database(DB_FILE);
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 3000");
db.exec("CREATE TABLE IF NOT EXISTS fcm_tokens(token TEXT PRIMARY KEY, addr TEXT NOT NULL, created INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS fcm_tokens_addr ON fcm_tokens(addr);");

type SA = { project_id?: string; client_email?: string; private_key?: string };
let sa: SA | null = null;
try {
  const raw = (process.env.FCM_SA_JSON || "").trim();
  if (raw) sa = JSON.parse(raw.startsWith("{") ? raw : fs.readFileSync(raw, "utf8")) as SA;
} catch (e) {
  console.error("fcm: сервисный аккаунт не прочитан:", e instanceof Error ? e.message : e);
}
const projectId = sa?.project_id || "";
const ready = !!(projectId && sa?.client_email && sa?.private_key);
if (!ready) console.log("fcm: FCM_SA_JSON не задан, звонки в закрытое APK выключены");

export const hasFcm = (addr: string): boolean => ready && !!db.prepare("SELECT 1 FROM fcm_tokens WHERE addr=? LIMIT 1").get(addr);

let cached: { token: string; exp: number } | null = null;
/** Access token из сервисного аккаунта: JWT RS256 → oauth2.googleapis.com/token, кэшируется до истечения */
async function accessToken(): Promise<string> {
  if (cached && cached.exp - 60_000 > Date.now()) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = b64({ alg: "RS256", typ: "JWT" });
  const body = b64({ iss: sa!.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const key = (sa!.private_key || "").replace(/\\n/g, "\n");
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${body}`).sign(key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` })
  });
  const j = (await r.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!r.ok || !j.access_token) throw new Error(`oauth ${r.status} ${j.error || ""}`.trim());
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000 };
  return cached.token;
}

/** Data-only high-priority сообщение на все устройства человека (сам звонок показывает приложение, не служба FCM) */
export function fcmTo(addr: string, data: Record<string, string>, ttlSec = 120) {
  if (!ready) return;
  const rows = db.prepare("SELECT token FROM fcm_tokens WHERE addr=?").all(addr) as { token: string }[];
  if (!rows.length) return;
  void (async () => {
    let token: string;
    try { token = await accessToken(); } catch (e) { console.error("fcm", e); return; }
    for (const row of rows) {
      try {
        const res = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/messages:send`, {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
          body: JSON.stringify({ message: { token: row.token, data, android: { priority: "HIGH", ttl: `${ttlSec}s` } } })
        });
        if (res.status === 404) db.prepare("DELETE FROM fcm_tokens WHERE token=?").run(row.token); // приложение удалено или токен перевыпущен
        else if (!res.ok) console.error("fcm send", res.status, (await res.text()).slice(0, 200));
      } catch (e) {
        console.error("fcm send", e instanceof Error ? e.message : e);
      }
    }
  })();
}

function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let n = 0; let big = false; const chunks: Buffer[] = [];
    // Слишком большое тело не рвём сокетом: дочитываем вхолостую, чтобы клиент получил честный 400.
    req.on("data", (c: Buffer) => {
      n += c.length;
      if (n > 8192) { big = true; chunks.length = 0; }
      else chunks.push(c);
      if (n > 1_000_000) req.destroy(); // бесконечное тело не читаем
    });
    req.on("end", () => {
      if (big) { reject(new Error("too_big")); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); } catch { reject(new Error("bad_json")); }
    });
    req.on("error", reject);
  });
}

/** Маршруты /api/push/fcm и /api/push/fcm_unregister: регистрация токена устройства из нативного приложения */
export async function handleFcm(req: http.IncomingMessage, res: http.ServerResponse, url: URL, viewer: string): Promise<boolean> {
  const out = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); return true; };
  const p = url.pathname;
  if (!p.startsWith("/api/push/fcm")) return false;
  if (req.method === "GET" && p === "/api/push/fcm") return out(200, { ok: true, enabled: ready }); // проверка снаружи, загружен ли ключ FCM
  if (!viewer) return out(401, { ok: false, error: "auth" });
  if (req.method !== "POST") return out(405, { ok: false, error: "method" });
  let m: Record<string, unknown>;
  try { m = await readBody(req); } catch { return out(400, { ok: false, error: "bad_request" }); }
  const token = String(m.token ?? "");
  if (token.length < 20 || token.length > 4096 || !/^[A-Za-z0-9_:./-]+$/.test(token)) return out(400, { ok: false, error: "bad_token" });
  if (p === "/api/push/fcm") {
    db.prepare("INSERT OR REPLACE INTO fcm_tokens(token,addr,created) VALUES(?,?,?)").run(token, viewer, Date.now());
    db.prepare("DELETE FROM fcm_tokens WHERE addr=? AND token NOT IN (SELECT token FROM fcm_tokens WHERE addr=? ORDER BY created DESC LIMIT 5)").run(viewer, viewer); // не больше 5 устройств на человека
    return out(200, { ok: true, enabled: ready });
  }
  if (p === "/api/push/fcm_unregister") {
    db.prepare("DELETE FROM fcm_tokens WHERE token=? AND addr=?").run(token, viewer);
    return out(200, { ok: true });
  }
  return out(404, { ok: false, error: "not_found" });
}
