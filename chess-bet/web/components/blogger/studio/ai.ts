// Бесплатный ИИ «Блогер-студии»: описание, хештеги, заголовки, идеи, сценарий, хук.
// Цепочка источников в бесплатном режиме: ИИ HiMeet (сервер, тот же, что у ежедневника) → бесплатный Pollinations без ключа → офлайн-помощник.
// Пользователь может подключить свой OpenAI-совместимый ИИ (base URL, модель, ключ) — ключ хранится только в этом браузере.
// Модуль без React: чистая логика, её используют панель «ИИ» и кнопка в «Описании».
import { API_URL } from "@/lib/config";

export const AI_KINDS = ["caption", "hashtags", "title", "ideas", "script", "hook"] as const;
export type AiKind = (typeof AI_KINDS)[number];

export type AiContext = {
  title: string;
  caption: string;
  duration: number; // секунды ролика
  aspect: string;
  platforms: string[]; // id площадок: youtube, tiktok, instagram, telegram, vk, pinterest, twitch, himeet
};

export type AiVia = "himeet" | "free" | "custom" | "local";
export type AiResult = { text: string; via: AiVia; note?: string };

export type AiProvider = "free" | "custom" | "local";
export type AiSettings = { provider: AiProvider; baseUrl: string; model: string; apiKey: string };

const STORE_KEY = "hm-studio-ai-v1";
const DEFAULT_SETTINGS: AiSettings = { provider: "free", baseUrl: "", model: "", apiKey: "" };

export function loadAiSettings(): AiSettings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw) as Partial<AiSettings>;
    return {
      provider: p.provider === "custom" || p.provider === "local" ? p.provider : "free",
      baseUrl: typeof p.baseUrl === "string" ? p.baseUrl.slice(0, 300) : "",
      model: typeof p.model === "string" ? p.model.slice(0, 120) : "",
      apiKey: typeof p.apiKey === "string" ? p.apiKey.slice(0, 300) : "",
    };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

export function saveAiSettings(s: AiSettings): void {
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch { /* приватный режим или переполнение — настройки просто не сохранятся */ }
}

export const aiLabels = (ru: boolean) => ({
  caption: ru ? "Описание и хештеги" : "Caption & hashtags",
  hashtags: ru ? "Хештеги" : "Hashtags",
  title: ru ? "Заголовки" : "Titles",
  ideas: ru ? "Идеи роликов" : "Video ideas",
  script: ru ? "Сценарий" : "Script",
  hook: ru ? "Первые 3 секунды" : "First 3 seconds",
} as Record<AiKind, string>);

export function viaLabel(via: AiVia, ru: boolean): string {
  if (via === "himeet") return ru ? "ИИ HiMeet · бесплатно" : "HiMeet AI · free";
  if (via === "free") return ru ? "Бесплатный ИИ · без ключа" : "Free AI · no key";
  if (via === "custom") return ru ? "Ваш подключённый ИИ" : "Your connected AI";
  return ru ? "Офлайн-помощник · бесплатно" : "Offline helper · free";
}

// ─── Тексты запросов (те же, что на сервере) ─────────────────────────────────

const PLATFORM_NAMES: Record<string, string> = {
  youtube: "YouTube Shorts", tiktok: "TikTok", instagram: "Instagram Reels", telegram: "Telegram",
  vk: "VK", pinterest: "Pinterest", twitch: "Twitch", himeet: "сообщество HiMeet",
};

function systemPrompt(ru: boolean): string {
  return ru
    ? "Ты — опытный SMM-редактор и продюсер коротких вертикальных видео (YouTube Shorts, TikTok, Reels, VK Клипы). Пиши живо и конкретно, без канцелярита, без выдуманных фактов, цифр и обещаний, которых нет во входных данных. Не используй markdown: никаких звёздочек, решёток-заголовков и обратных кавычек. Верни только готовый текст на русском языке, без пояснений о том, что ты сделал."
    : "You are an experienced social media editor and short vertical video producer (YouTube Shorts, TikTok, Reels). Write lively and specific copy, no corporate filler, no invented facts, numbers or promises that are not in the input. Do not use markdown: no asterisks, heading hashes or backticks. Return only the finished text in English, with no explanation of what you did.";
}

