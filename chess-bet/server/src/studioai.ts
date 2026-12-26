// Бесплатный ИИ для «Блогер-студии»: описание, хештеги, заголовки, идеи, сценарий, хук.
// Работает на той же модели, что и ИИ-помощник ежедневника (DIARY_AI_BASE_URL / DIARY_AI_MODEL / DIARY_AI_API_KEY),
// поэтому пользователю не нужен свой ключ. Если модель на сервере не настроена — отвечает ошибкой,
// и клиент переходит на следующий бесплатный источник или офлайн-помощник.

export const STUDIO_AI_KINDS = ["caption", "hashtags", "title", "ideas", "script", "hook"] as const;
export type StudioAiKind = (typeof STUDIO_AI_KINDS)[number];

export type StudioAiContext = {
  title: string;
  caption: string;
  duration: number; // секунды ролика, 0…60
  aspect: string;
  platforms: string[];
};

const PLATFORM_NAMES: Record<string, string> = {
  youtube: "YouTube Shorts",
  tiktok: "TikTok",
  instagram: "Instagram Reels",
  telegram: "Telegram",
  vk: "VK",
  pinterest: "Pinterest",
  twitch: "Twitch",
  himeet: "сообщество HiMeet",
};

const RATE_MINUTE = 8;
const RATE_HOUR = 80;
const hits = new Map<string, number[]>();

function limited(viewer: string, now: number): boolean {
  const recent = (hits.get(viewer) || []).filter((t) => now - t < 3_600_000);
  const lastMinute = recent.filter((t) => now - t < 60_000).length;
  if (lastMinute >= RATE_MINUTE || recent.length >= RATE_HOUR) {
    hits.set(viewer, recent);
    return true;
  }
  recent.push(now);
  hits.set(viewer, recent);
  if (hits.size > 20_000) hits.clear();
  return false;
}

const clean = (value: unknown, max: number) => String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);

function systemPrompt(lang: "ru" | "en"): string {
  return lang === "ru"
    ? "Ты — опытный SMM-редактор и продюсер коротких вертикальных видео (YouTube Shorts, TikTok, Reels, VK Клипы). Пиши живо и конкретно, без канцелярита, без выдуманных фактов, цифр и обещаний, которых нет во входных данных. Не используй markdown: никаких звёздочек, решёток-заголовков и обратных кавычек. Верни только готовый текст на русском языке, без пояснений о том, что ты сделал."
    : "You are an experienced social media editor and short vertical video producer (YouTube Shorts, TikTok, Reels). Write lively and specific copy, no corporate filler, no invented facts, numbers or promises that are not in the input. Do not use markdown: no asterisks, heading hashes or backticks. Return only the finished text in English, with no explanation of what you did.";
}

