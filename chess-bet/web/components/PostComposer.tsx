"use client";
import { useRef, useState } from "react";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { errText, publish, type SPost, type SUser } from "@/lib/social";
import { uploadVideoBlob, VIDEO_MAX } from "@/lib/attach";
import { videoEmbed } from "@/lib/cposts";
import Avatar from "./Avatar";

const MAX_CHARS = 500;
const MAX_MEDIA = 4; // сервер хранит у поста ленты до 4 вложений: фото + одно видео
const MAX_PHOTOS = 4;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/webm"];
const LINK_RE = /^https:\/\/[^\s"'<>]{4,300}$/;

/** Сжимает фото в браузере: до 1600 px по длинной стороне, JPEG. Заодно убирает метаданные (геопозицию и т. п.) */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("bad_image");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const toBlob = (q: number) => new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
  let b = await toBlob(0.82);
  if (b && b.size > 1_800_000) b = await toBlob(0.6);
  if (!b || b.size > 2_000_000) throw new Error("too_big");
  return b;
}

/** Сжимает и загружает фото на сервер, возвращает путь вида /media/... (нужен вход) */
export async function uploadImage(token: string, file: File): Promise<string> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("bad_image");
  if (file.size > 20_000_000) throw new Error("too_big");
  const blob = await shrink(file).catch((e) => { throw new Error((e as Error)?.message === "too_big" ? "too_big" : "bad_image"); });
  const [wallet, tok] = token.split("|");
  const r = await fetch(`${API_URL}/api/upload`, { method: "POST", headers: { "content-type": "application/octet-stream", ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}) }, body: blob });
  const j = (await r.json()) as { ok: boolean; path?: string; error?: string };
  if (!j.ok || !j.path) throw new Error(j.error || "error");
  return j.path;
}

