// Автопубликация HiMeet: маршруты /api/publish/* и планировщик отложенных публикаций.
import crypto from "node:crypto";
import type http from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  ACCOUNT_PLATFORMS, PLATFORM_META, TARGETS, TARGET_ASPECT, TARGET_PLATFORM,
  type AccountRow, type AspectKey, type PlatformId, type PublicAccount, type PublishRequest, type TargetId,
  cancelJob, createJob, deleteAccount, dueJobs, claimJob, finishJob, getAccount, listAccounts, listJobs, platformConfigured,
  publicAccount, readState, saveAccount, savePending, setAccountMeta, signState, takePending, webBase, db, publicBase,
} from "./publishcore.js";
import { OAUTH_PROVIDERS, PublishError, boardsAfterConnect, freshToken, uploadToPlatform } from "./publishproviders.js";

export type TargetResult = { target: TargetId; platform: PlatformId; ok: boolean; id?: string; url?: string; error?: string; message?: string };
export type RunResult = { ok: boolean; at: number; results: TargetResult[] };

const MAX_TITLE = 200, MAX_CAPTION = 5000;
const SCHEDULE_MAX_AHEAD_MS = 180 * 86_400_000;
const MAX_BODY = 200_000;
const CONCURRENCY = 3;

async function readJson(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    const b = Buffer.isBuffer(c) ? c : Buffer.from(c);
    size += b.length;
    if (size > MAX_BODY) throw new PublishError("too_big", "Слишком большой запрос");
    chunks.push(b);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("not object");
    return v as Record<string, unknown>;
  } catch { throw new PublishError("bad_json", "Некорректный JSON"); }
}

/** Проверка запроса публикации; путь к каждому видео обязан быть нашим /media/<sha20>.mp4|webmv. */
function parseRequest(raw: Record<string, unknown>): PublishRequest {
  const targetsIn = Array.isArray(raw.targets) ? raw.targets : [];
  const targets = [...new Set(targetsIn.map((t) => String(t)))] as TargetId[];
  if (!targets.length) throw new PublishError("bad_request", "Выберите хотя бы одну площадку");
  if (targets.some((t) => !(TARGETS as readonly string[]).includes(t))) throw new PublishError("bad_request", "Неизвестная площадка");
  if (targets.length > TARGETS.length) throw new PublishError("bad_request", "Слишком много площадок для одной публикации");
  const title = String(raw.title ?? "").replace(/\s+/g, " ").trim();
  const caption = String(raw.caption ?? "").replace(/\r\n/g, "\n").trim();
  if (title.length > MAX_TITLE) throw new PublishError("bad_request", `Заголовок длиннее ${MAX_TITLE} символов`);
  if (caption.length > MAX_CAPTION) throw new PublishError("bad_request", `Описание длиннее ${MAX_CAPTION} символов`);
  const linkRaw = String(raw.link ?? "").trim();
  let link = "";
  if (linkRaw) {
    try { const u = new URL(linkRaw); if (u.protocol === "https:" || u.protocol === "http:") link = u.toString(); } catch { /* не ссылка */ }
    if (!link) throw new PublishError("bad_request", "Ссылка должна начинаться с https://");
  }
  const vRaw = (raw.videos && typeof raw.videos === "object" ? raw.videos : {}) as Record<string, unknown>;
  const videos: Partial<Record<AspectKey, string>> = {};
  for (const key of ["portrait", "landscape"] as AspectKey[]) {
    const val = vRaw[key];
    if (val === undefined || val === null || val === "") continue;
    if (typeof val !== "string" || !/^\/media\/[a-f0-9]{20}\.(mp4|webmv)$/.test(val)) throw new PublishError("bad_request", "Ролик не найден — отрендерите его в студии заново");
    videos[key] = val;
  }
  for (const t of targets) {
    const key: AspectKey = TARGET_ASPECT[t] === "16:9" ? "landscape" : "portrait";
    if (!videos[key]) throw new PublishError("no_media", `Для «${targetTitle(t)}» нужен ролик ${TARGET_ASPECT[t]} — отрендерите его в студии заново`);
  }
  return { targets, videos, title, caption, link };
}

