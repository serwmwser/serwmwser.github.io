"use client";
// Состояние «Панели управления блогера»: контент-план в localStorage, медиа в памяти вкладки,
// реальная публикация — в общую ленту HiMeet через те же ручки, что и «Блогер-студия».

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { AUDIO_MAX, uploadAudioBlob, uploadFile, uploadVideoBlob } from "@/lib/attach";
import { cpostError, saveCPost } from "@/lib/cposts";
import { MAIN_SLUG, communityUrl } from "@/lib/communities";
import { audioDuration, fmtTime, isAudioFile, isVideoFile, loadVideoMeta } from "../studio/meta";
import { computeAnalytics, emptyDraft, loadDash, mockPosts, resetDash, saveDash } from "./mock";
import { MEDIA_MAX_BYTES, VIDEO_MAX_SECONDS, fmtBytes, fmtWhen, type Analytics, type DashPost, type Draft, type MediaAsset } from "./types";

const IMAGE_RE = /^image\/(jpeg|png|webp)$/;

type Dash = {
  ready: boolean;
  saveError: string;
  posts: DashPost[];
  assets: MediaAsset[];
  draft: Draft;
  analytics: Analytics;
  filesBusy: boolean;
  filesError: string;
  publishing: boolean;
  actionError: string;
  clearActionError: () => void;
  setDraft: (p: Partial<Draft>) => void;
  addFiles: (files: File[]) => Promise<void>;
  removeAsset: (id: string) => void;
  scheduleDraft: (at: number) => boolean;
  reschedule: (id: string, at: number) => void;
  movePost: (id: string, days: number) => void;
  removePost: (id: string) => void;
  publishNow: () => Promise<boolean>;
  resetDemo: () => void;
};

const Ctx = createContext<Dash | null>(null);
export function useDash(): Dash {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDash must be used inside <DashProvider>");
  return v;
}

