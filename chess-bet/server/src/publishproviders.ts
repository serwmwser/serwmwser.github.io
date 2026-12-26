// Площадки для автопубликации: OAuth-вход и загрузка ролика на каждую.
// Все запросы идут с сервера: токены площадок никогда не попадают в браузер.
import crypto from "node:crypto";
import {
  type AccountRow, type PlatformId, type TargetId, decryptSecret, mediaFile, mediaBuffer, mediaUrl,
  platformConfigured, updateAccountTokens, webBase, publicBase,
} from "./publishcore.js";

export class PublishError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

export type UploadCtx = { title: string; caption: string; link?: string };
export type UploadResult = { url?: string; id?: string };
export type TokenSet = { accessToken: string; refreshToken?: string; expiresAt?: number };
export type ConnectResult = TokenSet & { name: string; accountId: string; target?: string; scopes?: string; meta?: Record<string, unknown> };

const TIMEOUT = 90_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function req(url: string, init: RequestInit = {}, what = "площадка"): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT) });
  } catch (e) {
    throw new PublishError("network", `${what}: нет ответа (${e instanceof Error ? e.message : "сеть"})`);
  }
}

async function body(res: Response): Promise<Record<string, any>> {
  const text = await res.text();
  try { const j = JSON.parse(text); return j && typeof j === "object" ? j : {}; } catch { return { raw: text.slice(0, 300) }; }
}

function fail(what: string, res: Response, j: Record<string, any>): never {
  const msg = j.error_description || j.error?.message || j.message || j.description || (typeof j.error === "string" ? j.error : "") || j.raw || `HTTP ${res.status}`;
  throw new PublishError(res.status === 401 || res.status === 403 ? "denied" : "platform", `${what}: ${String(msg).slice(0, 240)}`);
}

async function tokenJson(res: Response, what: string): Promise<Record<string, any>> {
  const j = await body(res);
  if (!res.ok || !j.access_token) fail(what, res, j);
  return j;
}

const expiresAt = (seconds: unknown) => (typeof seconds === "number" && seconds > 0 ? Date.now() + seconds * 1000 : 0);
const basic = (id: string, secret: string) => "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");
const clip = (s: string, n: number) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length <= n ? t : t.slice(0, n - 1).trimEnd() + "…"; };
const blobOf = (buf: Buffer, type: string) => new Blob([new Uint8Array(buf)], { type });
const captionWithLink = (c: UploadCtx) => [c.caption.trim(), c.link ? c.link.trim() : ""].filter(Boolean).join("\n\n");

// ─── YouTube (Google OAuth, resumable upload) ───────────────────────────────────────────────

const G_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const G_TOKEN = "https://oauth2.googleapis.com/token";
const YT_UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos";
const YT_SCOPE = "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly";

async function youtubeExchange(code: string, redirectUri: string): Promise<ConnectResult> {
  const res = await req(G_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.YT_CLIENT_ID!, client_secret: process.env.YT_CLIENT_SECRET!, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  }, "YouTube");
  const j = await tokenJson(res, "YouTube");
  let name = "YouTube", accountId = "";
  const ch = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", { headers: { authorization: `Bearer ${j.access_token}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (ch && ch.ok) {
    const cj = await body(ch);
    const item = Array.isArray(cj.items) ? cj.items[0] : null;
    if (item) { name = String(item.snippet?.title || name).slice(0, 120); accountId = String(item.id || ""); }
  }
  return { name, accountId, scopes: String(j.scope || ""), accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: expiresAt(j.expires_in) };
}

async function youtubeRefresh(refreshToken: string): Promise<TokenSet> {
  const res = await req(G_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.YT_CLIENT_ID!, client_secret: process.env.YT_CLIENT_SECRET!, refresh_token: refreshToken, grant_type: "refresh_token" }),
  }, "YouTube");
  const j = await tokenJson(res, "YouTube");
  return { accessToken: j.access_token, refreshToken: j.refresh_token || refreshToken, expiresAt: expiresAt(j.expires_in) };
}

