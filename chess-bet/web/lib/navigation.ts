/**
 * Единый реестр пользовательской навигации HiMeet.
 *
 * Сюда включаются только реальные продуктовые маршруты. Маркетинговые,
 * юридические, административные и служебные страницы остаются вне главного меню.
 * Diary и HiMeet используют один и тот же список; отдельные страницы и API не копируются.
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

export const NAVIGATION_REGISTRY: readonly NavigationSection[] = [
  { id: "diary", href: ROUTES.diary, ru: "Ежедневник", en: "Diary", icon: "📔", group: "tools", featureFlag: "NEXT_PUBLIC_FEATURE_DIARY", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "feed", href: ROUTES.feed, ru: "Лента", en: "Feed", icon: "📰", group: "social", aliases: ["/social-feed/"], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "profiles", href: "/profiles/", ru: "Люди", en: "People", icon: "👤", group: "social", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "search", href: "/search/", ru: "Поиск", en: "Search", icon: "🔎", group: "social", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "messages", href: ROUTES.messages, ru: "Мессенджер", en: "Messenger", icon: "💬", group: "communication", aliases: ["/messenger/"], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "translated-chat", href: ROUTES.translateChat, ru: "Чат с переводом", en: "Translated chat", icon: "🌐", group: "communication", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "communities", href: ROUTES.communities, ru: "Сообщества", en: "Communities", icon: "👥", group: "community", aliases: [ROUTES.community], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "paid-communities", href: "/paid-communities/", ru: "Платные клубы", en: "Paid communities", icon: "⭐", group: "community", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "ads", href: ROUTES.ads, ru: "Объявления", en: "Classifieds", icon: "🛍", group: "market", aliases: ["/free-classifieds/"], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "services", href: ROUTES.services, ru: "Биржа услуг", en: "Services", icon: "💼", group: "market", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "digital-goods", href: "/sell-digital-goods/", ru: "Цифровые товары", en: "Digital goods", icon: "📦", group: "market", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "dating", href: ROUTES.dating, ru: "Знакомства", en: "Dating", icon: "💞", group: "social", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "friends", href: ROUTES.friends, ru: "Друзья", en: "Find friends", icon: "🤝", group: "social", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "language-exchange", href: ROUTES.exchange, ru: "Языковой обмен", en: "Language exchange", icon: "🌐", group: "communication", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "play", href: "/play/#games", ru: "Игры", en: "Play", icon: "🎮", group: "games", aliases: [ROUTES.cartoon, ROUTES.cartoon3d], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "chess", href: ROUTES.chess, ru: "Шахматы", en: "Chess", icon: "♟️", group: "games", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "correspondence", href: ROUTES.correspondence, ru: "Заочные шахматы", en: "Correspondence", icon: "✉️", group: "games", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "puzzles", href: ROUTES.puzzles, ru: "Задачи", en: "Puzzles", icon: "🧩", group: "games", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "tournaments", href: ROUTES.tournaments, ru: "Турниры", en: "Tournaments", icon: "🏆", group: "games", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "crypto", href: ROUTES.crypto, ru: "Crypto Community", en: "Crypto Community", icon: "₿", group: "web3", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "nft", href: ROUTES.nft, ru: "NFT Studio", en: "NFT Studio", icon: "🎨", group: "web3", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "token", href: ROUTES.token, ru: "Токен и награды", en: "Token & rewards", icon: "💰", group: "web3", aliases: ["/affiliates/", ROUTES.roadmap, ROUTES.whitepaper], access: "public", surfaces: ["desktop", "mobile"] },
  { id: "earn-without-trading", href: "/earn-crypto-without-trading/", ru: "Заработок без торговли", en: "Earn without trading", icon: "🪙", group: "web3", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "world-news", href: "/news/", ru: "HiMeet World", en: "HiMeet World", icon: "🌍", group: "tools", access: "public", surfaces: ["desktop", "mobile"] },
  { id: "navigator", href: "/navigator/", ru: "Навигатор", en: "Navigator", icon: "🧭", group: "tools", access: "public", surfaces: ["desktop", "mobile"] },
] as const;

export function getVisibleNavigation(
  surface: "desktop" | "mobile" = "desktop",
  flags: Record<string, boolean> = {},
): NavigationSection[] {
  return NAVIGATION_REGISTRY.filter((item) =>
    item.surfaces.includes(surface) &&
    (!item.featureFlag || flags[item.featureFlag] === true)
  );
}
