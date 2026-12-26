// «Панель управления блогера»: общие типы, константы площадок и хелперы дат.
// Контент-план и медиа живут в этом браузере; реальная публикация идёт только в сообщества HiMeet.

export type PlatformId = "youtube" | "tiktok" | "instagram" | "telegram" | "vk" | "pinterest" | "twitch" | "himeet";
export type PostStatus = "published" | "scheduled" | "draft";
export type MediaKind = "video" | "image" | "audio";

export const PLATFORMS: { id: PlatformId; name: string; short: string; icon: string; cls: string }[] = [
  { id: "youtube", name: "YouTube Shorts", short: "YT", icon: "▶", cls: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30" },
  { id: "tiktok", name: "TikTok", short: "TT", icon: "♪", cls: "bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 border-fuchsia-500/30" },
  { id: "instagram", name: "Instagram Reels", short: "IG", icon: "◎", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30" },
  { id: "telegram", name: "Telegram", short: "TG", icon: "✈", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  { id: "vk", name: "ВКонтакте", short: "VK", icon: "в", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30" },
  { id: "pinterest", name: "Pinterest", short: "PT", icon: "P", cls: "bg-red-600/15 text-red-800 dark:text-red-300 border-red-600/30" },
  { id: "twitch", name: "Twitch", short: "TW", icon: "◉", cls: "bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30" },
  { id: "himeet", name: "HiMeet", short: "HM", icon: "H", cls: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30" },
];

const platformOf = (id: PlatformId) => PLATFORMS.find((p) => p.id === id);
export const platformName = (id: PlatformId) => platformOf(id)?.name || id;
export const platformCls = (id: PlatformId) => platformOf(id)?.cls || "border-current";

export type MediaAsset = {
  id: string;
  kind: MediaKind;
  name: string;
  size: number;
  mime: string;
  url: string; // object URL для превью; живёт до перезагрузки вкладки
  file: File;
  duration: number; // секунды, для видео и аудио
  width: number;
  height: number;
};

export type DashPost = {
  id: string;
  title: string;
  text: string;
  platforms: PlatformId[];
  status: PostStatus;
  at: number; // ms; для draft может быть 0
  format: string; // "9:16" | "1:1" | "16:9" | "текст"
  views: number;
  likes: number;
  origin: "demo" | "user";
  link?: string;
};

export type Draft = {
  title: string;
  text: string;
  platforms: PlatformId[];
  assetId: string;
  at: number; // выбранные дата и время из поля «Когда», 0 — не выбрано
};

export type Analytics = {
  views7d: number;
  viewsDelta: number;
  engagement: number; // %
  engagementDelta: number;
  bestFormat: string;
  bestFormatNote: string;
  formats: { format: string; views: number; share: number }[];
  days: { label: string; value: number }[];
};

// Слоты сетки еженедельника: 3 публикации в день.
export const SLOTS = [10, 15, 19] as const;
export const VIDEO_MAX_SECONDS = 60;
export const MEDIA_MAX_BYTES = 40 * 1024 * 1024;

export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const startOfWeek = (d: Date) => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export const slotAt = (day: Date, hour: number) => { const x = new Date(day); x.setHours(hour, 0, 0, 0); return x.getTime(); };
/** Ближайший слот сетки к времени публикации (для постов, поставленных вручную вне слотов). */
export const slotHour = (at: number) => {
  const h = new Date(at).getHours();
  return SLOTS.reduce((best, s) => (Math.abs(s - h) < Math.abs(best - h) ? s : best), SLOTS[0] as number);
};

export const DAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
export const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const fmtNum = (n: number) => new Intl.NumberFormat("ru-RU").format(Math.round(n));
export const fmtViews = (n: number, ru = true) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ru ? "," : ".")} ${ru ? "млн" : "M"}`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1).replace(".", ru ? "," : ".")} ${ru ? "тыс." : "K"}`;
  return fmtNum(n);
};
export const fmtBytes = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} МБ` : `${Math.max(1, Math.round(n / 1024))} КБ`);
export const fmtWhen = (at: number, ru = true) => new Date(at).toLocaleString(ru ? "ru-RU" : "en-US", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const fmtClock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
