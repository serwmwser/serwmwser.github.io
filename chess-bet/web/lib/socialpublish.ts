"use client";
// Автопубликация роликов на площадки: клиентские запросы к /api/publish/* (сервер: chess-bet/server/src/publish.ts).
import { API_URL } from "./config";
import { tokenFor } from "./social";
import { ensureToken } from "./session";

export type PublishPlatformId = "youtube" | "tiktok" | "instagram" | "vk" | "telegram" | "max" | "x" | "pinterest" | "twitch" | "starmaker";
export type PublishTargetId = "youtube" | "youtube_shorts" | "tiktok" | "instagram" | "vk" | "telegram" | "max" | "x" | "pinterest" | "twitch" | "starmaker";
export type PublishAspect = "9:16" | "16:9";

export type PublishBoard = { id: string; name: string };
export type PublishAccount = {
  name: string; accountId: string; target: string; targetLabel?: string; boards?: PublishBoard[];
  connectedAt: number; expiresAt: number; status: string; statusText: string;
};
export type PublishPlatform = {
  id: PublishPlatformId; title: string; kind: "oauth" | "target" | "unsupported" | "manual"; needsTarget: boolean; targetHint: string;
  configured: boolean; connected: boolean; account: PublishAccount | null;
};
export type PublishTarget = { id: PublishTargetId; platform: PublishPlatformId; aspect: PublishAspect; title: string };
export type PublishStatus = { ok: true; signedIn?: boolean; platforms: PublishPlatform[]; targets: PublishTarget[] };

export type PublishTargetResult = { target: PublishTargetId; platform: PublishPlatformId; ok: boolean; id?: string; url?: string; error?: string; message?: string };
export type PublishRunResult = { ok: boolean; at: number; results: PublishTargetResult[] };
export type PublishJob = {
  id: string; at: number; status: "pending" | "running" | "done" | "failed" | "canceled"; createdAt: number; finishedAt: number;
  title: string; targets: PublishTargetId[]; results: PublishTargetResult[];
};
export type PublishInput = {
  targets: PublishTargetId[];
  videos: { portrait?: string; landscape?: string };
  title: string;
  caption: string;
  link?: string;
};

export class PublishApiError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

function unpack(code: string, message: string, status: number): string {
  if (message) return message;
  switch (code) {
    case "slow_down": return "Too many publishes in a row — try again later";
    case "reauth": return "The platform connection expired — reconnect it in Accounts";
    case "not_configured": return "This platform is not configured on the server yet";
    default: return `HTTP ${status}`;
  }
}

async function call<T>(path: string, opt: { token?: string; post?: unknown; method?: "GET" | "POST" } = {}): Promise<T> {
  const addr = (opt.token || "").split("|")[0];
  const r = await fetch(`${API_URL}/api/publish${path}`, {
    method: opt.post !== undefined ? "POST" : (opt.method || "GET"),
    cache: "no-store",
    headers: {
      ...(opt.post !== undefined ? { "content-type": "application/json" } : {}),
      ...(opt.token ? { authorization: `Bearer ${opt.token.split("|")[1] || ""}`, "x-wallet": addr } : {}),
    },
    body: opt.post !== undefined ? JSON.stringify(opt.post) : undefined,
  });
  let j: Record<string, unknown> = {};
  try { j = (await r.json()) as Record<string, unknown>; } catch { /* не JSON */ }
  if (!r.ok || j.ok === false) {
    const code = String(j.error || `http_${r.status}`);
    throw new PublishApiError(code, unpack(code, String(j.message || ""), r.status));
  }
  return j as unknown as T;
}

export async function getPublishStatus(token?: string): Promise<PublishStatus> {
  return call<PublishStatus>("/status", { token });
}

/** Вход через площадку: возвращает адрес, куда отправить браузер. Для Telegram/MAX токен не нужен — сохраняет канал сразу. */
export async function connectPublishPlatform(token: string, platform: PublishPlatformId, target?: string): Promise<{ ok: true; url?: string }> {
  if (platform === "telegram" || platform === "max") return call("/connect", { token, post: { platform, target: target || "" } });
  const j = await call<{ ok: true; url: string }>("/connect", { token, post: { platform } });
  return { ok: true, url: j.url };
}

export async function disconnectPublishPlatform(token: string, platform: PublishPlatformId): Promise<void> {
  await call("/disconnect", { token, post: { platform } });
}

export async function updatePublishTarget(token: string, platform: PublishPlatformId, target: string): Promise<void> {
  await call("/target", { token, post: { platform, target } });
}

export async function publishNow(token: string, input: PublishInput): Promise<PublishRunResult> {
  return call<PublishRunResult>("/now", { token, post: input });
}

export async function schedulePublish(token: string, input: PublishInput & { at: number }): Promise<{ id: string; at: number }> {
  return call<{ id: string; at: number }>("/schedule", { token, post: input });
}

export async function getPublishJobs(token: string): Promise<PublishJob[]> {
  return (await call<{ jobs: PublishJob[] }>("/jobs", { token })).jobs;
}

export async function cancelPublishJob(token: string, id: string): Promise<void> {
  await call("/cancel", { token, post: { id } });
}

/** Токен для запросов автопубликации; если подписи ещё нет — просим её у кошелька один раз. */
export async function publishTokenFor(account: { address: string } | undefined | null): Promise<string> {
  if (!account) return "";
  const t = tokenFor(account.address);
  if (t) return t;
  const fresh = await ensureToken(account as never).catch(() => "");
  return fresh ? `${account.address.toLowerCase()}|${fresh}` : "";
}