async function youtubeUpload(target: TargetId, token: string, path: string, c: UploadCtx): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const short = target === "youtube_shorts";
  const title = clip(short && !/#shorts/i.test(c.title) ? `${c.title} #Shorts` : c.title, 100);
  const description = clip(captionWithLink(c), 4900);
  const init = await req(`${YT_UPLOAD}?uploadType=resumable&part=snippet,status`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8", "X-Upload-Content-Length": String(buf.length), "X-Upload-Content-Type": "video/mp4" },
    body: JSON.stringify({ snippet: { title, description, categoryId: "22" }, status: { privacyStatus: "public", selfDeclaredMadeForKids: false } }),
  }, "YouTube");
  if (!init.ok) fail("YouTube", init, await body(init));
  const location = init.headers.get("location");
  if (!location) throw new PublishError("platform", "YouTube не выдал адрес загрузки");
  const put = await req(location, { method: "PUT", headers: { "content-type": "video/mp4", "content-length": String(buf.length) }, body: new Uint8Array(buf) }, "YouTube");
  const j = await body(put);
  if (!put.ok || !j.id) fail("YouTube", put, j);
  return { id: String(j.id), url: short ? `https://www.youtube.com/shorts/${j.id}` : `https://youtu.be/${j.id}` };
}

// ─── TikTok (Login Kit + Content Posting API, FILE_UPLOAD) ─────────────────────────────────

const TT_AUTH = "https://www.tiktok.com/v2/auth/authorize/";
const TT_TOKEN = "https://open.tiktokapis.com/v2/oauth/token/";
const TT_API = "https://open.tiktokapis.com/v2";
const TT_SCOPE = "user.info.basic,video.publish";

