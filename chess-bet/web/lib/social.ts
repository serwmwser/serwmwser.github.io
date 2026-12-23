"use client";
// Общая сессия профиля HiMeet: соцвход подтверждается JWT Thirdweb, внешний кошелёк может использовать SIWE.
import { useCallback, useEffect, useRef, useState } from "react";
import { useActiveAccount, useActiveWallet, useActiveWalletConnectionStatus, useAuthToken } from "thirdweb/react";
import { API_URL } from "./config";
import { dropToken, ensureToken, getToken, saveToken } from "./session";

export type SUser = {
  name: string; bio: string; country: string; link: string; avatar: string; banner: string; joined: number; langs?: string[]; interests?: string[]; socials?: Record<string, string>;
  following: number; followers: number; posts: number; me: boolean; follows: boolean; followsMe?: boolean; presence?: number; addr?: string;
};
export type SPost = { id: number; edited: number; text: string; media: string[]; created: number; user: { name: string; avatar: string }; likes: number; liked: boolean; comments?: number };

/** Признак «не входить автоматически»: ставится, если игрок отказался от подписи или нажал «Выйти» (до закрытия вкладки) */
export const AUTO_OFF = "cb_autologin_off";
export const SESSION_EVENT = "cb-session";

/** Токен для запросов: «адрес|токен». Так компонентам не нужно знать, как устроен вход */
const pack = (addr: string, t: string) => `${addr.toLowerCase()}|${t}`;
export const tokenFor = (addr?: string): string => {
  if (!addr) return "";
  const t = getToken(addr);
  return t ? pack(addr, t) : "";
};

async function call<T>(path: string, opt: { post?: unknown; token?: string } = {}): Promise<T> {
  const [wallet, tok] = (opt.token || "").split("|");
  const r = await fetch(`${API_URL}${path}`, {
    method: opt.post !== undefined ? "POST" : "GET",
    cache: "no-store",
    headers: {
      ...(opt.post !== undefined ? { "content-type": "application/json" } : {}),
      ...(tok ? { authorization: `Bearer ${tok}`, "x-wallet": wallet } : {}),
    },
    body: opt.post !== undefined ? JSON.stringify(opt.post) : undefined,
  });
  const j = (await r.json()) as { ok: boolean; error?: string } & T;
  if (!j.ok) throw new Error(j.error || "error");
  return j;
}

export const getUser = (name: string, token = "") => call<{ user: SUser }>(`/api/user?name=${encodeURIComponent(name)}`, { token }).then((r) => r.user);
export const getMe = (token: string) => call<{ user: SUser }>("/api/user", { token }).then((r) => r.user);
export const getPost = (id: number | string, token = "") => call<{ post: SPost }>(`/api/post?id=${encodeURIComponent(String(id))}`, { token }).then((r) => r.post);
export const getPosts = (name: string, before = 0, token = "") =>
  call<{ posts: SPost[] }>(`/api/posts?name=${encodeURIComponent(name)}${before ? `&before=${before}` : ""}`, { token }).then((r) => r.posts);
export const getAll = (before = 0, token = "") => call<{ posts: SPost[] }>(`/api/posts${before ? `?before=${before}` : ""}`, { token }).then((r) => r.posts);
export const getFeed = (token: string, before = 0) => call<{ posts: SPost[] }>(`/api/feed${before ? `?before=${before}` : ""}`, { token }).then((r) => r.posts);
/** HiMeet langs: языки, которые можно выбрать в профиле (код, по-русски, по-английски) */
export const LANGS: [string, string, string][] = [
  ["en", "Английский", "English"], ["ru", "Русский", "Russian"], ["es", "Испанский", "Spanish"], ["de", "Немецкий", "German"], ["fr", "Французский", "French"],
  ["it", "Итальянский", "Italian"], ["pt", "Португальский", "Portuguese"], ["zh", "Китайский", "Chinese"], ["ja", "Японский", "Japanese"], ["ko", "Корейский", "Korean"],
  ["ar", "Арабский", "Arabic"], ["tr", "Турецкий", "Turkish"], ["pl", "Польский", "Polish"], ["uk", "Украинский", "Ukrainian"], ["hi", "Хинди", "Hindi"],
];
/** HiMeet interests: интересы для профиля (код, эмодзи, по-русски, по-английски) */
export const INTERESTS: [string, string, string, string][] = [
  ["travel", "✈️", "Путешествия", "Travel"], ["music", "🎵", "Музыка", "Music"], ["movies", "🎬", "Кино", "Movies"], ["books", "📚", "Книги", "Books"],
  ["sport", "⚽", "Спорт", "Sports"], ["games", "🎮", "Игры", "Games"], ["chess", "♟️", "Шахматы", "Chess"], ["food", "🍜", "Еда", "Food"],
  ["art", "🎨", "Искусство", "Art"], ["tech", "💻", "Технологии", "Tech"], ["photo", "📷", "Фото", "Photo"], ["nature", "🌿", "Природа", "Nature"],
];
export const findPeople = (q: string, lang = "") => call<{ users: { name: string; avatar: string; bio: string; langs?: string[]; presence?: number }[] }>(`/api/people?q=${encodeURIComponent(q)}${lang ? `&lang=${encodeURIComponent(lang)}` : ""}`).then((r) => r.users);

