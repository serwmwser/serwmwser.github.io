// Площадки, на которых у автора или блогера может быть аккаунт. Один список для визитки профиля и панели блогера,
// чтобы набор площадок и порядок не расходились. Ключи должны совпадать с SOC_KINDS в server/src/social.ts.
export const SOCIAL_PLATFORMS = [
  { key: "hm", label: "HiMeet", icon: "🌍", domains: ["himeet.online"], example: "himeet.online/u/name" },
  { key: "yt", label: "YouTube", icon: "▶", domains: ["youtube.com", "youtu.be"], example: "youtube.com/@name" },
  { key: "tt", label: "TikTok", icon: "♪", domains: ["tiktok.com"], example: "tiktok.com/@name" },
  { key: "ig", label: "Instagram", icon: "◎", domains: ["instagram.com"], example: "@name" },
  { key: "vk", label: "ВКонтакте", icon: "В", domains: ["vk.com", "vkontakte.ru"], example: "vk.com/name" },
  { key: "tg", label: "Telegram", icon: "✈", domains: ["t.me", "telegram.me"], example: "@name" },
  { key: "max", label: "MAX", icon: "M", domains: ["max.ru"], example: "max.ru/name" },
  { key: "x", label: "X (Twitter)", icon: "𝕏", domains: ["x.com", "twitter.com"], example: "@name" },
  { key: "pin", label: "Pinterest", icon: "P", domains: ["pinterest.com", "pin.it"], example: "pinterest.com/name" },
  { key: "tw", label: "Twitch", icon: "T", domains: ["twitch.tv"], example: "twitch.tv/name" },
  { key: "sm", label: "StarMaker", icon: "★", domains: [], example: "https://…" },
] as const;

export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type SocialPlatformKey = SocialPlatform["key"];
export type SocialPlatformLabel = SocialPlatform["label"];