async function tiktokExchange(code: string, redirectUri: string): Promise<ConnectResult> {
  const res = await req(TT_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
  }, "TikTok");
  const j = await tokenJson(res, "TikTok");
  let name = "TikTok", username = "";
  const info = await fetch(`${TT_API}/user/info/?fields=display_name,username`, { headers: { authorization: `Bearer ${j.access_token}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (info && info.ok) { const u = (await body(info)).data?.user; if (u) { name = String(u.display_name || u.username || name); username = String(u.username || ""); } }
  return { name, accountId: String(j.open_id || ""), scopes: String(j.scope || ""), accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: expiresAt(j.expires_in), meta: { username } };
}

async function tiktokRefresh(refreshToken: string): Promise<TokenSet> {
  const res = await req(TT_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: process.env.TIKTOK_CLIENT_KEY!, client_secret: process.env.TIKTOK_CLIENT_SECRET!, grant_type: "refresh_token", refresh_token: refreshToken }),
  }, "TikTok");
  const j = await tokenJson(res, "TikTok");
  return { accessToken: j.access_token, refreshToken: j.refresh_token || refreshToken, expiresAt: expiresAt(j.expires_in) };
}

async function tiktokUpload(_target: TargetId, token: string, path: string, c: UploadCtx): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const privacy = process.env.TIKTOK_PRIVACY_LEVEL || "SELF_ONLY"; // PUBLIC_TO_EVERYONE — только для приложения TikTok, прошедшего аудит
  const init = await req(`${TT_API}/post/publish/video/init/`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      post_info: { title: clip(captionWithLink(c), 2200), privacy_level: privacy, disable_comment: false, disable_duet: false, disable_stitch: false },
      source_info: { source: "FILE_UPLOAD", video_size: buf.length, chunk_size: buf.length, total_chunk_count: 1 },
    }),
  }, "TikTok");
  const ij = await body(init);
  if (!init.ok || ij.error?.code) fail("TikTok", init, ij);
  const uploadUrl = ij.data?.upload_url, publishId = ij.data?.publish_id;
  if (!uploadUrl || !publishId) throw new PublishError("platform", "TikTok не выдал адрес загрузки");
  const put = await req(uploadUrl, {
    method: "PUT", headers: { "content-type": "video/mp4", "content-range": `bytes 0-${buf.length - 1}/${buf.length}` }, body: new Uint8Array(buf),
  }, "TikTok");
  if (!put.ok) fail("TikTok", put, await body(put));
  for (let i = 0; i < 30; i++) {
    await sleep(i === 0 ? 1500 : 3000);
    const st = await req(`${TT_API}/post/publish/status/fetch/`, {
      method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ publish_id: publishId }),
    }, "TikTok");
    const sj = await body(st);
    if (!st.ok || sj.error?.code) fail("TikTok", st, sj);
    const s = String(sj.data?.status || "");
    if (s === "PUBLISH_COMPLETE") return { id: String(publishId) };
    if (s === "FAILED" || s === "PUBLISH_FAILED") throw new PublishError("platform", `TikTok отклонил ролик: ${sj.data?.fail_reason || "unknown"}`);
  }
  throw new PublishError("timeout", "TikTok ещё обрабатывает ролик — проверьте профиль через пару минут");
}

// ─── Instagram (Instagram API with Instagram Login: Reels) ─────────────────────────────────

const IG_AUTH = "https://www.instagram.com/oauth/authorize";
const IG_TOKEN = "https://api.instagram.com/oauth/access_token";
const IG_GRAPH = "https://graph.instagram.com";
const IG_SCOPE = "instagram_business_basic,instagram_business_content_publish";

async function instagramExchange(code: string, redirectUri: string): Promise<ConnectResult> {
  const res = await req(IG_TOKEN, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: process.env.IG_CLIENT_ID!, client_secret: process.env.IG_CLIENT_SECRET!, grant_type: "authorization_code", redirect_uri: redirectUri, code }),
  }, "Instagram");
  const j = await tokenJson(res, "Instagram");
  const ll = await req(`${IG_GRAPH}/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(process.env.IG_CLIENT_SECRET!)}&access_token=${encodeURIComponent(j.access_token)}`, {}, "Instagram");
  const lj = await body(ll);
  const token = ll.ok && lj.access_token ? lj.access_token : j.access_token;
  const exp = ll.ok && lj.expires_in ? expiresAt(lj.expires_in) : expiresAt(3600);
  let name = "Instagram";
  const me = await fetch(`${IG_GRAPH}/me?fields=username,name&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (me && me.ok) { const mj = await body(me); if (mj.username) name = "@" + String(mj.username); }
  return { name, accountId: String(j.user_id || ""), scopes: String(j.permissions || ""), accessToken: token, refreshToken: token, expiresAt: exp };
}

async function instagramRefresh(refreshToken: string): Promise<TokenSet> {
  if (!refreshToken) throw new PublishError("reauth", "Instagram: срок входа истёк — подключите Instagram заново");
  const res = await req(`${IG_GRAPH}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(refreshToken)}`, {}, "Instagram");
  const j = await tokenJson(res, "Instagram");
  return { accessToken: j.access_token, refreshToken: j.access_token, expiresAt: expiresAt(j.expires_in) };
}

async function instagramUpload(target: TargetId, token: string, path: string, c: UploadCtx, row?: AccountRow): Promise<UploadResult> {
  if (!path.endsWith(".mp4")) throw new PublishError("need_mp4", "Instagram принимает только MP4 — ролик должен быть в формате MP4 (не WebM)");
  if (!row?.account_id) throw new PublishError("reauth", "Instagram: не указан ID аккаунта — подключите Instagram заново");
  const mk = await req(`${IG_GRAPH}/${row.account_id}/media`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ media_type: "REELS", video_url: mediaUrl(path), caption: clip(captionWithLink(c), 2200), share_to_feed: "true", access_token: token }),
  }, "Instagram");
  const mj = await body(mk);
  if (!mk.ok || !mj.id) fail("Instagram", mk, mj);
  const cid = String(mj.id);
  let ready = false;
  for (let i = 0; i < 30; i++) {
    await sleep(i === 0 ? 2000 : 4000);
    const st = await req(`${IG_GRAPH}/${cid}?fields=status_code&access_token=${encodeURIComponent(token)}`, {}, "Instagram");
    const sj = await body(st);
    if (!st.ok) fail("Instagram", st, sj);
    if (sj.status_code === "FINISHED") { ready = true; break; }
    if (sj.status_code === "ERROR" || sj.status_code === "EXPIRED") throw new PublishError("platform", `Instagram не смог обработать видео (${sj.status_code}). Проверьте формат и звук.`);
  }
  if (!ready) throw new PublishError("timeout", "Instagram ещё обрабатывает видео — попробуйте опубликовать через пару минут");
  const pub = await req(`${IG_GRAPH}/${row.account_id}/media_publish`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ creation_id: cid, access_token: token }),
  }, "Instagram");
  const pj = await body(pub);
  if (!pub.ok || !pj.id) fail("Instagram", pub, pj);
  return { id: String(pj.id), url: target === "instagram" ? `https://www.instagram.com/reel/${pj.id}/` : undefined };
}

// ─── реестр OAuth-площадок ──────────────────────────────────────────────────────────────────

export type OAuthProvider = {
  authorizeUrl: (state: string, redirectUri: string, verifier?: string) => string;
  exchange: (code: string, redirectUri: string, verifier: string, context?: { deviceId?: string; state?: string }) => Promise<ConnectResult>;
  refresh: (refreshToken: string, row?: AccountRow) => Promise<TokenSet>;
  upload: (target: TargetId, token: string, path: string, c: UploadCtx, row: AccountRow) => Promise<UploadResult>;
  /** после обмена кода: что сохранить в аккаунт (например, список досок Pinterest) */
  afterConnect?: (acc: { accessToken: string; accountId: string; target?: string }) => Promise<{ target?: string; meta?: Record<string, unknown> }>;
};