export const saveProfile = (token: string, p: Partial<Pick<SUser, "name" | "bio" | "country" | "link" | "avatar" | "banner" | "langs" | "interests" | "socials">>) =>
  call<{ user: SUser }>("/api/profile", { token, post: p }).then((r) => r.user);
export const follow = (token: string, name: string, on: boolean) => call<{ user: SUser }>("/api/follow", { token, post: { name, on } }).then((r) => r.user);
export const publish = (token: string, text: string, media: string[] = []) => call<{ post: SPost }>("/api/post", { token, post: { text, media } }).then((r) => r.post);
export const editPost = (token: string, id: number, text: string) => call<{ post: SPost }>("/api/post/edit", { token, post: { id, text } }).then((r) => r.post);
export const like = (token: string, id: number, on: boolean) => call<{ likes: number; liked: boolean }>("/api/like", { token, post: { id, on } });
export const removePost = (token: string, id: number) => call<unknown>("/api/delete", { token, post: { id } });

/** Текст ошибки сервера для человека */
export function errText(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message || "error";
  const t: Record<string, [string, string]> = {
    auth: ["Войдите в профиль HiMeet", "Sign in to your HiMeet profile"],
    bad_name: ["Ник: 3–20 символов, латиница, цифры и _", "Name: 3–20 chars, letters, digits and _"],
    name_taken: ["Этот ник занят", "This name is taken"],
    bad_social: ["Не удалось распознать ссылку: укажите @имя или ссылку на профиль (Telegram, VK, X, Instagram)", "Could not read the link: enter @name or a profile link (Telegram, VK, X, Instagram)"],
    bad_link: ["Ссылка должна начинаться с https://", "Link must start with https://"],
    empty: ["Напишите текст или добавьте фото", "Write something or add a photo"],
    slow_down: ["Слишком часто, подождите минуту", "Too fast, wait a minute"],
    not_found: ["Не найдено", "Not found"],
    banned: ["Аккаунт заблокирован", "Account is blocked"],
    stale: ["Подключение устарело. Повторите вход в HiMeet", "The session expired. Sign in to HiMeet again"],
    expired: ["Время подписи вышло, повторите", "Signature expired, try again"],
    bad_signature: ["Сервер не принял подпись этого кошелька. Попробуйте другой кошелёк или вход по почте", "The server did not accept this wallet's signature. Try another wallet or email sign-in"],
    bad_time: ["Часы на устройстве неверны: включите автоматическое время и повторите", "Your device clock is wrong: turn on automatic time and try again"],
    origin: ["Сайт открыт с неразрешённого адреса. Откройте https://himeet.online", "The site is opened from a disallowed address. Open https://himeet.online"],
    network: ["Нет связи с сервером. Проверьте интернет и повторите", "Cannot reach the server. Check your connection and try again"],
    social_auth_unavailable: ["Не удалось проверить сессию HiMeet. Повторите попытку позже", "Could not verify your HiMeet session. Please try again later"],
    bad_auth_token: ["Сессия HiMeet недействительна. Войдите в профиль снова", "Your HiMeet session is invalid. Sign in again"],
    auth_identity_mismatch: ["Не удалось сопоставить сессию с текущим профилем", "Could not match the session to the current profile"],
  };
  return t[m] ? t[m][ru ? 0 : 1] : m.slice(0, 120);
}

