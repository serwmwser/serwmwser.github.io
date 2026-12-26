// Демо-данные и хранение контент-плана «Панели управления блогера».
// Публикации из демо-набора помечены origin: "demo" — их метрики вымышлены и нужны только для наглядности карточек.
import { addDays, startOfDay, type Analytics, type DashPost, type Draft } from "./types";

const STORE_KEY = "hm-blogger-dash-v1";

export const emptyDraft = (): Draft => ({ title: "", text: "", platforms: ["himeet"], assetId: "", at: 0 });

export function mockPosts(now = Date.now()): DashPost[] {
  const day = startOfDay(new Date(now));
  const nextAt = (hour: number) => {
    const t = new Date(day); t.setHours(hour, 0, 0, 0);
    return t.getTime() > now + 60_000 ? t.getTime() : addDays(t, 1).getTime();
  };
  return [
    {
      id: "demo-1", title: "3 приёма для вирусных Shorts", text: "Коротко о том, что удерживает зрителя первые 3 секунды. #shorts #reels #tiktok",
      platforms: ["youtube", "tiktok", "instagram", "himeet"], status: "published", at: now - 3 * 86400000, format: "9:16", views: 47300, likes: 3980, origin: "demo",
    },
    {
      id: "demo-2", title: "Разбор нового обновления HiMeet", text: "Что появилось в приложении и как это помогает авторам.",
      platforms: ["youtube", "himeet"], status: "published", at: now - 86400000, format: "16:9", views: 8100, likes: 610, origin: "demo",
    },
    {
      id: "demo-3", title: "Закулисье съёмок: карусель для Reels", text: "Пять кадров одного съёмочного дня.",
      platforms: ["instagram", "telegram", "vk"], status: "published", at: now - 6 * 86400000, format: "1:1", views: 12600, likes: 940, origin: "demo",
    },
    {
      id: "demo-4", title: "Превью следующего ролика", text: "Тизер: о чём будет следующий выпуск.",
      platforms: ["youtube", "tiktok", "telegram", "himeet"], status: "scheduled", at: nextAt(19), format: "9:16", views: 0, likes: 0, origin: "demo",
    },
    {
      id: "demo-5", title: "Подборка: 5 идей для сторис", text: "Сохраните, чтобы не потерять.",
      platforms: ["instagram", "vk", "pinterest"], status: "scheduled", at: addDays(day, 2).getTime() + 15 * 3600000, format: "9:16", views: 0, likes: 0, origin: "demo",
    },
    {
      id: "demo-6", title: "Идея: челлендж «7 дней контента»", text: "",
      platforms: ["himeet"], status: "draft", at: 0, format: "9:16", views: 0, likes: 0, origin: "demo",
    },
  ];
}

/** Сводка для карточек аналитики. Рост к прошлой неделе — фиксированная демо-дельта: истории просмотров по дням нет. */
export function computeAnalytics(posts: DashPost[], now = Date.now()): Analytics {
  const published = posts.filter((p) => p.status === "published");
  const weekAgo = now - 7 * 86400000;
  const recent = published.filter((p) => p.at >= weekAgo && p.at <= now + 86400000);
  const views = recent.reduce((s, p) => s + p.views, 0);
  const likes = recent.reduce((s, p) => s + p.likes, 0);

  const byFormat = new Map<string, number>();
  for (const p of recent) byFormat.set(p.format, (byFormat.get(p.format) || 0) + p.views);
  const formats = [...byFormat.entries()]
    .map(([format, v]) => ({ format, views: v, share: views ? Math.round((v / views) * 100) : 0 }))
    .sort((a, b) => b.views - a.views);
  const formatNote = (f: string) => (f === "9:16" ? "Shorts · Reels · TikTok" : f === "16:9" ? "YouTube" : f === "1:1" ? "Лента · карусели" : "");

  const days: Analytics["days"] = [];
  for (let i = 6; i >= 0; i--) {
    const from = startOfDay(new Date(now - i * 86400000)).getTime();
    const to = from + 86400000;
    const value = published.filter((p) => p.at >= from && p.at < to).reduce((s, p) => s + p.views, 0);
    days.push({ label: new Date(from).toLocaleDateString("ru-RU", { weekday: "short" }), value });
  }

  return {
    views7d: views,
    viewsDelta: published.length ? 18.4 : 0,
    engagement: views ? Math.round((likes / views) * 1000) / 10 : 0,
    engagementDelta: published.length ? 1.2 : 0,
    bestFormat: formats[0]?.format || "—",
    bestFormatNote: formats[0] ? formatNote(formats[0].format) : "",
    formats,
    days,
  };
}

type Stored = { posts?: unknown; draft?: unknown };

const isPost = (v: unknown): v is DashPost => {
  const p = v as Partial<DashPost> | null;
  return !!p && typeof p.id === "string" && typeof p.title === "string" && typeof p.text === "string"
    && Array.isArray(p.platforms) && (p.status === "published" || p.status === "scheduled" || p.status === "draft")
    && typeof p.at === "number" && typeof p.format === "string";
};

/** Читает контент-план из localStorage; битые записи отбрасываются, а не ломают панель. */
export function loadDash(): { posts: DashPost[]; draft: Draft; seeded: boolean } | null {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    const posts = Array.isArray(parsed.posts) ? parsed.posts.filter(isPost) : [];
    const d = parsed.draft as Partial<Draft> | null;
    const draft: Draft = d ? {
      title: typeof d.title === "string" ? d.title.slice(0, 120) : "",
      text: typeof d.text === "string" ? d.text.slice(0, 1500) : "",
      platforms: Array.isArray(d.platforms) ? (d.platforms.filter((x): x is Draft["platforms"][number] => typeof x === "string") as Draft["platforms"]) : ["himeet"],
      assetId: typeof d.assetId === "string" ? d.assetId : "",
      at: typeof d.at === "number" && Number.isFinite(d.at) ? d.at : 0,
    } : emptyDraft();
    return { posts, draft, seeded: true };
  } catch {
    return null;
  }
}

export function saveDash(posts: DashPost[], draft: Draft): boolean {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify({ posts, draft }));
    return true;
  } catch {
    return false;
  }
}

export function resetDash() {
  try { window.localStorage.removeItem(STORE_KEY); } catch { /* хранилище недоступно — нечего сбрасывать */ }
}