const q = (o: Record<string, string>) => new URLSearchParams(o).toString();

const youtube: OAuthProvider = {
  authorizeUrl: (state, redirectUri) => `${G_AUTH}?${q({ client_id: process.env.YT_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: YT_SCOPE, access_type: "offline", prompt: "consent", include_granted_scopes: "true", state })}`,
  exchange: youtubeExchange,
  refresh: youtubeRefresh,
  upload: (target, token, path, c) => youtubeUpload(target, token, path, c),
};

const tiktok: OAuthProvider = {
  authorizeUrl: (state, redirectUri) => `${TT_AUTH}?${q({ client_key: process.env.TIKTOK_CLIENT_KEY!, scope: TT_SCOPE, response_type: "code", redirect_uri: redirectUri, state })}`,
  exchange: tiktokExchange,
  refresh: tiktokRefresh,
  upload: (target, token, path, c) => tiktokUpload(target, token, path, c),
};

const instagram: OAuthProvider = {
  authorizeUrl: (state, redirectUri) => `${IG_AUTH}?${q({ enable_fb_login: "0", force_authentication: "1", client_id: process.env.IG_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: IG_SCOPE, state })}`,
  exchange: instagramExchange,
  refresh: instagramRefresh,
  upload: (target, token, path, c, row) => instagramUpload(target, token, path, c, row),
};

// ─── VK (OAuth, video.save + загрузка файла) ────────────────────────────────────────────────

const VK_AUTH = "https://id.vk.ru/authorize";
const VK_TOKEN = "https://id.vk.ru/oauth2/auth";
const VK_LEGACY_AUTH = "https://oauth.vk.com/authorize";
const VK_LEGACY_TOKEN = "https://oauth.vk.com/access_token";
const VK_LEGACY_SCOPE = "video,wall,offline";
const VK_USER_INFO = "https://id.vk.ru/oauth2/user_info";
const VK_API = "https://api.vk.com/method";
const VK_V = "5.199";
const VK_SCOPE = "vkid.personal_info video wall offline";

type OAuthExchangeContext = { deviceId?: string; state?: string };

async function vkExchange(code: string, redirectUri: string, verifier: string, context?: OAuthExchangeContext): Promise<ConnectResult> {
  if ((process.env.VK_OAUTH_MODE || "id").trim().toLowerCase() === "legacy") {
    const params = new URLSearchParams({
      client_id: process.env.VK_CLIENT_ID!,
      client_secret: process.env.VK_CLIENT_SECRET!,
      code,
      redirect_uri: redirectUri,
    });
    const res = await req(`${VK_LEGACY_TOKEN}?${params.toString()}`, {}, "VK OAuth");
    const j = await tokenJson(res, "VK OAuth");
    const profileRes = await req(`${VK_API}/users.get?${q({ access_token: j.access_token, v: VK_V })}`, {}, "VK profile");
    const profileJson = await body(profileRes);
    if (!profileRes.ok || profileJson.error) fail("VK profile", profileRes, profileJson);
    const user = Array.isArray(profileJson.response) ? profileJson.response[0] : null;
    const accountId = String(user?.id || j.user_id || "");
    const name = [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() || "VK";
    if (!accountId) throw new PublishError("oauth", "VK OAuth не вернул идентификатор пользователя");
    return {
      name, accountId, scopes: VK_LEGACY_SCOPE, accessToken: j.access_token,
      expiresAt: expiresAt(j.expires_in), meta: { authMode: "legacy" },
    };
  }
  const deviceId = String(context?.deviceId || "");
  const state = String(context?.state || "");
  if (!deviceId || !state || !verifier) throw new PublishError("oauth", "VK ID: отсутствуют параметры PKCE или device_id");
  const params = new URLSearchParams({ grant_type: "authorization_code", client_id: process.env.VK_CLIENT_ID!, redirect_uri: redirectUri, code_verifier: verifier, device_id: deviceId, state });
  const res = await req(`${VK_TOKEN}?${params.toString()}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code }) }, "VK ID");
  const j = await tokenJson(res, "VK ID");
  if (String(j.state || "") !== state) throw new PublishError("oauth", "VK ID: не совпал state при обмене кода");
  const profileRes = await req(`${VK_USER_INFO}?${new URLSearchParams({ client_id: process.env.VK_CLIENT_ID! }).toString()}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ access_token: j.access_token }) }, "VK ID");
  const profileJson = await body(profileRes);
  if (!profileRes.ok || profileJson.error) fail("VK ID profile", profileRes, profileJson);
  const user = profileJson.user || profileJson;
  const accountId = String(user.user_id || j.user_id || "");
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ").trim() || String(user.screen_name || "VK");
  if (!accountId) throw new PublishError("oauth", "VK ID не вернул идентификатор пользователя");
  return { name, accountId, scopes: String(j.scope || VK_SCOPE), accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: expiresAt(j.expires_in), meta: { deviceId } };
}

