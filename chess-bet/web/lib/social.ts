"use client";
// Запросы сайта к соцсети на сервере. Вход общий с сайтом: одна подпись кошелька даёт токен на 14 дней (lib/session.ts).
import { useCallback, useEffect, useRef, useState } from "react";
import { useActiveAccount, useActiveWallet, useDisconnect } from "thirdweb/react";
import { API_URL } from "./config";
import { dropToken, ensureToken, getToken, lastAddr } from "./session";
import { needsTap } from "./signmode";

export type SUser = {
  name: string; bio: string; country: string; link: string; avatar: string; banner: string; joined: number; langs?: string[]; interests?: string[]; socials?: Record<string, string>;
  following: number; followers: number; posts: number; me: boolean; follows: boolean; followsMe?: boolean; presence?: number; addr?: string;
};
export type SPost = { id: number; edited: number; text: string; media: string[]; link?: string; created: number; user: { name: string; avatar: string }; likes: number; liked: boolean; comments?: number };

/** Признак «не входить автоматически»: ставится, если игрок отказался от подписи или нажал «Выйти» (до закрытия вкладки) */
export const AUTO_OFF = "cb_autologin_off";
export const SESSION_EVENT = "cb-session";

/** Токен для запросов: «адрес|токен». Так компонентам не нужно знать, как устроен вход */
const pack = (addr: string, t: string) => `${addr.toLowerCase()}|${t}`;
export const tokenFor = (addr?: string): string => {
  if (addr) {
    // Подключённый кошелёк — единственный источник личности. Чужой сохранённый токен здесь показывать нельзя:
    // иначе после Telegram-входа новый кошелёк видел бы профиль прежнего аккаунта до своей подписи.
    const own = getToken(addr);
    return own ? pack(addr, own) : "";
  }
  // Кошелёк после перехода между разделами ещё не подключился заново, а вход уже есть — берём последний сохранённый
  const last = lastAddr();
  const t = last ? getToken(last) : null;
  return t ? pack(last, t) : "";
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
export const publish = (token: string, text: string, media: string[] = [], link = "") => call<{ post: SPost }>("/api/post", { token, post: { text, media, link } }).then((r) => r.post);
export const editPost = (token: string, id: number, text: string) => call<{ post: SPost }>("/api/post/edit", { token, post: { id, text } }).then((r) => r.post);
export const like = (token: string, id: number, on: boolean) => call<{ likes: number; liked: boolean }>("/api/like", { token, post: { id, on } });
export const removePost = (token: string, id: number) => call<unknown>("/api/delete", { token, post: { id } });

/** Текст ошибки сервера для человека */
export function errText(e: unknown, ru: boolean): string {
  const m = (e as Error)?.message || "error";
  const t: Record<string, [string, string]> = {
    auth: ["Войдите, подписав сообщение кошельком", "Sign in with your wallet first"],
    bad_name: ["Ник: 3–20 символов, латиница, цифры и _", "Name: 3–20 chars, letters, digits and _"],
    name_taken: ["Этот ник занят", "This name is taken"],
    bad_social: ["Не удалось распознать ссылку: укажите @имя или ссылку на профиль (Telegram, VK, X, Instagram)", "Could not read the link: enter @name or a profile link (Telegram, VK, X, Instagram)"],
    bad_link: ["Ссылка должна начинаться с https://", "Link must start with https://"],
    empty: ["Напишите текст, добавьте фото, видео или ссылку", "Write something or add a photo, video or link"],
    bad_video: ["Видео: файл MP4 или WebM до 40 МБ", "Video: an MP4 or WebM file up to 40 MB"],
    too_big: ["Файл слишком большой", "The file is too large"],
    slow_down: ["Слишком часто, подождите минуту", "Too fast, wait a minute"],
    not_found: ["Не найдено", "Not found"],
    banned: ["Аккаунт заблокирован", "Account is blocked"],
    stale: ["Кошелёк не ответил: подключение устарело. Подключите кошелёк заново и подтвердите подпись", "The wallet did not respond: the connection is stale. Connect your wallet again and confirm the signature"],
    expired: ["Время подписи вышло, повторите", "Signature expired, try again"],
    bad_signature: ["Сервер не принял подпись этого кошелька. Попробуйте другой кошелёк или вход по почте", "The server did not accept this wallet's signature. Try another wallet or email sign-in"],
    bad_time: ["Часы на устройстве неверны: включите автоматическое время и повторите", "Your device clock is wrong: turn on automatic time and try again"],
    origin: ["Сайт открыт с неразрешённого адреса. Откройте https://himeet.online", "The site is opened from a disallowed address. Open https://himeet.online"],
    network: ["Нет связи с сервером. Проверьте интернет и повторите", "Cannot reach the server. Check your connection and try again"],
  };
  return t[m] ? t[m][ru ? 0 : 1] : m.slice(0, 120);
}

/** Хук: текущий кошелёк, токен входа, «Войти» и «Выйти». Вход один на весь сайт (одна подпись на 14 дней) */
export function useSocial() {
  const account = useActiveAccount();
  const wallet = useActiveWallet();
  const { disconnect } = useDisconnect();
  const addr = account?.address;
  const [token, setToken] = useState("");
  const [me, setMe] = useState<SUser | null>(null);
  const [meFor, setMeFor] = useState("");
  const [busy, setBusy] = useState(false);
  // Номер запроса: ответ старого профиля не должен перезаписать экран после смены кошелька
  const reqRef = useRef(0);
  // Кошелёк и аккаунт thirdweb могут быть новым объектом на каждый рендер, а перезапрашивать профиль нужно только при смене адреса
  const accRef = useRef(account); accRef.current = account;
  const walletRef = useRef(wallet); walletRef.current = wallet;

  const refresh = useCallback(() => {
    const seq = ++reqRef.current;
    const t = tokenFor(addr);
    setToken(t);
    if (!t) { setMe(null); setMeFor(""); return; }
    getMe(t).then((u) => {
      if (reqRef.current !== seq) return;
      setMe(u); setMeFor(t);
    }).catch((e) => {
      if (reqRef.current !== seq) return;
      setMe(null); setMeFor("");
      if ((e as Error)?.message !== "auth") return; // сеть или сервер недоступны — вход не трогаем
      // Сервер не узнал токен (например, его хранилище сессий очистилось). Молча просим одну автоматическую подпись,
      // чтобы человек не оказывался «вышедшим» из профиля. Отказ от входа и режим «Выйти» уважаем.
      const acc = accRef.current;
      const dirty = (cur: string) => (cur === t ? "" : cur); // не сбрасываем токен, если он уже обновлён другим запросом
      let heal = !!acc;
      if (heal) { try { if (sessionStorage.getItem(AUTO_OFF)) heal = false; } catch { /* без хранилища */ } }
      if (heal && needsTap(walletRef.current?.id)) heal = false;
      if (!heal) {
        const la = lastAddr();
        if (la) dropToken(la);
        setToken(dirty);
        return;
      }
      dropToken(acc!.address);
      ensureToken(acc!).then((nt) => {
        if (reqRef.current !== seq) return;
        if (nt) window.dispatchEvent(new Event(SESSION_EVENT));
        else setToken(dirty);
      }).catch(() => { if (reqRef.current === seq) setToken(dirty); });
    });
  }, [addr]);
  useEffect(() => {
    refresh();
    window.addEventListener(SESSION_EVENT, refresh);
    return () => window.removeEventListener(SESSION_EVENT, refresh);
  }, [refresh]);

  const signIn = useCallback(async () => {
    if (!account) throw new Error("auth");
    setBusy(true);
    try {
      try { sessionStorage.removeItem(AUTO_OFF); } catch { /* без хранилища */ }
      const t = await ensureToken(account); // одна подпись на 14 дней
      if (!t) throw new Error("auth");
      const full = pack(account.address, t);
      setToken(full);
      setMe(null);
      setMeFor(full);
      setMe(await getMe(full));
      window.dispatchEvent(new Event(SESSION_EVENT));
      return full;
    } finally { setBusy(false); }
  }, [account]);
  const signOut = useCallback(() => {
    const a = addr || lastAddr(); // после перехода кошелёк может быть ещё не подключён, а вход — из сохранённого адреса
    if (a) dropToken(a);
    try { sessionStorage.setItem(AUTO_OFF, "1"); } catch { /* без хранилища */ }
    setToken(""); setMe(null); setMeFor("");
    // Выход из профиля должен отключать и кошелёк, иначе после перезапуска приложения autoConnect снова войдёт в тот же аккаунт.
    if (wallet) { try { disconnect(wallet); } catch { /* уже отключён */ } }
    window.dispatchEvent(new Event(SESSION_EVENT));
  }, [addr, wallet, disconnect]);

  // Пока эффект не обновил состояние после смены кошелька, не показываем токен и профиль другого адреса
  const currentToken = addr && token && token.split("|")[0] !== addr.toLowerCase() ? "" : token;
  const currentMe = currentToken && meFor === currentToken ? me : null;
  return { addr, token: currentToken, me: currentMe, setMe, busy, signIn, signOut, signedIn: !!currentToken };
}
