"use client";
// Вложения (фото и PDF): загрузка на сервер и служебная строка в тексте вида [file:<имя>:<КБ>]
import { API_URL } from "./config";
import { errText } from "./social";

export const FILE_MAX = 5 * 1024 * 1024;
export const GUEST_FILE_MAX = 2 * 1024 * 1024; // гость без регистрации: только фото до 2 МБ
const FILE_RE = /^\[file:([a-f0-9]{20}\.(?:jpg|png|webp|pdf)):(\d{1,5})\]$/;
const FILE_ANY = /\[file:[a-f0-9]{20}\.(?:jpg|png|webp|pdf):\d{1,5}\]/g;

export type Attach = { path: string; kb: number; image: boolean };

/** Служебная строка для сообщения или письма */
export const encodeFile = (path: string, bytes: number) => `[file:${path.replace(/^\/media\//, "")}:${Math.max(1, Math.min(99999, Math.round(bytes / 1024)))}]`;

/** Если текст целиком является вложением, возвращает его описание, иначе null */
export function parseFile(text: string): Attach | null {
  const m = FILE_RE.exec(text.trim());
  return m ? { path: `/media/${m[1]}`, kb: Number(m[2]), image: !m[1].endsWith(".pdf") } : null;
}

/** Делит текст письма на обычный текст и вложения */
export function splitFiles(body: string): { text: string; files: Attach[] } {
  const files: Attach[] = [];
  const text = body.replace(FILE_ANY, (s) => { const a = parseFile(s); if (a) files.push(a); return ""; }).trim();
  return { text, files };
}

/** Для короткого превью: служебные строки заменяются значком скрепки */
export const stripFiles = (s: string) => s.replace(/\[file:[^\]]*\]?/g, "📎").replace(/\s+/g, " ").trim();

/** Фото с телефона уменьшаем до 1600 px, чтобы влезло в 5 МБ и быстро грузилось */
async function shrink(f: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    if (k === 1 && f.size <= 1.5 * 1024 * 1024) { bmp.close(); return f; }
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d");
    if (!g) { bmp.close(); return f; }
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return b && b.size < f.size ? b : f;
  } catch { return f; }
}

/** Загружает фото или PDF (нужен вход; гость с токеном guest:<id> может только фото), возвращает путь /media/... и размер */
export async function uploadFile(token: string, file: File): Promise<{ path: string; bytes: number }> {
  const guest = token.startsWith("guest:");
  const isImg = /^image\/(jpeg|png|webp)$/.test(file.type);
  const okType = isImg || (!guest && (file.type === "application/pdf" || /\.pdf$/i.test(file.name)));
  if (!okType) throw new Error("bad_type");
  const blob = await shrink(file);
  if (blob.size > (guest ? GUEST_FILE_MAX : FILE_MAX)) throw new Error("too_big");
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}${guest ? "/api/guest/upload-file" : "/api/upload-file"}`, {
    method: "POST",
    headers: guest
      ? { "content-type": "application/octet-stream", "x-guest": token.slice(6) }
      : { "content-type": "application/octet-stream", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) },
    body: blob,
  });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; path?: string; error?: string };
  if (!j.ok || !j.path) throw new Error(j.error || "error");
  return { path: j.path, bytes: blob.size };
}

export const VIDEO_MAX = 40 * 1024 * 1024;

/** Загружает готовый ролик из «Блогер-студии» (mp4 или webm, до 40 МБ), возвращает путь /media/... (нужен вход) */
export async function uploadVideoBlob(token: string, blob: Blob): Promise<{ path: string; bytes: number }> {
  if (blob.size > VIDEO_MAX) throw new Error("too_big");
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}/api/upload-video`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) },
    body: blob,
  });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; path?: string; error?: string };
  if (!j.ok || !j.path) throw new Error(j.error || "error");
  return { path: j.path, bytes: blob.size };
}

export const AUDIO_MAX = 32 * 1024 * 1024;

/** Загружает готовое аудио из «Блогер-студии» (webm/ogg/m4a/mp3/wav, до 32 МБ), возвращает путь /media/... (нужен вход) */
export async function uploadAudioBlob(token: string, blob: Blob): Promise<{ path: string; bytes: number }> {
  if (blob.size > AUDIO_MAX) throw new Error("too_big");
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}/api/upload-audio`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) },
    body: blob,
  });
  const j = (await r.json().catch(() => ({}))) as { ok?: boolean; path?: string; error?: string };
  if (!j.ok || !j.path) throw new Error(j.error || "error");
  return { path: j.path, bytes: blob.size };
}

export function fileErr(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message;
  if (m === "bad_type" || m === "bad_file") return ru ? "Можно прикрепить фото (JPG, PNG, WebP) или PDF" : "You can attach a photo (JPG, PNG, WebP) or a PDF";
  if (m === "too_big") return ru ? "Файл слишком большой (фото для гостя до 2 МБ, файлы до 5 МБ)" : "The file is too large (guest photos up to 2 MB, files up to 5 MB)";
  if (m === "slow_down") return ru ? "Слишком много файлов. Подождите немного или войдите в аккаунт" : "Too many files. Please wait a little or sign in";
  return errText(e, ru);
}