async function vkRefresh(refreshToken: string, row?: AccountRow): Promise<TokenSet> {
  let meta: Record<string, unknown> = {};
  try { meta = JSON.parse(row?.meta_json || "{}"); } catch { meta = {}; }
  if (meta.authMode === "legacy") throw new PublishError("reauth", "VK OAuth: подключите аккаунт повторно");
  const deviceId = String(meta.deviceId || "");
  if (!deviceId) throw new PublishError("reauth", "VK ID: отсутствует device_id — подключите VK заново");
  const state = crypto.randomBytes(24).toString("base64url");
  const params = new URLSearchParams({ grant_type: "refresh_token", client_id: process.env.VK_CLIENT_ID!, redirect_uri: `${publicBase()}/api/publish/callback`, device_id: deviceId, state });
  const res = await req(`${VK_TOKEN}?${params.toString()}`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ refresh_token: refreshToken }) }, "VK ID");
  const j = await tokenJson(res, "VK ID refresh");
  if (String(j.state || "") !== state) throw new PublishError("oauth", "VK ID: не совпал state при обновлении токена");
  return { accessToken: j.access_token, refreshToken: j.refresh_token || refreshToken, expiresAt: expiresAt(j.expires_in) };
}

async function vkUpload(_target: TargetId, token: string, path: string, c: UploadCtx, row: AccountRow): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const saveRes = await req(`${VK_API}/video.save`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ access_token: token, v: VK_V, name: clip(c.title, 120), description: clip(captionWithLink(c), 4000), is_private: "0", wallpost: "0" }),
  }, "VK");
  const sj = await body(saveRes);
  if (sj.error) throw new PublishError("platform", `VK: ${sj.error.error_msg || sj.error.error_code}`);
  const uploadUrl = String(sj.response?.upload_url || "");
  if (!uploadUrl) throw new PublishError("platform", "VK не выдал адрес загрузки видео");
  const form = new FormData();
  form.append("video", blobOf(buf, "video/mp4"), "video.mp4");
  const up = await req(uploadUrl, { method: "POST", body: form }, "VK");
  const uj = await body(up);
  if (!up.ok || uj.error) throw new PublishError("platform", `VK отклонил файл: ${String(uj.error?.error_msg || uj.error || uj.raw || `HTTP ${up.status}`).slice(0, 200)}`);
  const owner = sj.response.owner_id ?? row.account_id, videoId = uj.video_id ?? sj.response.video_id;
  return { id: `${owner}_${videoId}`, url: `https://vk.com/video${owner}_${videoId}` };
}

const vk: OAuthProvider = {
  authorizeUrl: (state, redirectUri, verifier = "") => (process.env.VK_OAUTH_MODE || "id").trim().toLowerCase() === "legacy"
    ? `${VK_LEGACY_AUTH}?${q({ client_id: process.env.VK_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: VK_LEGACY_SCOPE, state, v: VK_V })}`
    : `${VK_AUTH}?${q({ client_id: process.env.VK_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: VK_SCOPE, state, code_challenge: crypto.createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "s256" })}`,
  exchange: vkExchange,
  refresh: vkRefresh,
  upload: vkUpload,
};

// ─── Telegram (бот — администратор канала, sendVideo) ───────────────────────────────────────

const TG_API = "https://api.telegram.org";

async function telegramUpload(_target: TargetId, _token: string, path: string, c: UploadCtx, row: AccountRow): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const form = new FormData();
  form.append("chat_id", row.target);
  form.append("supports_streaming", "true");
  form.append("caption", clip(captionWithLink(c), 1024));
  form.append("video", blobOf(buf, "video/mp4"), "video.mp4");
  const res = await req(`${TG_API}/bot${process.env.PUBLISH_TG_BOT_TOKEN}/sendVideo`, { method: "POST", body: form }, "Telegram");
  const j = await body(res);
  if (!res.ok || !j.ok) throw new PublishError("platform", `Telegram: ${String(j.description || `HTTP ${res.status}`).slice(0, 200)}`);
  const mid = j.result?.message_id;
  return { id: String(mid || ""), url: row.target.startsWith("@") && mid ? `https://t.me/${row.target.slice(1)}/${mid}` : undefined };
}

