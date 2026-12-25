/**
 * Единый реестр подразделов и иерархия пользовательской навигации HiMeet.
 * Основные разделы определены отдельно; один подраздел может быть доступен
 * из нескольких разделов без дублирования страницы или её логики.
 */
import { ROUTES } from "@/lib/urls";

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
  { id: "home", href: ROUTES.feed, aliases: ["/social-feed/"], ru: "Главная", en: "Home", icon: "🏠", items: [{ id: "profiles" }, { id: "search" }] },
  { id: "messenger", href: ROUTES.messages, aliases: ["/messenger/"], ru: "Мессенджер", en: "Messenger", icon: "💬", items: [{ id: "translated-chat" }, { id: "language-exchange" }] },
  { id: "communities", href: ROUTES.communities, aliases: [ROUTES.community], ru: "Сообщества", en: "Communities", icon: "👥", items: [{ id: "paid-communities" }, { id: "crypto" }] },
  { id: "ads", href: ROUTES.ads, aliases: ["/free-classifieds/"], ru: "Объявления", en: "Classifieds", icon: "🛍", items: [] },
  { id: "services", href: ROUTES.services, ru: "Биржа услуг", en: "Services", icon: "💼", items: [{ id: "digital-goods" }] },
  { id: "dating", href: ROUTES.dating, ru: "Знакомства", en: "Dating", icon: "💞", items: [{ id: "friends" }] },
  { id: "play", href: "/play/#games", aliases: [ROUTES.cartoon, ROUTES.cartoon3d], ru: "Играть", en: "Play", icon: "🎮", items: [
    { id: "chess" }, { id: "correspondence" }, { id: "puzzles" }, { id: "tournaments" },
    { id: "crypto", ru: "Крипто-шахматы", en: "Crypto chess" },
  ] },
  { id: "world", href: ROUTES.home, aliases: ["/news/"], ru: "HiMeet Мир", en: "HiMeet World", icon: "🌍", items: [
    { id: "nft" }, { id: "token" }, { id: "earn-without-trading" }, { id: "navigator" },
  ] },
  { id: "diary", href: ROUTES.diary, ru: "Ежедневник", en: "Diary", icon: "📔", items: [], featureFlag: "NEXT_PUBLIC_FEATURE_DIARY" },
] as const;

export const NAVIGATION_REGISTRY: readonly NavigationSection[] = [
  { id: "profiles", href: "/profiles/", ru: "Люди", en: "People", icon: "👤", group: "social", access: "public", surfaces: BOTH },
  { id: "search", href: "/search/", ru: "Поиск", en: "Search", icon: "🔎", group: "social", access: "public", surfaces: BOTH },
  { id: "translated-chat", href: ROUTES.translateChat, ru: "Чат с переводом", en: "Translated chat", icon: "🌐", group: "communication", access: "public", surfaces: BOTH },
  { id: "paid-communities", href: "/paid-communities/", ru: "Платные клубы", en: "Paid communities", icon: "⭐", group: "community", access: "public", surfaces: BOTH },
  { id: "crypto", href: ROUTES.crypto, ru: "Crypto Community", en: "Crypto Community", icon: "₿", group: "web3", access: "public", surfaces: BOTH },
  { id: "digital-goods", href: "/sell-digital-goods/", ru: "Цифровые товары", en: "Digital goods", icon: "📦", group: "market", access: "public", surfaces: BOTH },
  { id: "friends", href: ROUTES.friends, ru: "Друзья", en: "Find friends", icon: "🤝", group: "social", access: "public", surfaces: BOTH },
  { id: "language-exchange", href: ROUTES.exchange, ru: "Языковой обмен", en: "Language exchange", icon: "🌐", group: "communication", access: "public", surfaces: BOTH },
  { id: "chess", href: ROUTES.chess, ru: "Шахматы", en: "Chess", icon: "♟️", group: "games", access: "public", surfaces: BOTH },
  { id: "correspondence", href: ROUTES.correspondence, ru: "Заочные шахматы", en: "Correspondence", icon: "✉️", group: "games", access: "public", surfaces: BOTH },
  { id: "puzzles", href: ROUTES.puzzles, ru: "Задачи", en: "Puzzles", icon: "🧩", group: "games", access: "public", surfaces: BOTH },
  { id: "tournaments", href: ROUTES.tournaments, ru: "Турниры", en: "Tournaments", icon: "🏆", group: "games", access: "public", surfaces: BOTH },
  { id: "nft", href: ROUTES.nft, ru: "NFT Studio", en: "NFT Studio", icon: "🎨", group: "web3", access: "public", surfaces: BOTH },
  { id: "token", href: ROUTES.token, ru: "Токен и награды", en: "Token & rewards", icon: "💰", group: "web3", aliases: ["/affiliates/", ROUTES.roadmap, ROUTES.whitepaper], access: "public", surfaces: BOTH },
  { id: "earn-without-trading", href: "/earn-crypto-without-trading/", ru: "Заработок без торговли", en: "Earn without trading", icon: "🪙", group: "web3", access: "public", surfaces: BOTH },
  { id: "navigator", href: "/navigator/", ru: "Навигатор", en: "Navigator", icon: "🧭", group: "tools", access: "public", surfaces: BOTH },
];

export function getVisibleNavigation(
  surface: "desktop" | "mobile" = "desktop",
): NavigationSection[] {
  return NAVIGATION_REGISTRY.filter((item) => item.surfaces.includes(surface));
}
