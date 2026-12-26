"use client";
// Посты сообщества. Сервер: server/src/cposts.ts (маршруты /api/cposts/*). В общей ленте HiMeet писать может любой вошедший, в остальных сообществах — владелец, администратор и участники.
import { API_URL } from "./config";

export const CPOST_MAX_TEXT = 1500;
export const CPOST_MAX_PHOTOS = 3;

export type CPost = {
  id: number; community: string; text: string; photos: string[]; video: string; thumb: string; link: string; created: number; edited: boolean;
  author?: { name: string; avatar: string }; likes?: number; comments?: number; liked?: boolean; mine?: boolean; canEdit?: boolean;
};
export type CComment = { id: number; name: string; avatar: string; text: string; created: number; mine: boolean; canDelete: boolean };
export type CPostList = { items: CPost[]; manage: boolean; canPost?: boolean; locked: boolean; more: boolean };
export type CPostInput = { id?: number; community: string; text: string; photos: string[]; video: string; link: string; thumb?: string };

async function call<T>(path: string, token: string, post?: unknown): Promise<T> {
  const [wallet, tok] = (token || "").split("|");
  let r: Response;
  try {
    r = await fetch(`${API_URL}${path}`, {
      method: post !== undefined ? "POST" : "GET",
      cache: "no-store",
      headers: {
        ...(post !== undefined ? { "content-type": "application/json" } : {}),
        ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}),
      },
      body: post !== undefined ? JSON.stringify(post) : undefined,
    });
  } catch { throw new Error("network"); }
  const raw = await r.text().catch(() => "");
  let j: { ok?: boolean; error?: string } & T;
  try { j = JSON.parse(raw); } catch { j = {} as { ok?: boolean; error?: string } & T; }
  // Ответ без JSON (например, прокси вернул HTML) — сообщаем код HTTP, а не «error»
  if (!j.ok) throw new Error(j.error || (r.status === 401 ? "auth" : `http_${r.status}`));
  return j;
}

/** Лента постов сообщества, новые сверху; before = id последнего загруженного поста (для «Показать ещё») */
export const listCPosts = (community: string, token = "", before = 0) =>
  call<CPostList & { ok: true }>(`/api/cposts?community=${encodeURIComponent(community)}${before ? `&before=${before}` : ""}`, token);
export const saveCPost = (token: string, d: CPostInput) =>
  call<{ post?: CPost }>("/api/cposts/save", token, d).then((r) => {
    // Старый сервер может ответить ok без поста — не роняем публикацию TypeError-ом
    if (!r.post || typeof r.post.id !== "number") throw new Error("error");
    return r.post;
  });
export const deleteCPost = (token: string, id: number) => call<{ ok: true }>("/api/cposts/delete", token, { id });
export const likeCPost = (token: string, id: number) => call<{ liked: boolean; likes: number }>("/api/cposts/like", token, { id });
export const listCComments = (post: number, token = "", after = 0) =>
  call<{ comments: CComment[]; more: boolean }>(`/api/cposts/comments?post=${post}${after ? `&after=${after}` : ""}`, token);
export const addCComment = (token: string, post: number, text: string) => call<{ comment: CComment; count: number }>("/api/cposts/comment", token, { post, text });
export const deleteCComment = (token: string, id: number) => call<{ count: number }>("/api/cposts/comment_delete", token, { id });

/** Ролик, загруженный файлом из «Блогер-студии» (/api/upload-video → /media/<hash>.mp4|.webmv); остальные значения поля video — встроенные плееры */
export const MEDIA_VIDEO_RE = /^\/media\/[a-f0-9]{20}\.(mp4|webmv)$/;
export const isMediaVideo = (v: string) => MEDIA_VIDEO_RE.test(v || "");
/** Аудио из «Блогер-студии» (/api/upload-audio → /media/<hash>.mp3|.wav|.m4a|.ogg|.webm), хранится в том же поле video */
export const MEDIA_AUDIO_RE = /^\/media\/[a-f0-9]{20}\.(mp3|wav|m4a|ogg|webm)$/;
export const isMediaAudio = (v: string) => MEDIA_AUDIO_RE.test(v || "");

/** Ссылка на видео принимается только с YouTube, Vimeo и RuTube (https) */
export const isVideoLink = (u: string) => /^https:\/\/((www|m)\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|vimeo\.com|player\.vimeo\.com|rutube\.ru)\//i.test(u.trim());