// ─── MAX (бот, Bot API: /uploads → /messages) ───────────────────────────────────────────────

const MAX_API = "https://botapi.max.ru";

async function maxUpload(_target: TargetId, _token: string, path: string, c: UploadCtx, row: AccountRow): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const token = process.env.PUBLISH_MAX_BOT_TOKEN!;
  const upRes = await req(`${MAX_API}/uploads?type=video&access_token=${encodeURIComponent(token)}`, { method: "POST" }, "MAX");
  const uj = await body(upRes);
  if (!upRes.ok || !uj.url) throw new PublishError("platform", `MAX: не выдал адрес загрузки (${String(uj.message || uj.code || `HTTP ${upRes.status}`).slice(0, 160)})`);
  const form = new FormData();
  form.append("data", blobOf(buf, "video/mp4"), "video.mp4");
  const fileRes = await req(String(uj.url), { method: "POST", body: form }, "MAX");
  const fj = await body(fileRes);
  const fileToken = String(fj.token || fj.token_ || fj.video_token || "");
  if (!fileRes.ok || !fileToken) throw new PublishError("platform", `MAX отклонил файл: ${String(fj.message || `HTTP ${fileRes.status}`).slice(0, 160)}`);
  const msgRes = await req(`${MAX_API}/messages?chat_id=${encodeURIComponent(row.target)}&access_token=${encodeURIComponent(token)}`, {
    method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ text: clip(captionWithLink(c), 4000), attachments: [{ type: "video", payload: { token: fileToken } }] }),
  }, "MAX");
  const mj = await body(msgRes);
  if (!msgRes.ok || mj.success === false) throw new PublishError("platform", `MAX: ${String(mj.message || `HTTP ${msgRes.status}`).slice(0, 160)}`);
  return { id: String(mj.message?.body?.mid || mj.message?.id || "") };
}

// ─── X (Twitter): OAuth2 PKCE, chunked media upload, /2/tweets ──────────────────────────────

const X_AUTH = "https://x.com/i/oauth2/authorize";
const X_TOKEN = "https://api.x.com/2/oauth2/token";
const X_API = "https://api.x.com/2";
const X_SCOPE = "tweet.read tweet.write users.read media.write offline.access";

async function xExchange(code: string, redirectUri: string, verifier: string): Promise<ConnectResult> {
  const res = await req(X_TOKEN, {
    method: "POST", headers: { authorization: basic(process.env.X_CLIENT_ID!, process.env.X_CLIENT_SECRET!), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: verifier }),
  }, "X");
  const j = await tokenJson(res, "X");
  let name = "X", username = "";
  const me = await fetch(`${X_API}/users/me`, { headers: { authorization: `Bearer ${j.access_token}` }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (me && me.ok) { const u = (await body(me)).data; if (u) { username = String(u.username || ""); name = "@" + (username || u.name || "X"); } }
  return { name, accountId: username, accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: expiresAt(j.expires_in), meta: { username } };
}

async function xRefresh(refreshToken: string): Promise<TokenSet> {
  const res = await req(X_TOKEN, {
    method: "POST", headers: { authorization: basic(process.env.X_CLIENT_ID!, process.env.X_CLIENT_SECRET!), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken, client_id: process.env.X_CLIENT_ID! }),
  }, "X");
  const j = await tokenJson(res, "X");
  return { accessToken: j.access_token, refreshToken: j.refresh_token || refreshToken, expiresAt: expiresAt(j.expires_in) };
}