export function studioAiTask(kind: StudioAiKind, ctx: StudioAiContext, lang: "ru" | "en"): string {
  const platforms = ctx.platforms.map((p) => PLATFORM_NAMES[p] || p).join(", ") || (lang === "ru" ? "не выбраны" : "not chosen");
  const title = ctx.title || (lang === "ru" ? "без названия" : "untitled");
  const dur = Math.max(1, Math.min(60, Math.round(ctx.duration || 30)));
  const aspect = ctx.aspect || "9:16";
  const draft = ctx.caption ? (lang === "ru" ? ` Черновик описания от автора: «${ctx.caption}».` : ` The author's draft caption: "${ctx.caption}".`) : "";
  const about = lang === "ru"
    ? `Ролик: «${title}». Длительность: ${dur} с. Формат кадра: ${aspect}. Площадки: ${platforms}.${draft}`
    : `Video: "${title}". Duration: ${dur} s. Frame: ${aspect}. Platforms: ${platforms}.${draft}`;

  if (lang === "ru") {
    switch (kind) {
      case "caption":
        return `${about}\nНапиши описание к публикации: 1–2 живых предложения о том, что в ролике, и короткий призыв подписаться или написать комментарий. Не длиннее 300 знаков. Затем с новой строки — 8–10 релевантных хештегов через пробел (первый — форматный: #shorts #reels или #tiktok, подходящий площадкам).`;
      case "hashtags":
        return `${about}\nПодбери 12 релевантных хештегов через пробел: 3 широких по теме, 5 более узких, 2 форматных и 2 по площадкам. Только хештеги, без нумерации и пояснений.`;
      case "title":
        return `${about}\nПридумай 5 цепляющих заголовков до 60 знаков каждый. Каждый с новой строки, с нумерацией «1) …». Без кликбейта, который ролик не оправдает.`;
      case "ideas":
        return `${about}\nПредложи 5 идей следующих роликов по этой теме. Каждая с новой строки в виде «Идея — чем цепляет», до 25 слов. Идеи должны быть разными по подаче.`;
      case "script":
        return `${about}\nНапиши короткий сценарий ролика на ${dur} секунд: ХУК (0–3 с), затем 3 тезиса с таймкодами, затем финал с призывом к действию. Не длиннее 900 знаков.`;
      case "hook":
        return `${about}\nНапиши 5 вариантов первых 3 секунд (хуков) до 70 знаков каждый. Каждый с новой строки, с нумерацией «1) …».`;
    }
  }
  switch (kind) {
    case "caption":
      return `${about}\nWrite a post caption: 1–2 lively sentences about the video and a short call to subscribe or comment. No more than 300 characters. Then on a new line — 8–10 relevant hashtags separated by spaces (the first is a format tag: #shorts #reels or #tiktok matching the platforms).`;
    case "hashtags":
      return `${about}\nPick 12 relevant hashtags separated by spaces: 3 broad, 5 niche, 2 format and 2 platform tags. Hashtags only, no numbering or explanations.`;
    case "title":
      return `${about}\nCome up with 5 catchy titles of up to 60 characters each. One per line, numbered "1) …". No clickbait the video cannot deliver on.`;
    case "ideas":
      return `${about}\nSuggest 5 ideas for follow-up videos on this topic. One per line as "Idea — why it hooks", up to 25 words. Make the ideas different in style.`;
    case "script":
      return `${about}\nWrite a short script for a ${dur}-second video: HOOK (0–3 s), then 3 points with timecodes, then an ending with a call to action. No more than 900 characters.`;
    case "hook":
      return `${about}\nWrite 5 options for the first 3 seconds (hooks) of up to 70 characters each. One per line, numbered "1) …".`;
  }
}

/** Текст от модели: снимаем обёртки в ``` и markdown-звёздочки, режем длину. */
export function tidyAiText(raw: string, max = 2000): string {
  let text = raw.replace(/^\s*```[a-z]*\s*/i, "").replace(/\s*```\s*$/, "").trim();
  text = text.replace(/^\*\*(.+?)\*\*$/gm, "$1").replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "");
  if (text.length > max) text = text.slice(0, max).replace(/\s+\S*$/, "");
  return text;
}

/** Запрос к модели ежедневника. Бросает studio_ai_rate_limited | studio_ai_unavailable | studio_ai_bad_response */
export async function askStudioAi(viewer: string, kind: StudioAiKind, ctx: StudioAiContext, lang: "ru" | "en"): Promise<string> {
  if (limited(viewer, Date.now())) throw new Error("studio_ai_rate_limited");
  const baseValue = process.env.DIARY_AI_BASE_URL || "http://127.0.0.1:11434/v1";
  const base = baseValue.endsWith("/") ? baseValue.slice(0, -1) : baseValue;
  const model = process.env.DIARY_AI_MODEL || "qwen2.5:3b-instruct";
  const apiKey = process.env.DIARY_AI_API_KEY || "";
  let response: Response;
  try {
    response = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", ...(apiKey ? { authorization: "Bearer " + apiKey } : {}) },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model,
        temperature: 0.8,
        max_tokens: 700,
        messages: [
          { role: "system", content: systemPrompt(lang) },
          { role: "user", content: studioAiTask(kind, ctx, lang) },
        ],
      }),
    });
  } catch {
    throw new Error("studio_ai_unavailable");
  }
  if (!response.ok) throw new Error("studio_ai_unavailable");
  let result: { choices?: { message?: { content?: string } }[] };
  try { result = (await response.json()) as typeof result; } catch { throw new Error("studio_ai_bad_response"); }
  const text = tidyAiText(String(result.choices?.[0]?.message?.content || ""));
  if (!text) throw new Error("studio_ai_bad_response");
  return text;
}