/** Адрес встраиваемого плеера для ссылки на YouTube, Vimeo или RuTube (те же правила, что parseVideo на сервере), иначе null */
export function videoEmbed(u: string): string | null {
  let x: URL;
  try { x = new URL((u || "").trim()); } catch { return null; }
  if (x.protocol !== "https:") return null;
  const h = x.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const seg = x.pathname.split("/").filter(Boolean);
  if (h === "youtu.be" || h === "youtube.com" || h === "youtube-nocookie.com") {
    const id = h === "youtu.be" ? seg[0] || "" : x.pathname === "/watch" ? x.searchParams.get("v") || "" : seg[0] === "shorts" || seg[0] === "embed" || seg[0] === "live" ? seg[1] || "" : "";
    return /^[A-Za-z0-9_-]{6,15}$/.test(id) ? "https://www.youtube-nocookie.com/embed/" + id : null;
  }
  if (h === "vimeo.com" || h === "player.vimeo.com") {
    const v = seg.filter((t) => /^\d{5,12}$/.test(t)).pop();
    return v ? "https://player.vimeo.com/video/" + v : null;
  }
  if (h === "rutube.ru") {
    const v = seg.find((t) => /^[a-f0-9]{32}$/i.test(t));
    return v ? "https://rutube.ru/play/embed/" + v : null;
  }
  return null;
}

const ERRORS: Record<string, [string, string]> = {
  auth: ["Войдите в аккаунт", "Please sign in"],
  forbidden: ["Писать могут участники сообщества (а в общей ленте HiMeet — любой вошедший)", "Only community members can post here (anyone signed in can post to the main HiMeet feed)"],
  not_found: ["Не найдено", "Not found"],
  empty: ["Добавьте текст, фото, видео или ссылку", "Add text, a photo, a video or a link"],
  bad_photos: ["Фото: не больше 3, загруженные или по ссылке https", "Photos: up to 3, uploaded or an https link"],
  bad_video: ["Видео: ссылка на YouTube, Vimeo или RuTube (https) либо файл из студии", "Video: a YouTube, Vimeo or RuTube link (https), or a file from the studio"],
  bad_audio: ["Сервер не принял аудиофайл. Пересоберите его.", "The server rejected the audio file. Render it again."],
  bad_link: ["Ссылка должна начинаться с https://", "The link must start with https://"],
  slow_down: ["Слишком часто. Подождите немного", "Too many posts. Please wait a little"],
  too_many_links: ["В комментарии не больше двух ссылок", "At most two links in a comment"],
  too_big: ["Слишком большой пост", "The post is too large"],
  bad_file: ["Сервер не принял фото: нужен JPG, PNG или WebP. Сохраните фото в JPG и повторите.", "The server rejected the photo: JPG, PNG or WebP needed. Save it as JPG and try again."],
  bad_type: ["Фото не принято: нужен JPG, PNG или WebP.", "The photo was rejected: use JPG, PNG or WebP."],
  bad_json: ["Сервер HiMeet не принял запрос или файл. Обновите страницу и повторите.", "The HiMeet server could not read the request or the file. Reload the page and try again."],
  network: ["Нет связи с сервером HiMeet. Проверьте интернет и попробуйте ещё раз.", "Cannot reach the HiMeet server. Check your connection and try again."],
  server: ["Сервер HiMeet временно не смог сохранить публикацию. Попробуйте ещё раз через минуту.", "The HiMeet server could not save the post right now. Try again in a minute."],
  expired: ["Сессия истекла — войдите в HiMeet заново.", "Your session expired — sign in to HiMeet again."],
  banned: ["Аккаунт заблокирован.", "The account is blocked."],
};
/** Код ошибки, который не жалко показать человеку: короткий ASCII-код сервера или http_500 */
const safeCode = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  return /^[a-z0-9_]{1,40}$|^http_\d{3}$/.test(m) && m !== "error" ? m : "";
};
export const cpostError = (e: unknown, ru: boolean) => {
  const m = e instanceof Error ? e.message : "";
  const key = ERRORS[m] ? m : m === "error" ? "server" : /^http_5\d\d$/.test(m) ? "server" : m === "http_413" ? "too_big" : "";
  const t = ERRORS[key];
  if (t) return ru ? t[0] : t[1];
  const c = safeCode(e);
  return ru ? `Не получилось. Попробуйте ещё раз.${c ? ` (код: ${c})` : ""}` : `Something went wrong. Please try again.${c ? ` (code: ${c})` : ""}`;
};