async function xUpload(_target: TargetId, token: string, path: string, c: UploadCtx, row: AccountRow): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  const auth = { authorization: `Bearer ${token}` };
  const init = await req(`${X_API}/media/upload/initialize`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ media_type: "video/mp4", total_bytes: buf.length, media_category: "tweet_video" }) }, "X");
  const ij = await body(init);
  if (!init.ok || !ij.data?.id) fail("X", init, ij);
  const mediaId = String(ij.data.id);
  const CHUNK = 4 * 1024 * 1024;
  for (let i = 0, seg = 0; i < buf.length; i += CHUNK, seg++) {
    const form = new FormData();
    form.append("segment_index", String(seg));
    form.append("media", blobOf(buf.subarray(i, i + CHUNK), "video/mp4"), "segment.mp4");
    const part = await req(`${X_API}/media/upload/${mediaId}/append`, { method: "POST", headers: auth, body: form }, "X");
    if (!part.ok) fail("X", part, await body(part));
  }
  const fin = await req(`${X_API}/media/upload/${mediaId}/finalize`, { method: "POST", headers: auth }, "X");
  const fj = await body(fin);
  if (!fin.ok) fail("X", fin, fj);
  for (let i = 0; i < 25; i++) {
    const st = await req(`${X_API}/media/upload?media_id=${mediaId}`, { headers: auth }, "X");
    const sj = await body(st);
    if (!st.ok) fail("X", st, sj);
    const state = sj.data?.processing_info?.state || sj.data?.processing_info?.state;
    if (!state || state === "succeeded") break;
    if (state === "failed") throw new PublishError("platform", `X не смог обработать видео: ${sj.data?.processing_info?.error?.message || "failed"}`);
    await sleep(Math.min(10, Number(sj.data?.processing_info?.check_after_secs) || 2) * 1000);
  }
  const text = clip(captionWithLink(c), 280);
  const tweet = await req(`${X_API}/tweets`, { method: "POST", headers: { ...auth, "content-type": "application/json" }, body: JSON.stringify({ text, media: { media_ids: [mediaId] } }) }, "X");
  const tj = await body(tweet);
  if (!tweet.ok || !tj.data?.id) fail("X", tweet, tj);
  let username = row.account_id;
  try { username = JSON.parse(row.meta_json || "{}").username || username; } catch { /* без имени */ }
  return { id: String(tj.data.id), url: username ? `https://x.com/${username}/status/${tj.data.id}` : undefined };
}

const x: OAuthProvider = {
  authorizeUrl: (state, redirectUri, verifier = "") => `${X_AUTH}?${q({ response_type: "code", client_id: process.env.X_CLIENT_ID!, redirect_uri: redirectUri, scope: X_SCOPE, state, code_challenge: crypto.createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" })}`,
  exchange: xExchange,
  refresh: xRefresh,
  upload: xUpload,
};

// ─── Pinterest (OAuth, media → pin) ─────────────────────────────────────────────────────────

const PI_AUTH = "https://www.pinterest.com/oauth/";
const PI_TOKEN = "https://api.pinterest.com/v5/oauth/token";
const PI_API = "https://api.pinterest.com/v5";
const PI_SCOPE = "boards:read,boards:write,pins:read,pins:write";

type Board = { id: string; name: string };

async function pinterestBoards(token: string): Promise<Board[]> {
  const res = await req(`${PI_API}/boards?page_size=100`, { headers: { authorization: `Bearer ${token}` } }, "Pinterest");
  const j = await body(res);
  if (!res.ok) fail("Pinterest", res, j);
  return (Array.isArray(j.items) ? j.items : []).map((b: { id?: string; name?: string }) => ({ id: String(b.id || ""), name: String(b.name || "Доска") })).filter((b: Board) => b.id);
}

async function pinterestExchange(code: string, redirectUri: string): Promise<ConnectResult> {
  const res = await req(PI_TOKEN, {
    method: "POST", headers: { authorization: basic(process.env.PINTEREST_CLIENT_ID!, process.env.PINTEREST_CLIENT_SECRET!), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  }, "Pinterest");
  const j = await tokenJson(res, "Pinterest");
  let name = "Pinterest";
  try {
    const me = await fetch(`${PI_API}/user_account`, { headers: { authorization: `Bearer ${j.access_token}` }, signal: AbortSignal.timeout(20_000) });
    if (me.ok) { const mj = await body(me); if (mj.username) name = "@" + String(mj.username); }
  } catch { /* имя не критично */ }
  return { name, accountId: "", accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: expiresAt(j.expires_in) };
}

async function pinterestRefresh(refreshToken: string): Promise<TokenSet> {
  const res = await req(PI_TOKEN, {
    method: "POST", headers: { authorization: basic(process.env.PINTEREST_CLIENT_ID!, process.env.PINTEREST_CLIENT_SECRET!), "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
  }, "Pinterest");
  const j = await tokenJson(res, "Pinterest");
  return { accessToken: j.access_token, refreshToken: j.refresh_token || refreshToken, expiresAt: expiresAt(j.expires_in) };
}

async function pinterestUpload(_target: TargetId, token: string, path: string, c: UploadCtx, row: AccountRow): Promise<UploadResult> {
  const buf = mediaBuffer(path);
  if (!buf) throw new PublishError("no_media", "Файл ролика не найден — отрендерите его заново");
  if (!row.target) throw new PublishError("no_target", "Pinterest: выберите доску для публикации");
  const reg = await req(`${PI_API}/media`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ media_type: "video" }) }, "Pinterest");
  const rj = await body(reg);
  if (!reg.ok || !rj.media_id || !rj.upload_url) fail("Pinterest", reg, rj);
  const form = new FormData();
  for (const [k, v] of Object.entries((rj.upload_parameters || {}) as Record<string, unknown>)) form.append(k, String(v));
  form.append("file", blobOf(buf, "video/mp4"), "video.mp4");
  const up = await req(String(rj.upload_url), { method: "POST", body: form }, "Pinterest");
  if (!up.ok) fail("Pinterest", up, await body(up));
  let ok = false;
  for (let i = 0; i < 30; i++) {
    await sleep(i === 0 ? 2000 : 4000);
    const st = await req(`${PI_API}/media/${rj.media_id}?fields=status`, { headers: { authorization: `Bearer ${token}` } }, "Pinterest");
    const sj = await body(st);
    if (!st.ok) fail("Pinterest", st, sj);
    const status = String(sj.status || "").toLowerCase();
    if (status === "succeeded") { ok = true; break; }
    if (status === "failed") throw new PublishError("platform", "Pinterest не смог обработать видео");
  }
  if (!ok) throw new PublishError("timeout", "Pinterest ещё обрабатывает видео — попробуйте через пару минут");
  const pin = await req(`${PI_API}/pins`, {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ board_id: row.target, title: clip(c.title, 100), description: clip(captionWithLink(c), 500), media_source: { source_type: "video_id", media_id: rj.media_id } }),
  }, "Pinterest");
  const pj = await body(pin);
  if (!pin.ok || !pj.id) fail("Pinterest", pin, pj);
  return { id: String(pj.id), url: `https://www.pinterest.com/pin/${pj.id}/` };
}