function targetTitle(t: TargetId): string {
  return t === "youtube" ? "YouTube (16:9)" : t === "youtube_shorts" ? "YouTube Shorts" : PLATFORM_META[TARGET_PLATFORM[t]].title;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Публикация ролика на выбранные площадки; каждая площадка независима — ошибка одной не отменяет остальные. */
export async function runPublish(viewer: string, req: PublishRequest): Promise<RunResult> {
  const link = req.link || "";
  const results = await mapLimit(req.targets, CONCURRENCY, async (target): Promise<TargetResult> => {
    const platform = TARGET_PLATFORM[target];
    const base = { target, platform };
    try {
      if (PLATFORM_META[platform].kind === "unsupported") throw new PublishError("unsupported", `«${PLATFORM_META[platform].title}» не принимает готовые видео через API — только прямые трансляции`);
      if (PLATFORM_META[platform].kind === "manual") throw new PublishError("manual", `«${PLATFORM_META[platform].title}» не принимает файлы через API: скачайте ролик кнопкой «Подготовить для StarMaker» в студии и загрузите его в приложении StarMaker.`);
      const row = getAccount(viewer, platform);
      if (!row || row.status !== "connected") throw new PublishError("not_connected", `«${PLATFORM_META[platform].title}» не подключён — подключите во вкладке «Аккаунты»`);
      if (PLATFORM_META[platform].needsTarget && !row.target) throw new PublishError("no_target", `Для «${PLATFORM_META[platform].title}» укажите ${PLATFORM_META[platform].targetHint || "канал"}`);
      const token = PLATFORM_META[platform].kind === "oauth" ? await freshToken(row) : "";
      const path = req.videos[TARGET_ASPECT[target] === "16:9" ? "landscape" : "portrait"]!;
      const res = await uploadToPlatform(platform, target, row, token, path, { title: req.title, caption: req.caption, link });
      return { ...base, ok: true, url: res.url, id: res.id };
    } catch (e) {
      if (e instanceof PublishError) return { ...base, ok: false, error: e.code, message: e.message };
      console.error("[publish] unexpected", platform, (e as Error)?.message);
      return { ...base, ok: false, error: "internal", message: "Внутренняя ошибка сервера" };
    }
  });
  return { ok: results.some((r) => r.ok), at: Date.now(), results };
}

// ─── маршруты /api/publish/* ────────────────────────────────────────────────────────────────

const redirectUri = () => `${publicBase()}/api/publish/callback`;
const RATE_MAX = 30, RATE_WINDOW = 3_600_000;
const stamps = new Map<string, number[]>();
const running = new Set<string>();

function rateOk(viewer: string): boolean {
  const now = Date.now();
  const list = (stamps.get(viewer) || []).filter((t) => now - t < RATE_WINDOW);
  if (list.length >= RATE_MAX) { stamps.set(viewer, list); return false; }
  list.push(now);
  stamps.set(viewer, list);
  return true;
}

function statusPayload(viewer: string) {
  const rows = new Map(listAccounts(viewer).map((r) => [r.platform, r]));
  return {
    ok: true,
    platforms: ACCOUNT_PLATFORMS.map((id) => {
      const meta = PLATFORM_META[id];
      const row = rows.get(id);
      return {
        id, title: meta.title, kind: meta.kind, needsTarget: meta.needsTarget, targetHint: meta.targetHint || "",
        configured: meta.kind !== "unsupported" && platformConfigured(id),
        connected: Boolean(row && row.status === "connected"), account: row ? publicAccount(row) : null,
      };
    }),
    targets: TARGETS.map((t) => ({ id: t, platform: TARGET_PLATFORM[t], aspect: TARGET_ASPECT[t], title: targetTitle(t) })),
  };
}

/** Бот Telegram/MAX: проверить, что он видит канал/чат и сохранить подключение. */
async function connectByTarget(viewer: string, platform: PlatformId, targetRaw: string) {
  const target = targetRaw.trim().slice(0, 200);
  if (!target) throw new PublishError("bad_request", PLATFORM_META[platform].targetHint || "Укажите канал");
  let name = PLATFORM_META[platform].title, accountId = target;
  if (platform === "telegram") {
    const res = await fetch(`https://api.telegram.org/bot${process.env.PUBLISH_TG_BOT_TOKEN}/getChat?chat_id=${encodeURIComponent(target)}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) as { ok?: boolean; result?: { id?: number; title?: string; username?: string }; description?: string } : {};
    if (res && !res.ok && res.status >= 500) throw new PublishError("network", "Telegram временно недоступен — попробуйте позже");
    if (j.ok && j.result) { name = j.result.title || (j.result.username ? "@" + j.result.username : name); accountId = String(j.result.id ?? target); }
    else if (j.description) throw new PublishError("target_invalid", `Telegram: ${j.description.slice(0, 160)}`);
  } else if (platform === "max") {
    const token = process.env.PUBLISH_MAX_BOT_TOKEN!;
    const res = await fetch(`https://botapi.max.ru/chats?chat_id=${encodeURIComponent(target)}&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    const j = res ? await res.json().catch(() => ({})) as Record<string, unknown> : {};
    if (res && !res.ok && res.status >= 500) throw new PublishError("network", "MAX временно недоступен — попробуйте позже");
    if (res && res.ok && (j.success !== false)) { name = String(j.title || j.name || name); accountId = String(j.chat_id || target); }
    else if (res && res.status < 500) throw new PublishError("target_invalid", `MAX: ${String((j as { message?: string }).message || "чат не найден").slice(0, 160)}`);
  } else throw new PublishError("bad_request", "Эта площадка подключается входом через сайт");
  saveAccount(viewer, platform, { name, accountId, target, accessToken: "" });
  return { ok: true, connected: true, platform };
}

async function handleCallback(res: ServerResponse, url: URL) {
  const go = (q: string) => { res.writeHead(302, { Location: `${webBase()}/app/blogger/accounts/?${q}`, "Cache-Control": "no-store" }); res.end(); };
  const fail = (msg: string) => go(`publish=error&message=${encodeURIComponent(msg.slice(0, 200))}`);
  const err = url.searchParams.get("error");
  if (err) return fail(err === "access_denied" ? "Доступ отклонён на стороне площадки" : `Площадка вернула ошибку: ${err.slice(0, 60)}`);
  const stateRaw = url.searchParams.get("state") || "";
  const st = readState(stateRaw);
  if (!st) return fail("Ссылка подключения устарела — попробуйте ещё раз");
  const pending = takePending(st.nonce);
  if (!pending || pending.platform !== st.platform || pending.viewer !== st.viewer) return fail("Сессия подключения не найдена — попробуйте ещё раз");
  const provider = OAUTH_PROVIDERS[st.platform];
  const code = url.searchParams.get("code") || "";
  if (!provider) return fail("Площадка не поддерживается");
  if (!code) return fail("Площадка не передала код доступа");
  try {
    const a = await provider.exchange(code, redirectUri(), pending.verifier, { deviceId: url.searchParams.get("device_id") || "", state: stateRaw });
    let target = "", meta: Record<string, unknown> = { ...(a.meta || {}) };
    if (st.platform === "pinterest") {
      const after = await boardsAfterConnect(a.accessToken).catch(() => ({ target: "", meta: {} }));
      target = after.target || "";
      meta = { ...meta, ...(after.meta || {}) };
    }
    saveAccount(st.viewer, st.platform, { ...a, target, meta });
    return go(`publish=connected&platform=${encodeURIComponent(st.platform)}`);
  } catch (e) {
    return fail(e instanceof PublishError ? e.message : "Не удалось подключить площадку");
  }
}

export async function handlePublish(req: IncomingMessage, res: ServerResponse, url: URL, viewer: string): Promise<void> {
  const json = (code: number, o: unknown) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); };
  const method = req.method || "GET";
  const path = url.pathname.replace(/^\/api\/publish/, "");

  if (path === "/callback" && method === "GET") return handleCallback(res, url);

  if (path === "/status" && method === "GET") return json(200, viewer ? statusPayload(viewer) : { ok: true, signedIn: false, platforms: [], targets: [] });

  if (!viewer) return json(401, { ok: false, error: "auth", message: "Войдите в HiMeet" });

  try {
    if (path === "/connect" && method === "POST") {
      const body = await readJson(req);
      const platform = String(body.platform || "") as PlatformId;
      if (!(ACCOUNT_PLATFORMS as readonly string[]).includes(platform)) return json(400, { ok: false, error: "bad_request", message: "Неизвестная площадка" });
      const meta = PLATFORM_META[platform];
      if (meta.kind === "unsupported") return json(400, { ok: false, error: "unsupported", message: `«${meta.title}» не принимает готовые видео через API — только прямые трансляции` });
      if (meta.kind === "manual") return json(400, { ok: false, error: "manual", message: `«${meta.title}» не принимает файлы через API: подготовьте ролик в студии и загрузите его в приложении StarMaker` });
      if (!platformConfigured(platform)) return json(503, { ok: false, error: "not_configured", message: `«${meta.title}» ещё не настроен на сервере (нужны ключи площадки)` });
      if (meta.kind === "target") return json(200, await connectByTarget(viewer, platform, String(body.target || "")));
      const provider = OAUTH_PROVIDERS[platform];
      if (!provider) return json(400, { ok: false, error: "unsupported", message: "Площадка не поддерживается" });
      const nonce = crypto.randomBytes(12).toString("base64url");
      const verifier = crypto.randomBytes(32).toString("base64url");
      savePending(platform, viewer, nonce, verifier);
      const state = signState(platform, viewer, nonce);
      return json(200, { ok: true, url: provider.authorizeUrl(state, redirectUri(), verifier) });
    }

    if (path === "/disconnect" && method === "POST") {
      const body = await readJson(req);
      const platform = String(body.platform || "") as PlatformId;
      if (!(ACCOUNT_PLATFORMS as readonly string[]).includes(platform)) return json(400, { ok: false, error: "bad_request", message: "Неизвестная площадка" });
      deleteAccount(viewer, platform);
      return json(200, { ok: true });
    }

    if (path === "/target" && method === "POST") {
      const body = await readJson(req);
      const platform = String(body.platform || "") as PlatformId;
      if (!(ACCOUNT_PLATFORMS as readonly string[]).includes(platform)) return json(400, { ok: false, error: "bad_request", message: "Неизвестная площадка" });
      if (platform === "telegram" || platform === "max") return json(200, await connectByTarget(viewer, platform, String(body.target || "")));
      if (platform === "pinterest") {
        const row = getAccount(viewer, platform);
        if (!row) return json(404, { ok: false, error: "not_connected", message: "Pinterest не подключён" });
        let boards: { id: string; name: string }[] = [];
        try { boards = JSON.parse(row.meta_json || "{}").boards || []; } catch { boards = []; }
        const board = boards.find((b) => b.id === String(body.target || ""));
        if (!board) return json(400, { ok: false, error: "bad_request", message: "Выберите доску Pinterest" });
        setAccountMeta(viewer, platform, { target: board.id, meta: { targetLabel: board.name } });
        return json(200, { ok: true, target: board.id, targetLabel: board.name });
      }
      return json(400, { ok: false, error: "bad_request", message: "У этой площадки нечего выбирать" });
    }

    if (path === "/now" && method === "POST") {
      if (running.has(viewer)) return json(409, { ok: false, error: "busy", message: "Публикация уже идёт — дождитесь результата" });
      if (!rateOk(viewer)) return json(429, { ok: false, error: "slow_down", message: "Слишком много публикаций подряд — попробуйте через час" });
      const pr = parseRequest(await readJson(req));
      running.add(viewer);
      try { const result = await runPublish(viewer, pr); return json(200, { ok: true, at: result.at, results: result.results }); }
      finally { running.delete(viewer); }
    }

    if (path === "/schedule" && method === "POST") {
      const raw = await readJson(req);
      const pr = parseRequest(raw);
      const at = Number(raw.at);
      if (!Number.isFinite(at) || at < Date.now() + 5_000) return json(400, { ok: false, error: "bad_request", message: "Время публикации уже прошло — выберите будущее время" });
      if (at > Date.now() + SCHEDULE_MAX_AHEAD_MS) return json(400, { ok: false, error: "bad_request", message: "Планировать можно не дальше чем на 180 дней вперёд" });
      const pendingCount = (db().prepare("SELECT COUNT(*) AS c FROM publish_jobs WHERE viewer=? AND status='pending'").get(viewer) as { c: number }).c;
      if (pendingCount >= 50) return json(409, { ok: false, error: "too_many", message: "Слишком много запланированных публикаций — отмените часть" });
      const id = createJob(viewer, Math.round(at), pr);
      return json(200, { ok: true, id, at: Math.round(at), targets: pr.targets });
    }

    if (path === "/jobs" && method === "GET") {
      const jobs = listJobs(viewer, 15).map((j) => {
        let reqInfo: PublishRequest | null = null, result: RunResult | null = null;
        try { reqInfo = JSON.parse(j.request_json); } catch { /* пусто */ }
        try { if (j.result_json) result = JSON.parse(j.result_json); } catch { /* пусто */ }
        return { id: j.id, at: j.at, status: j.status, createdAt: j.created_at, finishedAt: j.finished_at, title: reqInfo?.title || "", targets: reqInfo?.targets || [], results: result?.results || [] };
      });
      return json(200, { ok: true, jobs });
    }

    if (path === "/cancel" && method === "POST") {
      const body = await readJson(req);
      const done = cancelJob(viewer, String(body.id || ""));
      return done ? json(200, { ok: true }) : json(404, { ok: false, error: "not_found", message: "Задание не найдено или уже выполняется" });
    }

    return json(404, { ok: false, error: "not_found" });
  } catch (e) {
    if (e instanceof PublishError) return json(e.code === "too_big" ? 413 : 400, { ok: false, error: e.code, message: e.message });
    console.error("[publish] handler error", (e as Error)?.message);
    return json(500, { ok: false, error: "internal", message: "Внутренняя ошибка сервера" });
  }
}

