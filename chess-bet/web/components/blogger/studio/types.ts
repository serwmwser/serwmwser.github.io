// Модель ролика «Блогер-студии». Один проект = одна запись в IndexedDB (db.ts): исходник, обрезка, титры, картинки, озвучка, обложка.

export type Aspect = "9:16" | "1:1" | "16:9";

export const ASPECTS: { id: Aspect; w: number; h: number; ru: string; en: string }[] = [
  { id: "9:16", w: 720, h: 1280, ru: "9:16 — Shorts, Reels, TikTok", en: "9:16 — Shorts, Reels, TikTok" },
  { id: "1:1", w: 720, h: 720, ru: "1:1 — квадрат", en: "1:1 — square" },
  { id: "16:9", w: 1280, h: 720, ru: "16:9 — YouTube", en: "16:9 — YouTube" },
];

export const MAX_CLIP = 60; // секунд: длиннее ролик студия не делает

export type TextOverlay = {
  id: string; text: string;
  start: number; end: number; // секунды от начала обрезанного ролика
  x: number; y: number; // центр, доля ширины/высоты кадра (0…1)
  size: number; // высота шрифта, доля высоты кадра
  color: string; bg: string; // bg: "none" или цвет подложки
};

export type ImageOverlay = {
  id: string; blob: Blob; name: string;
  start: number; end: number;
  x: number; y: number; // центр, доля кадра
  width: number; // ширина картинки, доля ширины кадра
};

export type VoiceTrack = { blob: Blob; mime: string; start: number; duration: number; volume: number };

export type SourceVideo = { blob: Blob; name: string; duration: number; width: number; height: number };

export type PublishedInfo = { community: string; communityName: string; postId: number; video: string; at: number };

export type VideoProject = {
  v: 1;
  id: string; title: string; createdAt: number; updatedAt: number;
  source: SourceVideo | null;
  trimStart: number; trimEnd: number; // секунды исходника, trimEnd - trimStart <= MAX_CLIP
  aspect: Aspect;
  fit: "cover" | "contain";
  videoVolume: number; // 0…1
  texts: TextOverlay[];
  images: ImageOverlay[];
  voice: VoiceTrack | null;
  cover: Blob | null;
  caption: string;
  published: PublishedInfo | null;
};

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function newProject(): VideoProject {
  const now = Date.now();
  return {
    v: 1, id: newId(), title: "", createdAt: now, updatedAt: now,
    source: null, trimStart: 0, trimEnd: MAX_CLIP, aspect: "9:16", fit: "cover", videoVolume: 1,
    texts: [], images: [], voice: null, cover: null, caption: "", published: null,
  };
}

/** Длительность обрезанного ролика (сек) */
export const clipLength = (p: VideoProject) => Math.max(0, Math.min(MAX_CLIP, p.trimEnd - p.trimStart));

/** Ставит исходник в проект и подрезает до 60 секунд */
export function withSource(p: VideoProject, src: SourceVideo): VideoProject {
  return { ...p, source: src, trimStart: 0, trimEnd: Math.min(MAX_CLIP, src.duration), texts: [], images: [], voice: null, updatedAt: Date.now() };
}

export const overlayId = () => "o" + Math.random().toString(36).slice(2, 9);
