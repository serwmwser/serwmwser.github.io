/**
 * Единый реестр подразделов и иерархия пользовательской навигации HiMeet.
 * Основные разделы определены отдельно; один подраздел может быть доступен
 * из нескольких разделов без дублирования страницы или её логики.
 */
import { hrefForAppRoute } from "@/lib/routeRegistry";

export type NavigationSection = {
  id: string;
  href: string;
  ru: string;
  en: string;
  icon: string;
  group: "social" | "communication" | "community" | "market" | "games" | "web3" | "tools";
  aliases?: readonly string[];
  featureFlag?: string;
  access: "public" | "admin";
  surfaces: readonly ("desktop" | "mobile")[];
};

export type NavigationGroup = {
  id: string;
  href: string;
  ru: string;
  en: string;
  icon: string;
  aliases?: readonly string[];
  items: readonly { id: string; ru?: string; en?: string }[];
  featureFlag?: string;
};

const BOTH = ["desktop", "mobile"] as const;

export const NAVIGATION_GROUPS: readonly NavigationGroup[] = [
  // HiMeet Мир — главный раздел приложения, поэтому идёт первым и включает ленту, людей и поиск.
  { id: "world", href: hrefForAppRoute("home"), aliases: [hrefForAppRoute("news"), hrefForAppRoute("social-feed")], ru: "HiMeet Мир", en: "HiMeet World", icon: "🌍", items: [
    { id: "feed" }, { id: "profiles" }, { id: "search" },
    { id: "nft" }, { id: "token" }, { id: "earn-without-trading" }, { id: "navigator" },
  ] },
  { id: "messenger", href: hrefForAppRoute("messages"), aliases: [hrefForAppRoute("messenger")], ru: "Мессенджер", en: "Messenger", icon: "💬", items: [{ id: "translated-chat" }, { id: "language-exchange" }] },
  { id: "communities", href: hrefForAppRoute("communities"), aliases: [hrefForAppRoute("community")], ru: "Сообщества", en: "Communities", icon: "👥", items: [{ id: "paid-communities" }, { id: "crypto" }] },
  { id: "ads", href: hrefForAppRoute("ads"), aliases: [hrefForAppRoute("free-classifieds")], ru: "Объявления", en: "Classifieds", icon: "🛍", items: [] },
  { id: "services", href: hrefForAppRoute("services"), ru: "Биржа услуг", en: "Services", icon: "💼", items: [{ id: "digital-goods" }] },
  { id: "dating", href: hrefForAppRoute("dating"), ru: "Знакомства", en: "Dating", icon: "💞", items: [{ id: "friends" }] },
  // «Офлайн-сервисы» — отдельный раздел после «Знакомств» и перед «Играть». Офлайн-игры входят в него,
  // но остаются и в «Играть»; одна и та же страница доступна из обоих разделов.
  { id: "offline-services", href: hrefForAppRoute("offline-services"), ru: "Офлайн-сервисы", en: "Offline services", icon: "🧘", items: [
    { id: "offline-games", ru: "Офлайн-игры", en: "Offline games" },
    { id: "offline-breathing", ru: "Дыхание", en: "Breathing" },
    { id: "offline-meditation", ru: "Медитация", en: "Meditation" },
    { id: "offline-sounds", ru: "Звуки", en: "Sounds" },
    { id: "offline-eyes", ru: "Глаза", en: "Eyes" },
    { id: "offline-back", ru: "Спина", en: "Back" },
    { id: "offline-media", ru: "Свои аудио, видео и фото", en: "My audio, video and photos" },
  ] },
  { id: "play", href: hrefForAppRoute("play") + "#games", aliases: [hrefForAppRoute("cartoon"), hrefForAppRoute("cartoon-3d")], ru: "Играть", en: "Play", icon: "🎮", items: [
    { id: "chess" }, { id: "offline-games", ru: "Офлайн-игры", en: "Offline games" }, { id: "correspondence" }, { id: "puzzles" }, { id: "tournaments" },
    { id: "crypto", ru: "Крипто-шахматы", en: "Crypto chess" },
  ] },
  { id: "diary", href: hrefForAppRoute("diary"), ru: "Ежедневник", en: "Diary", icon: "📔", items: [], featureFlag: "NEXT_PUBLIC_FEATURE_DIARY" },
] as const;

/**
 * Все разделы HiMeet в рамке Ежедневника: список строится из того же NAVIGATION_GROUPS,
 * поэтому новый раздел, добавленный в HiMeet, автоматически появляется и в Ежедневнике.
 * Порядок сохраняется: «HiMeet Мир» первым. Сама группа «Ежедневник» в рамке не выводится:
 * рамка уже является открытым Ежедневником (см. DiaryFrame.tsx).
 */
export const MAIN_SECTIONS: readonly NavigationGroup[] = NAVIGATION_GROUPS;