const pinterest: OAuthProvider = {
  authorizeUrl: (state, redirectUri) => `${PI_AUTH}?${q({ client_id: process.env.PINTEREST_CLIENT_ID!, redirect_uri: redirectUri, response_type: "code", scope: PI_SCOPE, state })}`,
  exchange: pinterestExchange,
  refresh: pinterestRefresh,
  upload: pinterestUpload,
};

// ─── общий вход ─────────────────────────────────────────────────────────────────────────────

export const OAUTH_PROVIDERS: Partial<Record<PlatformId, OAuthProvider>> = { youtube, tiktok, instagram, vk, x, pinterest };

/** OAuth-площадки и старые токены после неудачного обновления → понятная ошибка «подключите заново». */
export async function freshToken(row: AccountRow): Promise<string> {
  const token = decryptSecret(row.access_enc);
  if (!token) throw new PublishError("reauth", "Подключение к площадке истекло — подключите её заново во вкладке «Аккаунты»");
  if (!row.expires_at || row.expires_at > Date.now() + 120_000) return token;
  const refresh = decryptSecret(row.refresh_enc);
  const provider = OAUTH_PROVIDERS[row.platform];
  if (!refresh || !provider) return token;
  try {
    const t = await provider.refresh(refresh, row);
    updateAccountTokens(row.viewer, row.platform, t);
    return t.accessToken;
  } catch (e) {
    if (e instanceof PublishError && e.code === "network") return token; // сеть моргнула — пробуем старым токеном
    throw new PublishError("reauth", "Срок подключения истёк — подключите площадку заново во вкладке «Аккаунты»");
  }
}

/** Список досок Pinterest для выбора в интерфейсе. */
export async function pinterestBoardList(viewer: string, row: AccountRow): Promise<Board[]> {
  return pinterestBoards(await freshToken(row));
}

export async function boardsAfterConnect(token: string): Promise<{ target?: string; meta?: Record<string, unknown> }> {
  const boards = await pinterestBoards(token);
  const first = boards[0];
  return { target: first?.id || "", meta: { boards, targetLabel: first?.name || "" } };
}

/** Публикация одного ролика на одну площадку. */
export async function uploadToPlatform(platform: PlatformId, target: TargetId, row: AccountRow, token: string, path: string, c: UploadCtx): Promise<UploadResult> {
  if (platform === "telegram") return telegramUpload(target, token, path, c, row);
  if (platform === "max") return maxUpload(target, token, path, c, row);
  if (platform === "twitch") throw new PublishError("unsupported", "Twitch не принимает готовые видео через API — только прямые трансляции. Опубликуйте анонс вручную.");
  if (platform === "starmaker") throw new PublishError("manual", "StarMaker не принимает файлы через API: скачайте ролик из студии и загрузите его в приложении StarMaker.");
  const provider = OAUTH_PROVIDERS[platform];
  if (!provider) throw new PublishError("unsupported", "Площадка пока не поддерживается");
  return provider.upload(target, token, path, c, row);
}

export { boardsAfterConnect as pinterestAfterConnect };