export function aiTask(kind: AiKind, ctx: AiContext, ru: boolean): string {
  const platforms = ctx.platforms.map((p) => PLATFORM_NAMES[p] || p).join(", ") || (ru ? "не выбраны" : "not chosen");
  const title = ctx.title || (ru ? "без названия" : "untitled");
  const dur = Math.max(1, Math.min(60, Math.round(ctx.duration || 30)));
  const aspect = ctx.aspect || "9:16";
  const draft = ctx.caption ? (ru ? ` Черновик описания от автора: «${ctx.caption}».` : ` The author's draft caption: "${ctx.caption}".`) : "";
  const about = ru
    ? `Ролик: «${title}». Длительность: ${dur} с. Формат кадра: ${aspect}. Площадки: ${platforms}.${draft}`
    : `Video: "${title}". Duration: ${dur} s. Frame: ${aspect}. Platforms: ${platforms}.${draft}`;
  if (ru) {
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

/** Снимает markdown-обёртки и режет слишком длинный ответ */
export function tidyAiText(raw: string, max = 2000): string {
  let text = raw.replace(/^\s*```[a-z]*\s*/i, "").replace(/\s*```\s*$/, "").trim();
  text = text.replace(/^\*\*(.+?)\*\*$/gm, "$1").replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "");
  if (text.length > max) text = text.slice(0, max).replace(/\s+\S*$/, "");
  return text;
}

// ─── Офлайн-помощник (работает всегда, без сети и ключей) ───────────────────

const STOP = new Set([
  "это", "как", "что", "для", "или", "при", "над", "под", "без", "все", "всё", "ещё", "еще", "был", "была", "были", "будет", "меня", "тебя", "его", "она", "они", "оно", "так", "там", "тут", "вот", "уже", "только", "если", "чтобы", "когда", "потом", "очень", "просто", "можно", "надо", "нужно", "свой", "своя", "свои", "этот", "эта", "эти", "того", "чем", "тем", "всех", "каждый", "ролик", "видео", "шортс", "пост",
  "the", "and", "for", "with", "that", "this", "from", "your", "you", "are", "was", "were", "have", "has", "had", "not", "but", "all", "can", "will", "just", "about", "into", "out", "how", "what", "when", "where", "who", "why", "video", "short", "shorts", "post",
]);

function topicWords(ctx: AiContext, ru: boolean): string[] {
  const src = `${ctx.title} ${ctx.caption}`.toLowerCase().replace(/https?:\/\/\S+/g, " ").replace(/#[\p{L}\p{N}_]+/gu, " ");
  const seen = new Set<string>();
  const words: string[] = [];
  for (const w of src.match(/[\p{L}\p{N}]{3,24}/gu) || []) {
    if (STOP.has(w) || seen.has(w)) continue;
    seen.add(w);
    words.push(w);
    if (words.length >= 6) break;
  }
  return words.length ? words : [ru ? "контент" : "content", ru ? "блогер" : "creator"];
}

function formatTags(platforms: string[], ru: boolean): string[] {
  const tags: string[] = [];
  if (platforms.includes("youtube")) tags.push("#shorts");
  if (platforms.includes("tiktok")) tags.push("#tiktok");
  if (platforms.includes("instagram")) tags.push("#reels");
  if (!tags.length) tags.push("#shorts", "#reels", "#tiktok");
  tags.push(ru ? "#видео" : "#video");
  return tags;
}

function localTags(ctx: AiContext, ru: boolean, limit: number): string[] {
  const words = topicWords(ctx, ru);
  const tags = [...formatTags(ctx.platforms, ru), ...words.map((w) => "#" + w.replace(/[^\p{L}\p{N}_]/gu, "")).filter((t) => t.length > 2)];
  if (ctx.platforms.includes("telegram")) tags.push(ru ? "#телеграм" : "#telegram");
  if (ctx.platforms.includes("vk")) tags.push("#вк");
  if (ctx.platforms.includes("pinterest")) tags.push("#pinterest");
  if (ctx.platforms.includes("twitch")) tags.push("#twitch");
  tags.push(ru ? "#блогер" : "#blogger", ru ? "#контент" : "#content", "#himeet");
  return Array.from(new Set(tags)).slice(0, limit);
}

export function localAi(kind: AiKind, ctx: AiContext, ru: boolean): string {
  const base = ctx.title.trim() || (ru ? "Новый ролик" : "New video");
  const dur = Math.max(1, Math.min(60, Math.round(ctx.duration || 30)));
  const words = topicWords(ctx, ru);
  const topic = words.slice(0, 3).join(ru ? ", " : ", ");
  switch (kind) {
    case "caption": {
      const text = ru
        ? `${base} — коротко и по делу за ${dur} секунд. Главное про ${topic} — в одном ролике, без лишней воды. Подписывайся, чтобы не пропустить новые выпуски, и напиши в комментариях, о чём снять следующее видео.`
        : `${base} — short and to the point in ${dur} seconds. The essentials of ${topic} in one video, no fluff. Subscribe for more and tell me in the comments what to make next.`;
      return `${text}\n\n${localTags(ctx, ru, 9).join(" ")}`;
    }
    case "hashtags":
      return localTags(ctx, ru, 12).join(" ");
    case "title":
      return ru
        ? [`1) ${base} — главное за ${dur} секунд`, `2) ${base}: смотри до конца`, `3) Коротко о главном: ${base}`, `4) ${base} | короткое видео`, `5) Всё о теме «${base}» за минуту`].join("\n")
        : [`1) ${base} — the essentials in ${dur} seconds`, `2) ${base}: watch to the end`, `3) ${base} in a nutshell`, `4) ${base} | short video`, `5) Everything about "${base}" in one minute`].join("\n");
    case "ideas":
      return (ru ? [
        `Разбор «${base}» по шагам — зритель может повторить за вами.`,
        `3 ошибки в теме «${base}» — польза и повод поспорить в комментариях.`,
        `Ответы на вопросы подписчиков о «${base}» — быстрые ответы в одном ролике.`,
        `До и после: как тема «${base}» выглядела раньше и как сейчас.`,
        `Личный опыт по теме «${base}» — честно и за 60 секунд.`,
      ] : [
        `Step-by-step take on "${base}" — the viewer can follow along.`,
        `3 mistakes around "${base}" — useful and sparks comments.`,
        `Answering follower questions about "${base}" — quick answers in one video.`,
        `Before and after: how "${base}" looked then and now.`,
        `My personal take on "${base}" — honest, in 60 seconds.`,
      ]).map((line, i) => `${i + 1}) ${line}`).join("\n");
    case "script":
      return (ru ? [
        `ХУК (0–3 с): «${base} — сейчас покажу главное!»`,
        `3–${Math.max(8, Math.round(dur * 0.3))} с: в чём суть — ${topic}.`,
        `${Math.max(8, Math.round(dur * 0.3))}–${Math.max(16, Math.round(dur * 0.75))} с: три детали по очереди, по одному предложению на каждую.`,
        `${Math.max(16, Math.round(dur * 0.75))}–${dur} с: «Если было полезно — подпишись и напиши, что показать дальше».`,
      ] : [
        `HOOK (0–3 s): "${base} — here is the essentials!"`,
        `3–${Math.max(8, Math.round(dur * 0.3))} s: the point — ${topic}.`,
        `${Math.max(8, Math.round(dur * 0.3))}–${Math.max(16, Math.round(dur * 0.75))} s: three details, one sentence each.`,
        `${Math.max(16, Math.round(dur * 0.75))}–${dur} s: "If this helped, subscribe and say what to show next."`,
      ]).join("\n");
    case "hook":
      return (ru ? [
        `1) Стоп! Если ваша тема — ${base}, посмотрите это.`,
        `2) ${base} за ${dur} секунд — без воды.`,
        `3) Три вещи о «${base}», которые меняют всё.`,
        `4) Я проверил «${base}» — вот что вышло.`,
        `5) Не листайте дальше: ${base} — это важно.`,
      ] : [
        `1) Stop! If your topic is ${base}, watch this.`,
        `2) ${base} in ${dur} seconds — no fluff.`,
        `3) Three things about "${base}" that change everything.`,
        `4) I tried "${base}" — here is what happened.`,
        `5) Don't scroll: ${base} matters.`,
      ]).join("\n");
  }
}

// ─── Сетевые источники ──────────────────────────────────────────────────────

class AiTimeout extends Error {}

function abortPair(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; cancel: () => void } {
  const ac = new AbortController();
  const onAbort = () => ac.abort();
  if (signal) { if (signal.aborted) ac.abort(); else signal.addEventListener("abort", onAbort, { once: true }); }
  const timer = setTimeout(() => ac.abort(), ms);
  return { signal: ac.signal, cancel: () => { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); } };
}

/** ИИ HiMeet: серверный эндпоинт /api/diary/studio-ai (та же модель, что у ИИ ежедневника) */
async function himeetAi(token: string, kind: AiKind, ctx: AiContext, ru: boolean, signal?: AbortSignal): Promise<string> {
  const [wallet, tok] = token.split("|");
  const pair = abortPair(signal, 35_000);
  try {
    const r = await fetch(`${API_URL}/api/diary/studio-ai`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) },
      body: JSON.stringify({ kind, lang: ru ? "ru" : "en", context: ctx }),
      signal: pair.signal,
      cache: "no-store",
    });
    const j = (await r.json().catch(() => null)) as { ok?: boolean; text?: string; error?: string } | null;
    if (!r.ok || !j?.ok || !j.text) throw new Error(j?.error || `http_${r.status}`);
    const text = tidyAiText(j.text);
    if (!text) throw new Error("empty");
    return text;
  } catch (e) {
    throw signal?.aborted ? e : new AiTimeout("himeet");
  } finally { pair.cancel(); }
}