export const NAVIGATION_REGISTRY: readonly NavigationSection[] = [
  { id: "feed", href: hrefForAppRoute("feed"), ru: "Лента", en: "Feed", icon: "📰", group: "social", access: "public", surfaces: BOTH },
  { id: "profiles", href: hrefForAppRoute("profiles"), ru: "Люди", en: "People", icon: "👤", group: "social", access: "public", surfaces: BOTH },
  { id: "search", href: hrefForAppRoute("search"), ru: "Поиск", en: "Search", icon: "🔎", group: "social", access: "public", surfaces: BOTH },
  { id: "translated-chat", href: hrefForAppRoute("translated-chat"), ru: "Чат с переводом", en: "Translated chat", icon: "🌐", group: "communication", access: "public", surfaces: BOTH },
  { id: "paid-communities", href: hrefForAppRoute("paid-communities"), ru: "Платные клубы", en: "Paid communities", icon: "⭐", group: "community", access: "public", surfaces: BOTH },
  { id: "crypto", href: hrefForAppRoute("crypto"), ru: "Crypto Community", en: "Crypto Community", icon: "₿", group: "web3", access: "public", surfaces: BOTH },
  { id: "digital-goods", href: hrefForAppRoute("sell-digital-goods"), ru: "Цифровые товары", en: "Digital goods", icon: "📦", group: "market", access: "public", surfaces: BOTH },
  { id: "friends", href: hrefForAppRoute("find-friends"), ru: "Друзья", en: "Find friends", icon: "🤝", group: "social", access: "public", surfaces: BOTH },
  { id: "language-exchange", href: hrefForAppRoute("language-exchange"), ru: "Языковой обмен", en: "Language exchange", icon: "🌐", group: "communication", access: "public", surfaces: BOTH },
  { id: "chess", href: hrefForAppRoute("chess"), ru: "Шахматы", en: "Chess", icon: "♟️", group: "games", access: "public", surfaces: BOTH },
  { id: "offline-games", href: hrefForAppRoute("offline-games"), ru: "Офлайн-игры", en: "Offline games", icon: "🎲", group: "games", access: "public", surfaces: BOTH },
  { id: "offline-services", href: hrefForAppRoute("offline-services"), ru: "Офлайн-сервисы", en: "Offline services", icon: "🧘", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-breathing", href: hrefForAppRoute("breathing"), ru: "Дыхание", en: "Breathing", icon: "🌬️", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-meditation", href: hrefForAppRoute("offline-services-meditation"), ru: "Медитация", en: "Meditation", icon: "🧘", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-sounds", href: hrefForAppRoute("offline-services-sounds"), ru: "Звуки", en: "Sounds", icon: "🎵", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-eyes", href: hrefForAppRoute("offline-services-eyes"), ru: "Глаза", en: "Eyes", icon: "👁️", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-back", href: hrefForAppRoute("offline-services-back"), ru: "Спина", en: "Back", icon: "🧍", group: "tools", access: "public", surfaces: BOTH },
  { id: "offline-media", href: hrefForAppRoute("offline-services-media"), ru: "Свои аудио, видео и фото", en: "My audio, video and photos", icon: "📁", group: "tools", access: "public", surfaces: BOTH },
  { id: "correspondence", href: hrefForAppRoute("correspondence-chess"), ru: "Заочные шахматы", en: "Correspondence", icon: "✉️", group: "games", access: "public", surfaces: BOTH },
  { id: "puzzles", href: hrefForAppRoute("puzzles"), ru: "Задачи", en: "Puzzles", icon: "🧩", group: "games", access: "public", surfaces: BOTH },
  { id: "tournaments", href: hrefForAppRoute("tournaments"), ru: "Турниры", en: "Tournaments", icon: "🏆", group: "games", access: "public", surfaces: BOTH },
  { id: "nft", href: hrefForAppRoute("nft"), ru: "NFT Studio", en: "NFT Studio", icon: "🎨", group: "web3", access: "public", surfaces: BOTH },
  { id: "token", href: hrefForAppRoute("token"), ru: "Токен и награды", en: "Token & rewards", icon: "💰", group: "web3", aliases: [hrefForAppRoute("affiliates"), hrefForAppRoute("roadmap"), hrefForAppRoute("whitepaper")], access: "public", surfaces: BOTH },
  { id: "earn-without-trading", href: hrefForAppRoute("earn-crypto-without-trading"), ru: "Заработок без торговли", en: "Earn without trading", icon: "🪙", group: "web3", access: "public", surfaces: BOTH },
  { id: "navigator", href: hrefForAppRoute("navigator"), ru: "Навигатор", en: "Navigator", icon: "🧭", group: "tools", access: "public", surfaces: BOTH },
];

export function getVisibleNavigation(
  surface: "desktop" | "mobile" = "desktop",
): NavigationSection[] {
  return NAVIGATION_REGISTRY.filter((item) => item.surfaces.includes(surface));
}