// ─── планировщик отложенных публикаций ──────────────────────────────────────────────────────

let timer: NodeJS.Timeout | null = null;
let ticking = false;

async function tick(): Promise<void> {
  if (ticking) return;
  ticking = true;
  try {
    for (const job of dueJobs(Date.now())) {
      if (!claimJob(job.id)) continue;
      let req: PublishRequest | null = null;
      try { req = JSON.parse(job.request_json) as PublishRequest; } catch { req = null; }
      if (!req || !Array.isArray(req.targets)) { finishJob(job.id, "failed", { ok: false, at: Date.now(), results: [], error: "bad_job" }); continue; }
      try {
        const result = await runPublish(job.viewer, req);
        finishJob(job.id, result.results.some((r) => r.ok) ? "done" : "failed", result);
      } catch (e) {
        console.error("[publish] job failed", job.id, (e as Error)?.message);
        finishJob(job.id, "failed", { ok: false, at: Date.now(), results: [], error: "internal" });
      }
    }
  } finally {
    ticking = false;
  }
}

export function startPublishScheduler(): void {
  if (timer) return;
  try { db().prepare("UPDATE publish_jobs SET status='failed', result_json=?, finished_at=? WHERE status='running'").run(JSON.stringify({ ok: false, at: Date.now(), results: [], error: "interrupted" }), Date.now()); } catch { /* таблицы ещё нет */ }
  timer = setInterval(() => { tick().catch((e) => console.error("[publish] tick", (e as Error)?.message)); }, 20_000);
  timer.unref?.();
  setTimeout(() => { tick().catch(() => {}); }, 3000).unref?.();
}