/** Бесплатный ИИ Pollinations: без ключа и регистрации; у бесплатного тарифа лимит ~1 ответ в 45 секунд */
async function pollinationsAi(kind: AiKind, ctx: AiContext, ru: boolean, signal?: AbortSignal): Promise<string> {
  const prompt = `${systemPrompt(ru)}\n\n${aiTask(kind, ctx, ru)}`;
  const url = `https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 4000))}?model=openai&referrer=himeet.online&seed=${Date.now() % 100000}`;
  const pair = abortPair(signal, 30_000);
  try {
    const r = await fetch(url, { signal: pair.signal, cache: "no-store" });
    const raw = await r.text();
    if (!r.ok) throw new Error(`http_${r.status}`);
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("{") || /free limit reached/i.test(trimmed)) throw new Error("limited");
    const text = tidyAiText(trimmed);
    if (!text) throw new Error("empty");
    return text;
  } catch (e) {
    throw signal?.aborted ? e : new AiTimeout("free");
  } finally { pair.cancel(); }
}

/** Свой OpenAI-совместимый ИИ: OpenAI, OpenRouter, Groq, Ollama и т. п. */
async function customAi(s: AiSettings, kind: AiKind, ctx: AiContext, ru: boolean, signal?: AbortSignal): Promise<string> {
  const base = s.baseUrl.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) throw new Error("bad_base_url");
  if (!s.model.trim()) throw new Error("no_model");
  const pair = abortPair(signal, 45_000);
  try {
    const r = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}) },
      body: JSON.stringify({ model: s.model.trim(), temperature: 0.8, max_tokens: 700, messages: [{ role: "system", content: systemPrompt(ru) }, { role: "user", content: aiTask(kind, ctx, ru) }] }),
      signal: pair.signal,
      cache: "no-store",
    });
    if (!r.ok) throw new Error(`http_${r.status}`);
    const j = (await r.json()) as { choices?: { message?: { content?: string } }[] };
    const text = tidyAiText(String(j.choices?.[0]?.message?.content || ""));
    if (!text) throw new Error("empty");
    return text;
  } catch (e) {
    throw signal?.aborted ? e : new AiTimeout("custom");
  } finally { pair.cancel(); }
}

