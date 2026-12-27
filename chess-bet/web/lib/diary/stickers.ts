// Sticker catalog and local persistence shared by the diary and the blogger workspace.
// The UI intentionally shows pictures only, without per-sticker captions.

export const STICKERS = [
  "🍎", "🍕", "🍔", "🥗", "☕", "🍰",
  "🏃", "💪", "🧘", "💊", "😴", "💧",
  "🎬", "🎮", "🎵", "🎨", "📚", "🎤",
  "🎉", "🎂", "💐", "🎁", "✈️", "🏖️",
  "🏠", "🧹", "🛒", "🐶", "🐱", "🌱",
  "💼", "💻", "📞", "✏️", "📌", "⏰",
  "❤️", "💫", "⭐", "✅", "🔥", "💡",
] as const;

export const ENTRY_STICKERS_KEY = "hm-diary-entry-stickers-v1";
export const SPHERE_STICKERS_KEY = "hm-diary-sphere-stickers-v1";

export function loadStickerMap(key: string): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(
      Object.entries(parsed as Record<string, unknown>).filter(([, value]) => typeof value === "string" && value.length > 0),
    ) as Record<string, string>;
  } catch {
    return {};
  }
}

export function saveStickerMap(key: string, map: Record<string, string>) {
  try {
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Stickers are cosmetic; ignore unavailable or full storage.
  }
}
