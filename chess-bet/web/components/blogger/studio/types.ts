// Модель проекта «Блогер-студии»: исходник, отрезки, звук, титры, картинки, ссылки и публикация.
// Один исходник → несколько отрезков, которые склеиваются в один ролик (до MAX_CLIP секунд).

export type Aspect = "9:16" | "1:1" | "16:9";

export const ASPECTS: { id: Aspect; ru: string; en: string; w: number; h: number }[] = [
  { id: "9:16", ru: "9:16 · Shorts, TikTok, Reels", en: "9:16 · Shorts, TikTok, Reels", w: 720, h: 1280 },
  { id: "1:1", ru: "1:1 · лента", en: "1:1 · feed", w: 720, h: 720 },
  { id: "16:9", ru: "16:9 · YouTube", en: "16:9 · YouTube", w: 1280, h: 720 },
];

export const MAX_CLIP = 60;
export const MAX_CLIPS = 8;
export const MAX_AUDIOS = 6;
export const MAX_LINKS = 3;
export const MAX_TEXTS = 8;
export const MAX_IMAGES = 4;
export const MIN_PART = 0.2; // минимальная длина отрезка или звукового фрагмента, сек

export type SourceVideo = { blob: Blob; name: string; duration: number; width: number; height: number };

/** Отрезок исходника: секунды файла [start, end). Порядок отрезков в массиве = порядок в готовом ролике */
export type Clip = { id: string; start: number; end: number };

export type TextOverlay = { id: string; text: string; start: number; end: number; x: number; y: number; size: number; color: string; bg: string };

export type ImageOverlay = {
  id: string; blob: Blob; name: string; start: number; end: number; x: number; y: number; width: number;
  rotation: number; // градусы, -180…180
  opacity: number; // 0.05…1
  radius: number; // скругление углов, доля ширины 0…0.5
};

/** Плашка-ссылка поверх видео: текст на подложке (в готовое видео ссылка не кликабельна, адрес уходит в описание поста) */
export type LinkOverlay = { id: string; url: string; label: string; start: number; end: number; x: number; y: number; size: number; color: string };

/** Звуковая дорожка: файл + обрезка + место на таймлайне ролика */
export type AudioTrack = {
  id: string; name: string; blob: Blob; mime: string; duration: number;
  trimStart: number; trimEnd: number; // отрезок файла, сек
  start: number; // с какой секунды ролика звучит
  volume: number; // 0…1
  loop: boolean; // повторять фрагмент, пока идёт ролик
};

export type PublishedInfo = {
  community: string; communityName: string; postId: number; video: string; at: number; photo?: boolean;
};

export type VideoProject = {
  v: 2;
  id: string; title: string; createdAt: number; updatedAt: number;
  source: SourceVideo | null;
  clips: Clip[];
  aspect: Aspect;
  fit: "cover" | "contain";
  videoVolume: number;
  texts: TextOverlay[];
  images: ImageOverlay[];
  links: LinkOverlay[];
  audios: AudioTrack[];
  cover: Blob | null;
  caption: string;
  /** ссылка, которую блогер продвигает в этом ролике или фото-посте */
  link: string;
  /** время публикации по расписанию (мс); null — не запланировано */
  scheduledAt: number | null;
  /** фон фото-поста, когда нет видео */
  photoBg: string;
  published: PublishedInfo | null;
};

export const overlayId = () => Math.random().toString(36).slice(2, 10);

export function newProject(now = Date.now()): VideoProject {
  return {
    v: 2, id: `p-${now.toString(36)}-${overlayId()}`, title: "", createdAt: now, updatedAt: now,
    source: null, clips: [], aspect: "9:16", fit: "cover", videoVolume: 1,
    texts: [], images: [], links: [], audios: [], cover: null, caption: "", link: "", scheduledAt: null,
    photoBg: "#0b1020", published: null,
  };
}

/** Новый исходник: сбрасываем всё, что было привязано к старому видео */
export function withSource(p: VideoProject, src: SourceVideo): VideoProject {
  const end = Math.max(Math.min(src.duration, MIN_PART), Math.min(src.duration, MAX_CLIP));
  return {
    ...p, source: src, clips: [{ id: overlayId(), start: 0, end }],
    texts: [], images: [], links: [], audios: [], cover: null, published: null, scheduledAt: null,
  };
}