const newId = () => `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const kindOf = (f: File): MediaAsset["kind"] | null =>
  isVideoFile(f) ? "video" : IMAGE_RE.test(f.type || "") ? "image" : isAudioFile(f) ? "audio" : null;
const formatOf = (a?: MediaAsset | null) => {
  if (!a) return "текст";
  if (a.kind === "audio") return "аудио";
  const ratio = a.width && a.height ? a.width / a.height : 9 / 16;
  return Math.abs(ratio - 1) < 0.08 ? "1:1" : ratio > 1 ? "16:9" : "9:16";
};
const imageSize = (url: string) => new Promise<{ width: number; height: number }>((resolve) => {
  const img = new Image();
  img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
  img.onerror = () => resolve({ width: 0, height: 0 });
  img.src = url;
});

export function DashProvider({ children }: { children: ReactNode }) {
  const { lang, toast } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";

  const [ready, setReady] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [posts, setPosts] = useState<DashPost[]>([]);
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [draft, setDraftS] = useState<Draft>(emptyDraft);
  const [filesBusy, setFilesBusy] = useState(false);
  const [filesError, setFilesError] = useState("");
  const [publishing, setPublishing] = useState(false);
  const [actionError, setActionError] = useState("");
  const publishingRef = useRef(false);

  // Начальная загрузка: короткая задержка, чтобы был виден скелетон, затем демо-план или сохранённые данные.
  useEffect(() => {
    const t = window.setTimeout(() => {
      const stored = loadDash();
      if (stored && stored.seeded) {
        setPosts(stored.posts);
        setDraftS(stored.draft);
      } else {
        setPosts(mockPosts());
        setDraftS(emptyDraft());
      }
      setReady(true);
    }, 300);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (!saveDash(posts, draft)) setSaveError(ru ? "Браузер не дал сохранить план (хранилище переполнено или закрыто). Изменения останутся до перезагрузки." : "The browser could not save the plan (storage is full or blocked). Changes last until reload.");
  }, [posts, draft, ready, ru]);

  // Object URL медиа освобождаются только при размонтировании панели.
  const assetsRef = useRef<MediaAsset[]>([]);
  assetsRef.current = assets;
  useEffect(() => () => { for (const a of assetsRef.current) URL.revokeObjectURL(a.url); }, []);

  const setDraft = useCallback((p: Partial<Draft>) => setDraftS((d) => ({ ...d, ...p })), []);

  const addFiles = useCallback(async (files: File[]) => {
    if (!files.length) return;
    setFilesError("");
    setFilesBusy(true);
    const added: MediaAsset[] = [];
    const errors: string[] = [];
    for (const f of files) {
      const kind = kindOf(f);
      const label = `«${f.name}»`;
      if (!kind) { errors.push(ru ? `${label}: формат не поддерживается. Подойдут видео (MP4, WebM, MOV), фото (JPG, PNG, WebP) и аудио.` : `${label}: unsupported format. Use video (MP4, WebM, MOV), photo (JPG, PNG, WebP) or audio.`); continue; }
      if (f.size > MEDIA_MAX_BYTES) { errors.push(ru ? `${label} весит ${fmtBytes(f.size)} — больше лимита ${fmtBytes(MEDIA_MAX_BYTES)}. Сожмите файл и попробуйте снова.` : `${label} is ${fmtBytes(f.size)}, above the ${fmtBytes(MEDIA_MAX_BYTES)} limit. Compress it and try again.`); continue; }
      const url = URL.createObjectURL(f);
      try {
        if (kind === "video") {
          const m = await loadVideoMeta(f);
          if (m.duration > VIDEO_MAX_SECONDS + 0.5) {
            URL.revokeObjectURL(url);
            errors.push(ru ? `${label}: ${fmtTime(m.duration)} — длиннее ${VIDEO_MAX_SECONDS} секунд. Обрежьте видео в «Блогер-студии».` : `${label}: ${fmtTime(m.duration)} is longer than ${VIDEO_MAX_SECONDS} seconds. Trim it in Blogger Studio.`);
            continue;
          }
          added.push({ id: newId(), kind, name: f.name, size: f.size, mime: f.type || "video/mp4", url, file: f, duration: m.duration, width: m.width, height: m.height });
        } else if (kind === "audio") {
          const d = await audioDuration(f);
          if (d > VIDEO_MAX_SECONDS + 0.5) {
            URL.revokeObjectURL(url);
            errors.push(ru ? `${label}: ${fmtTime(d)} — длиннее ${VIDEO_MAX_SECONDS} секунд.` : `${label}: ${fmtTime(d)} is longer than ${VIDEO_MAX_SECONDS} seconds.`);
            continue;
          }
          added.push({ id: newId(), kind, name: f.name, size: f.size, mime: f.type || "audio/mpeg", url, file: f, duration: d, width: 0, height: 0 });
        } else {
          const { width, height } = await imageSize(url);
          added.push({ id: newId(), kind, name: f.name, size: f.size, mime: f.type, url, file: f, duration: 0, width, height });
        }
      } catch {
        URL.revokeObjectURL(url);
        errors.push(ru ? `${label}: не удалось прочитать файл — возможно, он повреждён.` : `${label}: could not read the file — it may be damaged.`);
      }
    }
    setFilesBusy(false);
    if (added.length) {
      setAssets((list) => [...added, ...list]);
      setDraftS((d) => ({ ...d, assetId: d.assetId && assetsRef.current.some((a) => a.id === d.assetId) ? d.assetId : added[0].id }));
      if (!errors.length) toast(ru ? (added.length === 1 ? "Файл добавлен в медиатеку" : `Файлов добавлено: ${added.length}`) : `${ru ? "Добавлено" : "Added"}: ${added.length}`, "ok");
    }
    if (errors.length) {
      setFilesError(errors.join(" "));
      toast(errors[0], "err");
    }
  }, [ru, toast]);

  const removeAsset = useCallback((id: string) => {
    setAssets((list) => {
      const gone = list.find((a) => a.id === id);
      if (gone) URL.revokeObjectURL(gone.url);
      const next = list.filter((a) => a.id !== id);
      setDraftS((d) => (d.assetId === id ? { ...d, assetId: next[0]?.id || "" } : d));
      return next;
    });
  }, []);

  const scheduleDraft = useCallback((at: number) => {
    setActionError("");
    const asset = assets.find((a) => a.id === draft.assetId);
    const title = draft.title.trim() || draft.text.trim().slice(0, 60) || asset?.name || "";
    if (!title) { setActionError(ru ? "Добавьте название, описание или медиафайл — планировать нечего." : "Add a title, description or media file — there is nothing to schedule."); return false; }
    if (!at) { setActionError(ru ? "Выберите дату и время публикации." : "Choose a publish date and time."); return false; }
    if (at < Date.now() - 60_000) { setActionError(ru ? "Это время уже прошло — выберите будущее." : "That time has already passed — pick a future one."); return false; }
    const post: DashPost = {
      id: newId(), title, text: draft.text.trim(), status: "scheduled", at,
      platforms: draft.platforms.length ? draft.platforms : ["himeet"], format: formatOf(asset), views: 0, likes: 0, origin: "user",
    };
    setPosts((list) => [...list, post]);
    setDraftS((d) => ({ ...emptyDraft(), platforms: d.platforms.length ? d.platforms : ["himeet"] }));
    toast(`${ru ? "Запланировано" : "Scheduled"}: ${fmtWhen(at, ru)}`, "ok");
    return true;
  }, [assets, draft, ru, toast]);

  const reschedule = useCallback((id: string, at: number) => {
    if (at < Date.now() - 60_000) { toast(ru ? "Это время уже прошло — выберите будущее." : "That time has already passed — pick a future one.", "err"); return; }
    let wasDraft = false;
    setPosts((list) => list.map((p) => {
      if (p.id !== id) return p;
      if (p.status === "draft") { wasDraft = true; return { ...p, at, status: "scheduled" as const }; }
      return { ...p, at };
    }));
    toast(`${wasDraft ? (ru ? "Запланировано:" : "Scheduled:") : (ru ? "Перенесено на" : "Moved to")} ${fmtWhen(at, ru)}`, "ok");
  }, [ru, toast]);

  const movePost = useCallback((id: string, days: number) => {
    setPosts((list) => list.map((p) => (p.id === id ? { ...p, at: p.at + days * 86400000 } : p)));
  }, []);

  const removePost = useCallback((id: string) => {
    setPosts((list) => list.filter((p) => p.id !== id));
  }, []);

  const publishNow = useCallback(async () => {
    if (publishingRef.current) return false;
    setActionError("");
    const text = draft.text.trim();
    const title = draft.title.trim();
    const asset = assets.find((a) => a.id === draft.assetId);
    if (!text && !title && !asset) { setActionError(ru ? "Добавьте медиафайл или описание — пост не может быть пустым." : "Add a media file or a description — a post cannot be empty."); return false; }
    if (!token) { setActionError(ru ? "Войдите в HiMeet, чтобы публиковать. Черновик останется здесь." : "Sign in to HiMeet to publish. Your draft stays here."); return false; }
    publishingRef.current = true;
    setPublishing(true);
    try {
      let video = "";
      const photos: string[] = [];
      if (asset?.kind === "video") video = (await uploadVideoBlob(token, asset.file)).path;
      else if (asset?.kind === "audio") video = (await uploadAudioBlob(token, asset.file)).path;
      else if (asset?.kind === "image") photos.push((await uploadFile(token, asset.file)).path);
      const postText = (text || title || asset?.name || "").slice(0, 1500);
      const saved = await saveCPost(token, { community: MAIN_SLUG, text: postText, photos, video, link: "" });
      const post: DashPost = {
        id: `u${saved.id}`, title: title || asset?.name || postText.slice(0, 60), text: postText, platforms: draft.platforms.length ? draft.platforms : ["himeet"],
        status: "published", at: Date.now(), format: formatOf(asset), views: 0, likes: 0, origin: "user", link: communityUrl(MAIN_SLUG),
      };
      setPosts((list) => [post, ...list]);
      setDraftS((d) => ({ ...emptyDraft(), platforms: d.platforms.length ? d.platforms : ["himeet"] }));
      if (asset) { setAssets((list) => list.filter((a) => a.id !== asset.id)); URL.revokeObjectURL(asset.url); }
      toast(ru ? "Опубликовано в ленте HiMeet" : "Published to the HiMeet feed", "ok");
      return true;
    } catch (e) {
      const m = (e as Error)?.message || "";
      const tooBig = asset?.kind === "image"
        ? (ru ? "Фото больше 5 МБ даже после сжатия. Уменьшите его." : "The photo is over 5 MB even after compression. Make it smaller.")
        : asset?.kind === "video"
          ? (ru ? `Ролик больше лимита ${fmtBytes(MEDIA_MAX_BYTES)} — сократите его в «Блогер-студии».` : `The video is above the ${fmtBytes(MEDIA_MAX_BYTES)} limit — shorten it in Blogger Studio.`)
          : asset?.kind === "audio"
            ? (ru ? `Аудио больше ${fmtBytes(AUDIO_MAX)} — сократите его в «Блогер-студии».` : `The audio is above ${fmtBytes(AUDIO_MAX)} — shorten it in Blogger Studio.`)
            : (ru ? `Файл больше лимита публикации (${fmtBytes(MEDIA_MAX_BYTES)}). Сожмите его.` : `The file is above the ${fmtBytes(MEDIA_MAX_BYTES)} publish limit. Compress it.`);
      setActionError(
        m === "bad_video" ? (ru ? "Сервер не принял видеофайл. Попробуйте MP4 или WebM." : "The server rejected the video file. Try MP4 or WebM.")
          : m === "too_big" ? tooBig
            : m === "bad_type" ? (ru ? "Фото не принято: нужен JPG, PNG или WebP." : "The photo was rejected: use JPG, PNG or WebP.")
              : cpostError(e, ru),
      );
      return false;
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  }, [assets, draft, ru, toast, token]);

  const resetDemo = useCallback(() => {
    resetDash();
    setPosts(mockPosts());
    setDraftS(emptyDraft());
    setActionError("");
    toast(ru ? "Демо-план восстановлен" : "Demo plan restored", "ok");
  }, [ru, toast]);

  const analytics = useMemo<Analytics>(() => computeAnalytics(posts), [posts]);

  const value = useMemo<Dash>(() => ({
    ready, saveError, posts, assets, draft, analytics, filesBusy, filesError, publishing, actionError,
    clearActionError: () => setActionError(""),
    setDraft, addFiles, removeAsset, scheduleDraft, reschedule, movePost, removePost, publishNow, resetDemo,
  }), [ready, saveError, posts, assets, draft, analytics, filesBusy, filesError, publishing, actionError, setDraft, addFiles, removeAsset, scheduleDraft, reschedule, movePost, removePost, publishNow, resetDemo]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