export type AiOptions = { ru: boolean; token?: string; signal?: AbortSignal; settings?: AiSettings };

/** Контекст ролика для ИИ: берём то, что уже есть в проекте */
export function contextOf(p: { title: string; caption: string; aspect: string; duration: number }): AiContext {
  return {
    title: p.title,
    caption: p.caption,
    duration: p.duration,
    aspect: p.aspect,
    platforms: p.aspect === "16:9" ? ["youtube"] : ["youtube", "tiktok", "instagram", "telegram", "vk", "himeet"],
  };
}

/**
 * Главная функция: возвращает готовый текст и источник, которым он получен.
 * Никогда не бросает из-за сети или занятого лимита — в крайнем случае отвечает офлайн-помощник с пометкой note.
 */
export async function generateAi(kind: AiKind, ctx: AiContext, opt: AiOptions): Promise<AiResult> {
  const s = opt.settings ?? loadAiSettings();
  const { ru, signal } = opt;

  if (s.provider === "local") return { text: localAi(kind, ctx, ru), via: "local" };

  if (s.provider === "custom") {
    try {
      return { text: await customAi(s, kind, ctx, ru, signal), via: "custom" };
    } catch (e) {
      if (signal?.aborted) throw e;
      return { text: localAi(kind, ctx, ru), via: "local", note: ru ? "Подключённый ИИ не ответил — сработал офлайн-помощник. Проверьте адрес, модель и ключ во вкладке «ИИ»." : "Your connected AI did not answer — the offline helper stepped in. Check the URL, model and key in the AI tab." };
    }
  }

  // бесплатный режим: ИИ HiMeet → Pollinations → офлайн-помощник
  if (opt.token) {
    try { return { text: await himeetAi(opt.token, kind, ctx, ru, signal), via: "himeet" }; }
    catch (e) { if (signal?.aborted) throw e; }
  }
  try { return { text: await pollinationsAi(kind, ctx, ru, signal), via: "free" }; }
  catch (e) { if (signal?.aborted) throw e; }

  return { text: localAi(kind, ctx, ru), via: "local", note: ru ? "Бесплатный ИИ сейчас занят или недоступен — текст собран офлайн-помощником. Попробуйте ещё раз через минуту." : "The free AI is busy or unavailable right now — the offline helper wrote the text. Try again in a minute." };
}