export type TimelineSeg = { clip: Clip; index: number; tlStart: number; tlEnd: number };

/** Отрезки на таймлайне ролика 0…MAX_CLIP в том порядке, в каком они пойдут в готовое видео */
export function timelineOf(p: VideoProject): TimelineSeg[] {
  const dur = p.source?.duration ?? 0;
  const out: TimelineSeg[] = [];
  let acc = 0;
  for (let i = 0; i < p.clips.length; i++) {
    const c = p.clips[i];
    const s = Math.max(0, c.start);
    const e = Math.min(dur || c.end, c.end);
    if (e - s < 0.05 || acc >= MAX_CLIP) continue;
    const take = Math.min(e - s, MAX_CLIP - acc);
    out.push({ clip: c, index: i, tlStart: acc, tlEnd: acc + take });
    acc += take;
  }
  return out;
}

/** Длительность готового ролика (сумма отрезков, не больше минуты) */
export function clipLength(p: VideoProject): number {
  const segs = timelineOf(p);
  return segs.length ? segs[segs.length - 1].tlEnd : 0;
}

/** Суммарная длина отрезков как их задал автор (без упора в лимит) */
export const clipsSpan = (clips: Clip[]) => clips.reduce((s, c) => s + Math.max(0, c.end - c.start), 0);

/** Где на таймлайне ролика оказывается секунда t: какой отрезок и какая секунда исходника */
export function locate(p: VideoProject, t: number): { seg: TimelineSeg; src: number; offset: number } | null {
  const segs = timelineOf(p);
  if (!segs.length) return null;
  const tt = Math.max(0, t);
  let seg = segs[segs.length - 1];
  for (const s of segs) { if (tt < s.tlEnd) { seg = s; break; } }
  const offset = Math.max(0, Math.min(seg.tlEnd - seg.tlStart, tt - seg.tlStart));
  return { seg, src: seg.clip.start + offset, offset };
}

/** Что играет из звуковой дорожки в секунду ролика t */
export function trackAt(tr: AudioTrack, t: number): { active: boolean; at: number; left: number } {
  const tl = Math.min(tr.trimEnd, tr.duration) - tr.trimStart;
  if (tl < 0.05 || t < tr.start) return { active: false, at: tr.trimStart, left: 0 };
  const rel = t - tr.start;
  if (!tr.loop && rel >= tl) return { active: false, at: tr.trimEnd, left: 0 };
  const off = tr.loop ? rel % tl : rel;
  return { active: true, at: tr.trimStart + off, left: tl - off };
}

// ─── Совместимость с черновиками, сохранёнными до появления отрезков и дорожек ───

const num = (v: unknown, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const isBlob = (v: unknown): v is Blob => typeof Blob !== "undefined" && v instanceof Blob;
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);