/** Ссылка к посту: без схемы дописываем https://, http:// поднимаем до https (сервер принимает только https) */
export function normLink(v: string): string {
  const x = v.trim();
  if (!x) return "";
  if (/^https:\/\//i.test(x)) return x;
  if (/^http:\/\//i.test(x)) return "https://" + x.slice(7);
  if (/^[a-z][a-z0-9+.-]*:/i.test(x)) return x; // другой протокол — сервер отклонит
  return "https://" + x;
}

type Item = { id: number; preview: string; path: string };
let seq = 0;

/** Окно «Post»: текст, фото, видео файлом (MP4/WebM до 40 МБ) или ссылкой (YouTube, Vimeo, RuTube и др.), ссылка. Публикация в ленту профиля и подписчикам */
export default function PostComposer({ me, token, signIn, onPosted, onClose }: {
  me: SUser | null; token: string; signIn: () => Promise<string>; onPosted: (p: SPost) => void; onClose?: () => void;
}) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [text, setText] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [video, setVideo] = useState<Item | null>(null);
  const [link, setLink] = useState("");
  const [up, setUp] = useState(0);
  const [vup, setVup] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const vfile = useRef<HTMLInputElement>(null);
  const say = (e: unknown) => {
    const m = (e as Error)?.message;
    toast(
      m === "too_big" ? (ru ? "Файл слишком большой: фото до 2 МБ, видео до 40 МБ" : "The file is too large: photos up to 2 MB, videos up to 40 MB")
        : m === "bad_image" ? (ru ? "Нужна картинка JPG, PNG или WebP" : "Use a JPG, PNG or WebP image")
          : m === "bad_video" ? (ru ? "Нужен ролик MP4 или WebM" : "Use an MP4 or WebM video")
            : m === "slow_down" ? (ru ? "Слишком часто. Подождите немного" : "Too many uploads. Please wait a little")
              : errText(e, ru), "err");
  };

  // Видео занимает одно из четырёх мест вложений, поэтому с роликом фото — не больше трёх
  const maxPhotos = Math.min(MAX_PHOTOS, video ? MAX_MEDIA - 1 : MAX_PHOTOS);
  const pick = async (list: FileList | null) => {
    if (!list || !list.length) return;
    let t = token;
    try { if (!t) t = await signIn(); } catch (e) { say(e); return; }
    for (const f of Array.from(list).slice(0, maxPhotos - items.length)) {
      setUp((n) => n + 1);
      try {
        const path = await uploadImage(t, f);
        setItems((a) => (a.length < maxPhotos ? [...a, { id: ++seq, preview: URL.createObjectURL(f), path }] : a));
      } catch (e) { say(e); }
      finally { setUp((n) => n - 1); }
    }
    if (file.current) file.current.value = "";
  };
  const drop = (id: number) => setItems((a) => { const x = a.find((i) => i.id === id); if (x) URL.revokeObjectURL(x.preview); return a.filter((i) => i.id !== id); });

  const pickVideo = async (list: FileList | null) => {
    const f = list?.[0];
    if (vfile.current) vfile.current.value = "";
    if (!f) return;
    if (!VIDEO_TYPES.includes(f.type) && !/\.(mp4|webm)$/i.test(f.name)) { say(new Error("bad_video")); return; }
    if (f.size > VIDEO_MAX) {
      toast(ru ? "Видео больше 40 МБ: сожмите его или загрузите на YouTube и вставьте ссылку" : "The video is over 40 MB: compress it or upload it to YouTube and paste the link", "err");
      return;
    }
    let t = token;
    try { if (!t) t = await signIn(); } catch (e) { say(e); return; }
    setVup(true);
    try {
      const { path } = await uploadVideoBlob(t, f);
      const preview = URL.createObjectURL(f);
      setVideo((v) => { if (v) URL.revokeObjectURL(v.preview); return { id: ++seq, preview, path }; });
    } catch (e) { say(e); }
    finally { setVup(false); }
  };
  const dropVideo = () => setVideo((v) => { if (v) URL.revokeObjectURL(v.preview); return null; });

  const send = async () => {
    const outLink = normLink(link);
    if (outLink && !LINK_RE.test(outLink)) {
      toast(ru ? "Ссылка должна начинаться с https:// и быть без пробелов" : "The link must start with https:// and contain no spaces", "err");
      return;
    }
    setBusy(true);
    try {
      const t = token || (await signIn());
      const p = await publish(t, text.trim(), [...items.map((i) => i.path), ...(video ? [video.path] : [])], outLink);
      items.forEach((i) => URL.revokeObjectURL(i.preview));
      if (video) URL.revokeObjectURL(video.preview);
      setText(""); setItems([]); setVideo(null); setLink("");
      toast(ru ? "Опубликовано" : "Posted", "ok");
      onPosted(p);
      onClose?.();
    } catch (e) { say(e); }
    finally { setBusy(false); }
  };

  const left = MAX_CHARS - text.length;
  const embed = videoEmbed(normLink(link));
  const empty = !text.trim() && items.length === 0 && !video && !normLink(link);
  return (
    <section className="hm-post-composer card space-y-3" style={{ border: "1px solid rgba(118,82,214,.3)" }}>
      <div className="hm-post-composer-main flex gap-3">
        <Avatar name={me?.name || "?"} src={me?.avatar} />
        <textarea
          value={text} onChange={(e) => setText(e.target.value.slice(0, MAX_CHARS))} rows={3} maxLength={MAX_CHARS}
          placeholder={ru ? "Что нового? Партия, NFT, идея…" : "What's happening? A game, an NFT, an idea…"}
          className="w-full bg-transparent outline-none resize-y text-base" aria-label={ru ? "Текст поста" : "Post text"}
        />
      </div>
      {(items.length > 0 || up > 0 || video || vup || embed) && (
        <div className="hm-post-composer-preview grid grid-cols-2 gap-2">
          {items.map((i) => (
            <div key={i.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.preview} alt="" className="w-full h-40 object-cover rounded-xl" />
              <button type="button" onClick={() => drop(i.id)} aria-label={ru ? "Убрать фото" : "Remove photo"} className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/70 text-white text-sm">✕</button>
            </div>
          ))}
          {video && (
            <div className="relative col-span-2">
              <video src={video.preview} controls playsInline preload="metadata" className="hm-post-composer-video w-full max-h-64 rounded-xl bg-black" />
              <button type="button" onClick={dropVideo} aria-label={ru ? "Убрать видео" : "Remove video"} className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/70 text-white text-sm">✕</button>
            </div>
          )}
          {embed && (
            <div className="relative col-span-2 aspect-video overflow-hidden rounded-xl bg-black">
              <iframe src={embed} title={ru ? "Видео по ссылке" : "Linked video"} loading="lazy" allowFullScreen className="h-full w-full border-0" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
            </div>
          )}
          {up > 0 && <div className="h-40 rounded-xl flex items-center justify-center text-sm opacity-70 border border-dashed">{ru ? "Загрузка фото…" : "Uploading photos…"}</div>}
          {vup && <div className="col-span-2 h-40 rounded-xl flex items-center justify-center text-sm opacity-70 border border-dashed">{ru ? "Загрузка видео…" : "Uploading video…"}</div>}
        </div>
      )}
      <div className="hm-post-composer-link flex items-center gap-2 rounded-xl border border-black/10 dark:border-white/15 px-3 py-1.5">
        <span aria-hidden className="opacity-70">🔗</span>
        <input
          type="url" inputMode="url" value={link} maxLength={300} onChange={(e) => setLink(e.target.value)}
          placeholder={ru ? "Ссылка на видео или статью (https://…)" : "A video or article link (https://…)"}
          className="w-full bg-transparent outline-none text-sm" aria-label={ru ? "Ссылка к посту" : "Link in the post"}
        />
        {link && <button type="button" onClick={() => setLink("")} aria-label={ru ? "Убрать ссылку" : "Remove link"} className="opacity-60 text-sm">✕</button>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={file} type="file" accept={OK_TYPES.join(",")} multiple hidden onChange={(e) => pick(e.target.files)} />
        <input ref={vfile} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => pickVideo(e.target.files)} />
        <button type="button" className="btn btn-ghost !py-2" disabled={items.length + up >= maxPhotos} onClick={() => file.current?.click()}>🖼 {ru ? "Фото" : "Photo"}</button>
        <button type="button" className="btn btn-ghost !py-2" disabled={!!video || vup || items.length >= MAX_MEDIA} onClick={() => vfile.current?.click()}>🎬 {vup ? (ru ? "Загрузка…" : "Uploading…") : ru ? "Видео" : "Video"}</button>
        <span className="ml-auto text-xs" style={{ color: left < 40 ? "#e0245e" : undefined, opacity: left < 40 ? 1 : 0.6 }}>{left}</span>
        {onClose && <button type="button" className="btn btn-ghost !py-2" onClick={onClose}>{ru ? "Отмена" : "Cancel"}</button>}
        <button type="button" className="btn btn-primary !py-2" disabled={busy || up > 0 || vup || empty} onClick={send}>
          {busy ? "…" : token ? "Post" : ru ? "Войти и опубликовать" : "Sign in & post"}
        </button>
      </div>
    </section>
  );
}
