/**
 * Inventory of every App Router page file in web/app at the dual-shell audit.
 * This is a route catalogue, not an access-control replacement: each page keeps
 * its existing auth, role, feature-flag, redirect and SEO guards.
 */
import { BASE } from "@/lib/urls";

export type ShellMode = "himeet" | "diary";
export type AppRouteKind = "primary" | "supporting" | "utility" | "legal" | "admin" | "private";
export type AppRouteGroup =
  | "social" | "communication" | "community" | "market" | "games"
  | "web3" | "world" | "diary" | "information" | "account" | "admin" | "legal";

export type AppRoute = {
  id: string;
  path: string;
  group: AppRouteGroup;
  kind: AppRouteKind;
  shells: readonly ShellMode[];
  access: "page-defined" | "admin-page-defined" | "diary-session";
  featureFlag?: string;
};

const BOTH: readonly ShellMode[] = ["himeet", "diary"];
const route = (
  id: string,
  path: string,
  group: AppRouteGroup,
  kind: AppRouteKind = "supporting",
  access: AppRoute["access"] = "page-defined",
  featureFlag?: string,
): AppRoute => ({ id, path, group, kind, shells: BOTH, access, ...(featureFlag ? { featureFlag } : {}) });

/** App Router route catalogue; Blogger pages are Diary-owned tools behind the Diary feature flag. */
export const APP_ROUTE_REGISTRY: readonly AppRoute[] = [
  route("locale-home", "/[locale]/", "information", "supporting"),
  route("locale-token", "/[locale]/token/", "web3", "supporting"),
  route("home", "/", "world", "primary"),
  route("about", "/about/", "information", "utility"),
  route("admin-income", "/admin/income/", "admin", "admin", "admin-page-defined"),
  route("admin-home", "/admin/", "admin", "admin", "admin-page-defined"),
  route("admin-promos", "/admin/promos/", "admin", "admin", "admin-page-defined"),
  route("admin-shop-payouts", "/admin/shop-payouts/", "admin", "admin", "admin-page-defined"),
  route("ad-item", "/ads/item/", "market", "supporting"),
  route("ads", "/ads/", "market", "primary"),
  route("affiliates", "/affiliates/", "web3", "supporting"),
  route("age", "/age/", "legal", "legal"),
  route("android", "/android/", "information", "utility"),
  route("book-get", "/book/get/", "market", "supporting"),
  route("book", "/book/", "market", "supporting"),
  route("book-partner", "/book/partner/", "market", "supporting"),
  route("breathing", "/breathing/", "games", "supporting"),
  route("cartoon-3d", "/cartoon-3d/", "games", "supporting"),
  route("cartoon", "/cartoon/", "games", "supporting"),
  route("translated-chat", "/chat-with-translation/", "communication", "primary"),
  route("chess", "/chess/", "games", "primary"),
  route("community-create", "/communities/new/", "community", "supporting"),
  route("communities", "/communities/", "community", "primary"),
  route("community", "/community/", "community", "supporting"),
  route("correspondence-chess", "/correspondence-chess/", "games", "primary"),
  route("creator-guide", "/creator-guide/", "information", "utility"),
  route("crypto", "/crypto/", "web3", "primary"),
  route("dating", "/dating/", "social", "primary"),
  route("diary", "/diary/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-dashboard", "/app/blogger/dashboard/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-content", "/app/blogger/content/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-communities", "/app/blogger/communities/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-publish", "/app/blogger/publish/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-analytics", "/app/blogger/analytics/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-accounts", "/app/blogger/accounts/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("blogger-settings", "/app/blogger/settings/", "diary", "private", "diary-session", "NEXT_PUBLIC_FEATURE_DIARY"),
  route("earn-crypto-without-trading", "/earn-crypto-without-trading/", "web3", "supporting"),
  route("faq", "/faq/", "information", "utility"),
  route("feed", "/feed/", "social", "primary"),
  route("find-friends", "/find-friends/", "social", "primary"),
  route("free-classifieds", "/free-classifieds/", "market", "supporting"),
  route("invite", "/i/", "account", "supporting"),
  route("join", "/join/", "account", "supporting"),
  route("language-exchange", "/language-exchange/", "communication", "primary"),
  route("messages", "/messages/", "communication", "primary"),
  route("messenger", "/messenger/", "communication", "supporting"),
  route("navigator-category", "/navigator/[category]/", "world", "supporting"),
  route("navigator", "/navigator/", "world", "primary"),
  route("news", "/news/", "world", "primary"),
  route("nft", "/nft/", "web3", "primary"),
  route("offer", "/offer/", "market", "supporting"),
  route("offline-games", "/offline-games/", "games", "primary"),
  route("offline-services", "/offline-services/", "games", "primary"),
  route("offline-services-meditation", "/offline-services/meditation/", "games", "supporting"),
  route("offline-services-sounds", "/offline-services/sounds/", "games", "supporting"),
  route("offline-services-eyes", "/offline-services/eyes/", "games", "supporting"),
  route("offline-services-back", "/offline-services/back/", "games", "supporting"),
  route("offline-services-media", "/offline-services/media/", "games", "supporting"),
  route("paid-communities", "/paid-communities/", "community", "primary"),
  route("partner", "/partner/", "information", "utility"),
  route("play", "/play/", "games", "primary"),
  route("post", "/post/", "social", "supporting"),
  route("preview", "/preview/", "information", "utility"),
  route("privacy", "/privacy/", "legal", "legal"),
  route("product", "/product/", "market", "supporting"),
  route("profiles", "/profiles/", "social", "primary"),
  route("puzzles", "/puzzles/", "games", "primary"),
  route("roadmap", "/roadmap/", "web3", "supporting"),
  route("search", "/search/", "social", "primary"),
  route("sell-digital-goods", "/sell-digital-goods/", "market", "primary"),
  route("services", "/services/", "market", "primary"),
  route("settings", "/settings/", "account", "utility"),
  route("social-feed", "/social-feed/", "social", "supporting"),
  route("terms", "/terms/", "legal", "legal"),
  route("token", "/token/", "web3", "primary"),
  route("tournaments", "/tournaments/", "games", "primary"),
  route("transparency", "/transparency/", "information", "utility"),
  route("profile", "/u/", "social", "supporting"),
  route("whitepaper", "/whitepaper/", "web3", "supporting"),
];


/** Canonical href resolver used by the shared HiMeet navigation. */
export function hrefForAppRoute(id: string): string {
  const entry = APP_ROUTE_REGISTRY.find((item) => item.id === id);
  if (!entry) throw new Error(`Unknown App Router route id: ${id}`);
  const base = BASE && BASE !== "/" ? (BASE.endsWith("/") ? BASE.slice(0, -1) : BASE) : "";
  return entry.path === "/" ? `${base}/` : `${base}${entry.path}`;
}

/** Match only real registered routes; dynamic Next.js segments match one path segment. */
export function findAppRoute(pathname: string): AppRoute | undefined {
  const cleanPath = (() => {
    const path = pathname.split(/[?#]/, 1)[0] || "/";
    const basePrefix = BASE ? (BASE.endsWith("/") ? BASE : BASE + "/") : "";
    const hasBase = Boolean(BASE) && (path === BASE || path.startsWith(basePrefix));
    const withoutBase = hasBase ? path.slice(BASE.length) || "/" : path;
    return withoutBase.endsWith("/") ? withoutBase : withoutBase + "/";
  })();

  return APP_ROUTE_REGISTRY.find((entry) => {
    const pattern = entry.path
      .split("/")
      .map((segment) => segment.startsWith("[") && segment.endsWith("]") ? "[^/]+" : segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("/");
    return new RegExp("^" + pattern + "$").test(cleanPath);
  });
}

export function isRouteAvailableInShell(pathname: string, mode: ShellMode): boolean {
  const entry = findAppRoute(pathname);
  if (!entry || !entry.shells.includes(mode)) return false;
  if (entry.id !== "diary" && entry.featureFlag === "NEXT_PUBLIC_FEATURE_DIARY" && process.env.NEXT_PUBLIC_FEATURE_DIARY !== "true") return false;
  return true;
}
