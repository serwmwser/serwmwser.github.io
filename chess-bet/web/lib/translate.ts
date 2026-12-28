"use client";
// Перевод сообщений чата на язык сайта (сервер: server/src/translate.ts).
import { API_URL } from "./config";

const memo = new Map<string, { text: string; same: boolean }>();

/** Двухбуквенный код языка сайта для перевода; неизвестный язык — английский */
export const targetLang = (lang: string) => (lang || "en").toLowerCase().slice(0, 2);

/** Ключ гостя для публичного перевода описаний (отдельный от ключа автоперевода страниц). */
function publicId(): string {
  try {
    let v = localStorage.getItem("hm_tgid");
    if (!v || !/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
      const rnd = typeof crypto !== "undefined" && crypto.getRandomValues
        ? Array.from(crypto.getRandomValues(new Uint8Array(12))).map((b) => b.toString(16).padStart(2, "0")).join("")
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
      v = "tg_" + rnd;
      localStorage.setItem("hm_tgid", v);
    }
    return v;
  } catch {
    return "tg_tmp" + Math.random().toString(36).slice(2, 12);
  }
}

/** Переводит текст на язык `to`. Результат запоминается на время работы страницы */
export async function translateText(token: string, text: string, to: string): Promise<{ text: string; same: boolean }> {
  const key = `${to}\n${text}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}/api/translate`, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) },
    body: JSON.stringify({ text, to }),
  });
  const j = (await r.json()) as { ok: boolean; error?: string; text?: string; same?: boolean };
  if (!j.ok || typeof j.text !== "string") throw new Error(j.error || "error");
  const out = { text: j.text, same: !!j.same };
  if (memo.size > 300) memo.clear();
  memo.set(key, out);
  return out;
}

/** Длинный текст (письмо, описание, запись) режем на части до 900 символов: сервер принимает не больше 1000 за запрос */
function parts(text: string, n = 900): string[] {
  const out: string[] = [];
  let cur = "";
  for (const line of text.split("\n")) {
    let l = line;
    while (l.length > n) { if (cur) { out.push(cur); cur = ""; } out.push(l.slice(0, n)); l = l.slice(n); }
    if ((cur ? cur + "\n" : "").length + l.length > n && cur) { out.push(cur); cur = ""; }
    cur = cur ? cur + "\n" + l : l;
  }
  if (cur) out.push(cur);
  return out;
}

/** Перевод любого по длине текста: короткий уходит одним запросом, длинный — по частям по очереди */
export async function translateLong(token: string, text: string, to: string): Promise<{ text: string; same: boolean }> {
  const chunks = parts(text);
  if (chunks.length <= 1) return translateText(token, text, to);
  const res: string[] = [];
  let same = true;
  for (const p of chunks) {
    if (!p.trim()) { res.push(p); continue; }
    const r = await translateText(token, p, to);
    res.push(r.text);
    if (!r.same) same = false;
  }
  return { text: res.join("\n"), same };
}

/** Публичный перевод описаний (без входа) через /api/page-translate; лимит считается по браузеру. */
async function translatePublicChunk(text: string, to: string): Promise<{ text: string; same: boolean }> {
  const key = `${to}\n${text}`;
  const hit = memo.get(key);
  if (hit) return hit;
  const r = await fetch(`${API_URL}/api/page-translate`, {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, to, g: publicId() }),
  });
  const j = (await r.json()) as { ok: boolean; error?: string; text?: string; same?: boolean };
  if (!j.ok || typeof j.text !== "string") throw new Error(j.error || "error");
  const out = { text: j.text, same: !!j.same };
  if (memo.size > 300) memo.clear();
  memo.set(key, out);
  return out;
}

/** Перевод любого по длине текста без входа: короткий одним запросом, длинный — по частям. */
export async function translateLongPublic(text: string, to: string): Promise<{ text: string; same: boolean }> {
  const chunks = parts(text);
  if (chunks.length <= 1) return translatePublicChunk(text, to);
  const res: string[] = [];
  let same = true;
  for (const p of chunks) {
    if (!p.trim()) { res.push(p); continue; }
    const r = await translatePublicChunk(p, to);
    res.push(r.text);
    if (!r.same) same = false;
  }
  return { text: res.join("\n"), same };
}

/** Понятный текст ошибки перевода (ru/en) */
export function translateError(code: string, ru: boolean): string {
  const m: Record<string, [string, string]> = {
    auth: ["Войдите на сайт", "Please sign in"],
    slow_down: ["Слишком много переводов, попробуйте позже", "Too many translations, try again later"],
    unavailable: ["Переводчик сейчас недоступен или исчерпал лимит. Попробуйте позже", "The translator is unavailable or over its limit. Try again later"],
    lang: ["Этот язык пока не поддерживается", "This language is not supported yet"],
    empty: ["Нечего переводить", "Nothing to translate"],
  };
  const x = m[code];
  return x ? (ru ? x[0] : x[1]) : ru ? "Не удалось перевести" : "Could not translate";
}