/** Обмен подтверждённого JWT социального входа на внутреннюю сессию HiMeet. */
async function exchangeSocialAuth(authToken: string): Promise<{ address: string; token: string; exp: number }> {
  const response = await fetch(API_URL + "/session/social", { method: "POST", headers: { "content-type": "application/json" }, cache: "no-store", body: JSON.stringify({ authToken }) });
  const result = await response.json() as { ok?: boolean; address?: string; token?: string; exp?: number; error?: string };
  if (!response.ok || !result.ok || !result.address || !result.token || !result.exp) throw new Error(result.error || "social_auth_unavailable");
  return { address: result.address, token: result.token, exp: result.exp };
}
export function useSocial() {
  const account = useActiveAccount();
  const connectionStatus = useActiveWalletConnectionStatus();
  const activeWallet = useActiveWallet();
  const isInAppWallet = activeWallet?.id === "inApp";
  const thirdwebAuthToken = useAuthToken();
  const addr = account?.address;
  const exchangeInFlight = useRef("");
  const [token, setToken] = useState("");
  const [me, setMe] = useState<SUser | null>(null);
  const [busy, setBusy] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState("");
  const refresh = useCallback(() => {
    if (connectionStatus === "connecting" || connectionStatus === "unknown") { setAuthReady(false); return; }
    // A cached HiMeet token is not proof that the HiMeet profile is still logged in.
    // Require a live Thirdweb connection; for in-app/social auth, also require its current JWT.
    if (connectionStatus !== "connected" || !addr) {
      setToken(""); setMe(null); setAuthError(""); setAuthReady(true); return;
    }
    const saved = tokenFor(addr);
    if (!isInAppWallet && saved) {
      setToken(saved); setAuthError(""); setAuthReady(true);
      getMe(saved).then(setMe).catch(() => { setMe(null); dropToken(addr); setToken(""); });
      return;
    }
    setToken(""); setMe(null);
    let optedOut = false;
    try { optedOut = sessionStorage.getItem(AUTO_OFF) === "1"; } catch {}
    // An in-app wallet without a current auth JWT is not an authenticated HiMeet profile.
    if (isInAppWallet && !thirdwebAuthToken) {
      setAuthError(""); setAuthReady(true); return;
    }
    if (thirdwebAuthToken && !optedOut) {
      const marker = addr.toLowerCase() + ":" + thirdwebAuthToken.slice(-24);
      setAuthReady(false);
      if (exchangeInFlight.current === marker) return;
      exchangeInFlight.current = marker;
      void exchangeSocialAuth(thirdwebAuthToken).then(async (session) => {
        if (session.address.toLowerCase() !== addr.toLowerCase()) throw new Error("auth_identity_mismatch");
        saveToken(session.address, session.token, session.exp);
        const full = pack(session.address, session.token);
        setToken(full); setAuthError(""); setAuthReady(true);
        try { setMe(await getMe(full)); } catch { setMe(null); }
        window.dispatchEvent(new Event(SESSION_EVENT));
      }).catch((error) => {
        exchangeInFlight.current = "";
        setAuthError((error as Error).message || "social_auth_unavailable");
        setAuthReady(true);
      });
      return;
    }
    setAuthError(""); setAuthReady(true);
  }, [addr, connectionStatus, isInAppWallet, thirdwebAuthToken]);
  useEffect(() => {
    refresh();
    window.addEventListener(SESSION_EVENT, refresh);
    return () => window.removeEventListener(SESSION_EVENT, refresh);
  }, [refresh]);
  const signIn = useCallback(async () => {
    if (!account) throw new Error("auth");
    setBusy(true); setAuthError("");
    try {
      try { sessionStorage.removeItem(AUTO_OFF); } catch {}
      let full: string;
      if (isInAppWallet && !thirdwebAuthToken) throw new Error("social_auth_unavailable");
      if (thirdwebAuthToken) {
        const session = await exchangeSocialAuth(thirdwebAuthToken);
        if (session.address.toLowerCase() !== account.address.toLowerCase()) throw new Error("auth_identity_mismatch");
        saveToken(session.address, session.token, session.exp);
        full = pack(session.address, session.token);
      } else {
        const signedToken = await ensureToken(account);
        if (!signedToken) throw new Error("auth");
        full = pack(account.address, signedToken);
      }
      setToken(full); setMe(await getMe(full)); setAuthReady(true);
      window.dispatchEvent(new Event(SESSION_EVENT));
      return full;
    } catch (error) { setAuthError((error as Error).message || "auth"); throw error; }
    finally { setBusy(false); }
  }, [account, isInAppWallet, thirdwebAuthToken]);
  const signOut = useCallback(() => {
    if (addr) dropToken(addr);
    try { sessionStorage.setItem(AUTO_OFF, "1"); } catch {}
    setToken(""); setMe(null); setAuthError("");
    window.dispatchEvent(new Event(SESSION_EVENT));
  }, [addr]);
  return { addr, token, me, setMe, busy, authReady, authError, signIn, signOut, signedIn: !!token };
}