/** Приводит сохранённый черновик (в т.ч. старого формата: trimStart/trimEnd + voice) к текущей модели */
export function migrateProject(raw: unknown): VideoProject {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const created = num(r.createdAt, Date.now());
  const base = newProject(created);
  const srcRaw = r.source as Partial<SourceVideo> | null | undefined;
  const source: SourceVideo | null = srcRaw && isBlob(srcRaw.blob) && num(srcRaw.duration) > 0
    ? { blob: srcRaw.blob, name: str(srcRaw.name, "video"), duration: num(srcRaw.duration), width: num(srcRaw.width), height: num(srcRaw.height) }
    : null;
  const dur = source?.duration ?? 0;

  let clips: Clip[] = [];
  if (Array.isArray(r.clips)) {
    for (const c of r.clips as Partial<Clip>[]) {
      if (!c || typeof c.id !== "string" || !source) continue;
      if (clips.some((x) => x.id === c.id)) continue;
      const start = clampN(num(c.start), 0, Math.max(0, dur - MIN_PART));
      const end = clampN(num(c.end), start + MIN_PART, Math.max(start + MIN_PART, dur));
      clips.push({ id: c.id, start, end });
    }
  } else if (source && (r.trimStart !== undefined || r.trimEnd !== undefined)) {
    const start = clampN(num(r.trimStart), 0, Math.max(0, dur - MIN_PART));
    const end = clampN(num(r.trimEnd, Math.min(dur, MAX_CLIP)), start + MIN_PART, Math.max(start + MIN_PART, dur));
    clips.push({ id: overlayId(), start, end });
  }
  if (source && clips.length === 0) clips = withSource({ ...base, source }, source).clips;
  if (!source) clips = [];

  const texts: TextOverlay[] = Array.isArray(r.texts) ? (r.texts as Partial<TextOverlay>[]).filter((t) => t && typeof t.id === "string").map((t) => ({
    id: String(t.id), text: str(t.text), start: num(t.start), end: Math.max(num(t.start) + MIN_PART, num(t.end, 3)),
    x: num(t.x, 0.5), y: num(t.y, 0.82), size: num(t.size, 0.07), color: str(t.color, "#ffffff"), bg: str(t.bg, "#000000"),
  })) : [];

  const images: ImageOverlay[] = Array.isArray(r.images) ? (r.images as Partial<ImageOverlay>[]).filter((o) => o && typeof o.id === "string" && isBlob(o.blob)).map((o) => ({
    id: String(o.id), blob: o.blob as Blob, name: str(o.name, "image"), start: num(o.start), end: Math.max(num(o.start) + MIN_PART, num(o.end, 5)),
    x: num(o.x, 0.5), y: num(o.y, 0.5), width: clampN(num(o.width, 0.3), 0.05, 1),
    rotation: clampN(num(o.rotation), -180, 180), opacity: clampN(num(o.opacity, 1), 0.05, 1), radius: clampN(num(o.radius), 0, 0.5),
  })) : [];

  const links: LinkOverlay[] = Array.isArray(r.links) ? (r.links as Partial<LinkOverlay>[]).filter((o) => o && typeof o.id === "string").map((o) => ({
    id: String(o.id), url: str(o.url), label: str(o.label), start: num(o.start), end: Math.max(num(o.start) + MIN_PART, num(o.end, 4)),
    x: num(o.x, 0.5), y: num(o.y, 0.9), size: num(o.size, 0.045), color: str(o.color, "#ffffff"),
  })) : [];

  let audios: AudioTrack[] = [];
  if (Array.isArray(r.audios)) {
    for (const a of r.audios as Partial<AudioTrack>[]) {
      if (!a || typeof a.id !== "string" || !isBlob(a.blob)) continue;
      const d = num(a.duration);
      const ts = clampN(num(a.trimStart), 0, Math.max(0, d - 0.05));
      audios.push({
        id: a.id, name: str(a.name, "audio"), blob: a.blob, mime: str(a.mime, a.blob.type || "audio/mpeg"), duration: d,
        trimStart: ts, trimEnd: clampN(num(a.trimEnd, d), ts + 0.05, Math.max(ts + 0.05, d)),
        start: Math.max(0, num(a.start)), volume: clampN(num(a.volume, 1), 0, 1), loop: a.loop === true,
      });
    }
  } else if (r.voice && typeof r.voice === "object") {
    const v = r.voice as { blob?: unknown; mime?: string; start?: number; duration?: number; volume?: number };
    if (isBlob(v.blob) && num(v.duration) >= 0.2) {
      const d = num(v.duration);
      audios = [{ id: overlayId(), name: "voice", blob: v.blob, mime: str(v.mime, "audio/webm"), duration: d, trimStart: 0, trimEnd: d, start: Math.max(0, num(v.start)), volume: clampN(num(v.volume, 1), 0, 1), loop: false }];
    }
  }
  audios = audios.slice(0, MAX_AUDIOS);

  return {
    ...base,
    id: typeof r.id === "string" && r.id ? r.id : base.id,
    title: str(r.title),
    createdAt: created,
    updatedAt: num(r.updatedAt, created),
    source,
    clips,
    aspect: r.aspect === "1:1" || r.aspect === "16:9" ? r.aspect : "9:16",
    fit: r.fit === "contain" ? "contain" : "cover",
    videoVolume: clampN(num(r.videoVolume, 1), 0, 1),
    texts, images, links, audios,
    cover: isBlob(r.cover) ? r.cover : null,
    caption: str(r.caption),
    link: str(r.link),
    scheduledAt: typeof r.scheduledAt === "number" && isFinite(r.scheduledAt) ? r.scheduledAt : null,
    photoBg: /^#[0-9a-f]{6}$/i.test(str(r.photoBg)) ? str(r.photoBg) : base.photoBg,
    published: r.published && typeof r.published === "object" ? (r.published as PublishedInfo) : null,
  };
}
