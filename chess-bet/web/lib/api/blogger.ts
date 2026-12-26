"use client";
// REST-клиент «Панели управления блогера». Сервер: POST /api/ai/tts (server/src/diary.ts → studioai.ts).
// Публикация и план идут через lib/cposts.ts и localStorage панели — отдельных ручек /api/blogger/* на сервере нет.

import { API_URL } from "@/lib/config";

export type Platform = "youtube" | "tiktok" | "instagram" | "telegram" | "vk" | "pinterest" | "twitch" | "himeet";
export type PostStatus = "published" | "scheduled" | "draft";

export type Post = {
  id: string;
  title: string;
  text: string;
  status: PostStatus;
  at: number;
  platforms: Platform[];
  format: string;
  views: number;
  likes: number;
};

export type AnalyticsData = {
  views7d: number;
  engagement: number;
  bestFormat: string;
};

/** Ошибка API с машинным кодом: tts_bad_request | tts_rate_limited | tts_unavailable | http_<статус> */
export class BloggerApiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.name = "BloggerApiError";
    this.code = code;
  }
}

export const TTS_MAX_CHARS = 600;

const authHeaders = (token?: string): Record<string, string> => {
  const [wallet, tok] = (token || "").split("|");
  return tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {};
};

/** AI-озвучка текста: POST /api/ai/tts → MP3-blob. Текст — до 600 символов (~45 секунд речи). */
export async function ttsAudio(text: string, opts: { token?: string; signal?: AbortSignal } = {}): Promise<Blob> {
  const input = text.trim();
  if (input.length < 2 || input.length > TTS_MAX_CHARS) throw new BloggerApiError("tts_bad_request");
  let r: Response;
  try {
    r = await fetch(`${API_URL}/api/ai/tts`, {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders(opts.token) },
      body: JSON.stringify({ text: input }),
      signal: opts.signal,
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error)?.name === "AbortError") throw e;
    throw new BloggerApiError("tts_unavailable");
  }
  if (!r.ok) {
    const j = (await r.json().catch(() => null)) as { error?: string } | null;
    throw new BloggerApiError(j?.error || `http_${r.status}`);
  }
  const blob = await r.blob();
  if (!blob.size || !/^audio\//i.test(blob.type || "")) throw new BloggerApiError("tts_unavailable");
  return blob;
}
