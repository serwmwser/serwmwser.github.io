// Модель проекта «Блогер-студии»: исходник, отрезки, звук, титры, картинки, ссылки и публикация.
// Один исходник → несколько отрезков, которые склеиваются в один ролик (до limit проекта секунд).
// Проект бывает двух видов: video (ролик из видео) и audio (только звук: песня, подкаст, голосовое сообщение).

export type Aspect = "9:16" | "1:1" | "16:9";

export const ASPECTS: { id: Aspect; ru: string; en: string; w: number; h: number }[] = [
  { id: "9:16", ru: "9:16 · Shorts, TikTok, Reels", en: "9:16 · Shorts, TikTok, Reels", w: 720, h: 1280 },
  { id: "1:1", ru: "1:1 · лента", en: "1:1 · feed", w: 720, h: 720 },
  { id: "16:9", ru: "16:9 · YouTube", en: "16:9 · YouTube", w: 1280, h: 720 },
];

export const MAX_CLIP = 60;
/** Допустимые длины проекта: ролик/трек до минуты, видео до 15 минут, видео или музыка до 3 часов */
export const LIMITS = [60, 900, 10800] as const;
export type ProjectLimit = (typeof LIMITS)[number];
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

export type ProjectKind = "video" | "audio";

export type VideoProject = {
  v: 2;
  id: string; title: string; createdAt: number; updatedAt: number;
  /** video — ролик из видео; audio — только звук (песня, подкаст, голосовое сообщение) */
  kind: ProjectKind;
  /** максимальная длительность проекта в секундах: 60, 900 или 10800 */
  limit: ProjectLimit;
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

export const limitOf = (p: Pick<VideoProject, "limit">): ProjectLimit => (LIMITS.includes(p.limit) ? p.limit : MAX_CLIP);
export const isAudioProject = (p: Pick<VideoProject, "kind">) => p.kind === "audio";
/** Запас отрезков и дорожек растёт с длительностью проекта: у длинного таймлайна он больше */
export const maxClipsOf = (p: Pick<VideoProject, "limit">) => (limitOf(p) <= MAX_CLIP ? MAX_CLIPS : limitOf(p) <= 900 ? 24 : 48);
export const maxAudiosOf = (p: Pick<VideoProject, "limit">) => (limitOf(p) <= MAX_CLIP ? MAX_AUDIOS : 40);

export function newProject(now = Date.now(), init: { kind?: ProjectKind; limit?: ProjectLimit } = {}): VideoProject {
  const kind: ProjectKind = init.kind === "audio" ? "audio" : "video";
  const limit: ProjectLimit = init.limit && LIMITS.includes(init.limit) ? init.limit : MAX_CLIP;
  return {
    v: 2, id: `p-${now.toString(36)}-${overlayId()}`, title: "", createdAt: now, updatedAt: now,
    kind, limit,
    source: null, clips: [], aspect: "9:16", fit: "cover", videoVolume: 1,
    texts: [], images: [], links: [], audios: [], cover: null, caption: "", link: "", scheduledAt: null,
    photoBg: "#0b1020", published: null,
  };
}

/** Новый исходник: сбрасываем всё, что было привязано к старому видео */
export function withSource(p: VideoProject, src: SourceVideo): VideoProject {
  const end = Math.max(Math.min(src.duration, MIN_PART), Math.min(src.duration, limitOf(p)));
  return {
    ...p, source: src, clips: [{ id: overlayId(), start: 0, end }],
    texts: [], images: [], links: [], audios: [], cover: null, published: null, scheduledAt: null,
  };
}

export type TimelineSeg = { clip: Clip; index: number; tlStart: number; tlEnd: number };

/** Отрезки на таймлайне ролика 0…limit в том порядке, в каком они пойдут в готовое видео */
export function timelineOf(p: VideoProject): TimelineSeg[] {
  const dur = p.source?.duration ?? 0;
  const lim = limitOf(p);
  const out: TimelineSeg[] = [];
  let acc = 0;
  for (let i = 0; i < p.clips.length; i++) {
    const c = p.clips[i];
    const s = Math.max(0, c.start);
    const e = Math.min(dur || c.end, c.end);
    if (e - s < 0.05 || acc >= lim) continue;
    const take = Math.min(e - s, lim - acc);
    out.push({ clip: c, index: i, tlStart: acc, tlEnd: acc + take });
    acc += take;
  }
  return out;
}

/** Длина аудио-проекта: до конца самой дальней дорожки; зацикленная дорожка тянется на весь лимит */
export function audioSpan(p: VideoProject): number {
  const lim = limitOf(p);
  let end = 0;
  for (const t of p.audios) {
    const piece = Math.max(0, Math.min(t.duration, t.trimEnd) - t.trimStart);
    if (piece < 0.05) continue;
    end = Math.max(end, t.loop ? lim : Math.min(lim, t.start + piece));
  }
  return end;
}

/** Длительность готового ролика (сумма отрезков, не больше limit). У аудио-проекта длина считается по звуковым дорожкам */
export function clipLength(p: VideoProject): number {
  if (isAudioProject(p)) return audioSpan(p);
  const segs = timelineOf(p);
  return segs.length ? segs[segs.length - 1].tlEnd : 0;
}

/** Суммарная длина отрезков как их задал автор (без упора в лимит) */
export const clipsSpan = (clips: Clip[]) => clips.reduce((s, c) => s + Math.max(0, c.end - c.start), 0);

/** Начало отрезка: 0…(конец − MIN_PART). Ползунок начала не двигает конец. */
export function clipStart(c: Pick<Clip, "start" | "end">, v: number, dur: number): number {
  const hi = Math.max(0, Math.min(dur, c.end) - MIN_PART);
  return Math.max(0, Math.min(hi, v));
}

/** Конец отрезка: (начало + MIN_PART)…dur. Ползунок конца не двигает начало. */
export function clipEnd(c: Pick<Clip, "start" | "end">, v: number, dur: number): number {
  const lo = Math.min(dur, c.start + MIN_PART);
  return Math.max(lo, Math.min(dur, v));
}

/** Новый отрезок с секунды from: по умолчанию 5 секунд, но не меньше MIN_PART и не дальше конца исходника */
export function clipFrom(dur: number, from: number, step = 5): { start: number; end: number } {
  const start = Math.max(0, Math.min(Math.max(0, dur - MIN_PART), from));
  return { start, end: Math.min(dur, start + Math.max(MIN_PART, step)) };
}

/** Начало окна показа на общей шкале 0…total: не позже (конец − minLen). Второй ползунок не двигает. */
export function windowStart(end: number, v: number, total: number, minLen = 0.3): number {
  return Math.max(0, Math.min(Math.max(0, Math.min(total, end) - minLen), v));
}

/** Конец окна показа на общей шкале 0…total: не раньше (начало + minLen). Первый ползунок не двигает. */
export function windowEnd(start: number, v: number, total: number, minLen = 0.3): number {
  return Math.max(Math.min(total, start + minLen), Math.min(total, v));
}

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
  const kind: ProjectKind = r.kind === "audio" ? "audio" : "video";
  const limRaw = num(r.limit);
  const limit: ProjectLimit = LIMITS.includes(limRaw as ProjectLimit) ? (limRaw as ProjectLimit) : MAX_CLIP;
  const srcRaw = r.source as Partial<SourceVideo> | null | undefined;
  const source: SourceVideo | null = kind === "video" && srcRaw && isBlob(srcRaw.blob) && num(srcRaw.duration) > 0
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
  if (source && clips.length === 0) clips = withSource({ ...base, kind, limit, source }, source).clips;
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
  audios = audios.slice(0, maxAudiosOf({ limit }));

  return {
    ...base,
    id: typeof r.id === "string" && r.id ? r.id : base.id,
    title: str(r.title),
    createdAt: created,
    updatedAt: num(r.updatedAt, created),
    kind,
    limit,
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