/** Проверка подключённого ИИ: короткий тестовый запрос */
export async function testAiConnection(s: AiSettings, ru: boolean, signal?: AbortSignal): Promise<{ ok: true } | { ok: false; error: string }> {
  const ctx: AiContext = { title: ru ? "Проверка связи" : "Connection test", caption: "", duration: 15, aspect: "9:16", platforms: [] };
  try {
    if (s.provider === "custom") {
      if (!/^https?:\/\//i.test(s.baseUrl.trim())) return { ok: false, error: ru ? "Адрес API должен начинаться с https://" : "The API URL must start with https://" };
      if (!s.model.trim()) return { ok: false, error: ru ? "Укажите название модели." : "Enter a model name." };
      await customAi(s, "hook", ctx, ru, signal);
      return { ok: true };
    }
    if (s.provider === "local") return { ok: true };
    await pollinationsAi("hook", ctx, ru, signal);
    return { ok: true };
  } catch (e) {
    if (signal?.aborted) return { ok: false, error: ru ? "Проверка отменена." : "Test cancelled." };
    const msg = (e as Error).message;
    return { ok: false, error: s.provider === "custom" ? (ru ? `ИИ не ответил (${msg}). Проверьте адрес, модель и ключ.` : `The AI did not answer (${msg}). Check the URL, model and key.`) : (ru ? "Бесплатный ИИ сейчас занят (лимит примерно раз в 45 секунд). Попробуйте чуть позже — офлайн-помощник работает всегда." : "The free AI is busy (limit about once every 45 seconds). Try again later — the offline helper always works.") };
  }
}