/** Валидация и обрезка контекста из тела запроса. Возвращает null, если запрос некорректен. */
export function readStudioAiBody(body: Record<string, unknown>): { kind: StudioAiKind; ctx: StudioAiContext; lang: "ru" | "en" } | null {
  const kind = typeof body.kind === "string" && (STUDIO_AI_KINDS as readonly string[]).includes(body.kind) ? (body.kind as StudioAiKind) : null;
  if (!kind) return null;
  const src = body.context && typeof body.context === "object" ? (body.context as Record<string, unknown>) : {};
  const rawPlatforms = Array.isArray(src.platforms) ? src.platforms.slice(0, 10) : [];
  const platforms = rawPlatforms.filter((p): p is string => typeof p === "string" && p in PLATFORM_NAMES).map((p) => clean(p, 20));
  const ctx: StudioAiContext = {
    title: clean(src.title, 160),
    caption: clean(src.caption, 1500),
    duration: typeof src.duration === "number" && isFinite(src.duration) ? Math.max(0, Math.min(60, src.duration)) : 0,
    aspect: typeof src.aspect === "string" && ["9:16", "1:1", "16:9"].includes(src.aspect) ? src.aspect : "9:16",
    platforms,
  };
  return { kind, ctx, lang: body.lang === "en" ? "en" : "ru" };
}

// --- Озвучка текста (TTS) ---
// Тот же OpenAI-совместимый сервер, что и у модели, но другой маршрут: POST <base>/audio/speech.
// Если TTS на сервере не настроен или модель его не поддерживает, честно отвечаем tts_unavailable —
// клиент предложит загрузить свою озвучку MP3.

export const TTS_MAX_CHARS = 600;
const TTS_MAX_BYTES = 32 * 1024 * 1024;

export function readTtsBody(body: Record<string, unknown>): string | null {
  if (typeof body.text !== "string") return null;
  const text = clean(body.text, TTS_MAX_CHARS + 1);
  if (text.length < 2 || text.length > TTS_MAX_CHARS) return null;
  return text;
}

/** Синтез речи: возвращает MP3 целиком. Бросает tts_rate_limited | tts_unavailable */
export async function synthesizeSpeech(viewer: string, text: string): Promise<Uint8Array> {
  if (limited(viewer, Date.now())) throw new Error("tts_rate_limited");
  const baseValue = process.env.DIARY_TTS_BASE_URL || process.env.DIARY_AI_BASE_URL || "http://127.0.0.1:11434/v1";
  const base = baseValue.endsWith("/") ? baseValue.slice(0, -1) : baseValue;
  const model = process.env.DIARY_TTS_MODEL || "tts-1";
  const voice = process.env.DIARY_TTS_VOICE || "alloy";
  const apiKey = process.env.DIARY_TTS_API_KEY || process.env.DIARY_AI_API_KEY || "";
  let response: Response;
  try {
    response = await fetch(base + "/audio/speech", {
      method: "POST",
      headers: { "content-type": "application/json", ...(apiKey ? { authorization: "Bearer " + apiKey } : {}) },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ model, input: text, voice, response_format: "mp3" }),
    });
  } catch {
    throw new Error("tts_unavailable");
  }
  if (!response.ok) throw new Error("tts_unavailable");
  // Провайдер может ответить 200 с JSON/HTML вместо звука — принимаем только audio/*.
  if (!/^audio\//i.test(response.headers.get("content-type") || "")) throw new Error("tts_unavailable");
  let audio: Uint8Array;
  try { audio = new Uint8Array(await response.arrayBuffer()); } catch { throw new Error("tts_unavailable"); }
  if (audio.byteLength < 256 || audio.byteLength > TTS_MAX_BYTES) throw new Error("tts_unavailable");
  return audio;
}
