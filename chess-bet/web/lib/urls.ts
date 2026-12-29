/** Все адреса страниц сайта в одном месте. Позже, при переезде на хостинг с динамическими страницами,
 *  достаточно поменять profileUrl и postUrl, остальной код трогать не нужно. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
export const SITE_URL = "https://himeet.online";

export const ROUTES = {
  home: `${BASE}/`,
  diary: `${BASE}/diary/`,
  profile: `${BASE}/u/`,
  feed: `${BASE}/feed/`,
  messages: `${BASE}/messages/`,
  nft: `${BASE}/nft/`,
  chess: `${BASE}/chess/`,
  offlineGames: `${BASE}/offline-games/`,
  offlineServices: `${BASE}/offline-services/`,
  breathing: `${BASE}/breathing/`,
  crypto: `${BASE}/crypto/`,
  leaderboard: `${BASE}/leaderboard/`,
  faq: `${BASE}/faq/`,
  ads: `${BASE}/ads/`,
  services: `${BASE}/services/`,
  communities: `${BASE}/communities/`,
  affiliates: `${BASE}/affiliates/`,
  community: `${BASE}/community/`,
  terms: `${BASE}/terms/`,
  age: `${BASE}/age/`,
  roadmap: `${BASE}/roadmap/`,
  puzzles: `${BASE}/puzzles/`,
  cartoon: `${BASE}/cartoon/`,
  cartoon3d: `${BASE}/cartoon-3d/`,
  exchange: `${BASE}/language-exchange/`,
  correspondence: `${BASE}/correspondence-chess/`,
  android: `${BASE}/android/`,
  friends: `${BASE}/find-friends/`,
  translateChat: `${BASE}/chat-with-translation/`,
  dating: `${BASE}/dating/`,
  about: `${BASE}/about/`,
  tournaments: `${BASE}/tournaments/`,
  token: `${BASE}/token/`,
  join: `${BASE}/join/`,
  whitepaper: `${BASE}/whitepaper/`,
  transparency: `${BASE}/transparency/`,
} as const;

/** Профиль игрока: пока адрес с параметром, потом можно заменить на /u/имя/ */
export const profileUrl = (name: string) => `${BASE}/u/?name=${encodeURIComponent(name)}`;
/** Страница поста: пока адрес с параметром, потом можно заменить на /post/номер/ */
export const postUrl = (id: number | string) => `${BASE}/post/?id=${encodeURIComponent(String(id))}`;
/** Полный адрес со своим доменом (для ссылок вне сайта и для sitemap) */
export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith(BASE) && BASE ? path.slice(BASE.length) : path}`;
