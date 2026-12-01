"use client";
import { useEffect, useRef, useState } from "react";
import { useActiveAccount } from "thirdweb/react";
import BotGame from "@/components/BotGame";
import BottomNav, { Tab } from "@/components/BottomNav";
import RefBanner from "@/components/RefBanner";
import FriendCard from "@/components/FriendCard";
import LobbyLinks from "@/components/LobbyLinks";
import Roadmap from "@/components/Roadmap";
import FriendGame from "@/components/FriendGame";
import MyFriendRooms from "@/components/MyFriendRooms";
import PieceShowcase from "@/components/PieceShowcase";
import AppDownload from "@/components/AppDownload";
import InviteFriend from "@/components/InviteFriend";
import TelegramCard from "@/components/TelegramCard";
import SeoAbout from "@/components/SeoAbout";
import SiteFooter from "@/components/SiteFooter";
import NftStudio from "@/components/NftStudio";
import type { Color } from "@/lib/room";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import Earn from "@/components/Earn";
import FaucetBar from "@/components/FaucetBar";
import Hero from "@/components/Hero";
import HomeTiles from "@/components/HomeTiles";
import Invite from "@/components/Invite";
import Lobby from "@/components/Lobby";
import CorrLobby from "@/components/CorrLobby";
import OnlineGame from "@/components/OnlineGame";
import { WaitingSplash } from "@/components/Splash";
import Profile from "@/components/Profile";
import Landing from "@/components/Landing";
import PromoStrip from "@/components/PromoStrip";
import FounderBanner from "@/components/FounderBanner";
import { fetchMine } from "@/lib/api";
import { TERMS_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { captureRef, registerRef } from "@/lib/ref";
import { cartoonBot, useBotActive } from "@/lib/botStore";

/** Сигнал о начале партии: звук, вибрация, системное уведомление и заголовок вкладки, если она в фоне */
function alertJoin(title: string, body: string) {
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* не поддерживается */ }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AC) {
      const ctx = new AC(); const o = ctx.createOscillator(); const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination); o.type = "sine"; o.frequency.value = 880; g.gain.value = 0.08;
      o.frequency.setValueAtTime(1175, ctx.currentTime + 0.15);
      o.start(); o.stop(ctx.currentTime + 0.35);
    }
  } catch { /* звук заблокирован браузером */ }
  try {
    if (document.hidden) {
      if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body });
      const old = document.title;
      document.title = "♞ " + title;
      const back = () => { if (!document.hidden) { document.title = old; document.removeEventListener("visibilitychange", back); } };
      document.addEventListener("visibilitychange", back);
    }
  } catch { /* уведомления недоступны */ }
}

function AppHome() {
  const { t, toast, lang } = useApp();
  const ru = lang === "ru";
  const notified = useRef<number | null>(null);
  const [notifPerm, setNotifPerm] = useState<string>("unsupported");
  useEffect(() => { setNotifPerm("Notification" in window ? Notification.permission : "unsupported"); }, []);
  const account = useActiveAccount();
  const [tab, setTab] = useState<Tab>("lobby");
  const [gamesOpen, setGamesOpen] = useState(false); // блок «Играть в шахматы»
  const [betsOpen, setBetsOpen] = useState(false); // блок «Ставки в USDC»
  const [corrOpen, setCorrOpen] = useState(false); // блок «Партии по переписке»
  const [corrId, setCorrId] = useState(""); // партия по переписке, открытая по ссылке из уведомления
  const [moreOpen, setMoreOpen] = useState(false); // блок «Ещё»
  const openGames = () => {
    setGamesOpen(true);
    setTimeout(() => document.getElementById("games")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  useEffect(() => {
    const h = () => { if (location.hash === "#games") openGames(); };
    h();
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  const [gid, setGid] = useState<number | null>(null);
  const [openCount, setOpenCount] = useState(0);
  const [cartMode, setCartMode] = useState<"bot" | "arena">("bot");
  const [inviteId, setInviteId] = useState<number | null>(null);
  const [friend, setFriend] = useState<{ room: string | null; color: Color | "r"; minutes: number; n: number } | null>(null); // бесплатная партия с другом
  const addr = account?.address.toLowerCase();
  const botActive = useBotActive();
  const cartActive = cartoonBot.useBotActive();
  const openRoom = (id: string) => { setFriend((f) => ({ room: id, color: "r", minutes: 60, n: (f?.n ?? 0) + 1 })); setTab("friend"); }; // вернуться в свою бесплатную партию

  useEffect(() => { captureRef(); }, []);
  useEffect(() => { if (account) void registerRef(account as never); }, [account]);

  // Ссылка-приглашение: /?game=ID (для приватных игр ключ в #k=...)
  useEffect(() => {
    const p = new URLSearchParams(location.search).get("game");
    if (p && /^\d+$/.test(p)) setInviteId(Number(p));
    if (new URLSearchParams(location.search).get("tab") === "chat") { location.replace("/messages/"); return; }
    if (new URLSearchParams(location.search).get("tab") === "cartoon") { setCartMode("bot"); setTab("cartoon"); } // ссылка /?tab=cartoon
    if (new URLSearchParams(location.search).get("tab") === "earn") setTab("earn"); // ссылка /?tab=earn открывает «Заработок»
    if (new URLSearchParams(location.search).get("view") === "3d") { // ссылка /?tab=cartoon&view=3d включает 3D-доску
      try { const o = JSON.parse(localStorage.getItem("cb_cprefs") || "{}"); o.view3d = true; localStorage.setItem("cb_cprefs", JSON.stringify(o)); } catch { /* без хранилища */ }
    }
    const cg = new URLSearchParams(location.search).get("corr"); // ссылка из уведомления: /?corr=ID открывает партию по переписке
    if (cg && /^[0-9a-f]{10}$/.test(cg)) { setCorrId(cg); setCorrOpen(true); setGamesOpen(true); setTimeout(() => document.getElementById("corr")?.scrollIntoView({ behavior: "smooth", block: "start" }), 400); }
    const r = new URLSearchParams(location.search).get("room"); // ссылка в бесплатную комнату: /?room=ID
    if (r && /^[0-9a-f]{10}$/.test(r)) { setFriend({ room: r, color: "r", minutes: 60, n: 1 }); setTab("friend"); }
  }, []);

  // Следим за своими играми: как только соперник принял вызов, переключаемся на доску
  useEffect(() => {
    if (!addr) { setGid(null); setOpenCount(0); return; }
    const poll = async () => {
      try {
        const m = await fetchMine(addr);
        setOpenCount(m.open.length);
        const playing = m.active.find((x) => !x.over);
        if (gid === null && playing) {
          setGid(playing.id); setTab("play");
          if (notified.current !== playing.id) {
            notified.current = playing.id;
            const white = playing.white === addr;
            const title = ru ? "Соперник принял вызов!" : "Your opponent joined!";
            const body = white
              ? (ru ? "Вы играете белыми: сделайте первый ход." : "You play White: make the first move.")
              : (ru ? "Вы играете чёрными: ждите первого хода соперника." : "You play Black: wait for the first move.");
            toast(title + " " + body, "ok");
            alertJoin(title, body);
          }
        }
      } catch { /* сервер временно недоступен */ }
    };
    poll();
    const i = setInterval(poll, 3000);
    return () => clearInterval(i);
  }, [addr, gid, toast, t, ru]);

  const openGame = (id: number) => { setGid(id); setTab("play"); };

  return (
    <>
      <Header />
      <SiteNav />
      <main className="hm-game-home mx-auto max-w-6xl px-3 pt-5 pb-32 sm:px-5">
        <FaucetBar />
        {openCount > 0 && gid === null && (
          <div className="card mb-4 space-y-2 text-sm">
            <div>{ru ? "Вы ждёте соперника. Оставьте вкладку открытой: когда он присоединится, сайт сам откроет доску и подаст звук. Белыми ходит создатель игры, а если первый ход не сделан за время партии, игра отменяется и ставки возвращаются." : "You are waiting for an opponent. Keep this tab open: when they join, the site opens the board and plays a sound. The game creator plays White; if no first move is made within the game time, the game is cancelled and stakes are returned."}</div>
            {notifPerm === "default" && (
              <button className="btn btn-ghost" onClick={async () => setNotifPerm(await Notification.requestPermission())}>
                {ru ? "Включить уведомления браузера" : "Enable browser notifications"}
              </button>
            )}
          </div>
        )}
        {inviteId !== null && <Invite id={inviteId} onClose={() => setInviteId(null)} />}
        {tab === "lobby" && (
          <div className="space-y-4">
            <FounderBanner />
            <PromoStrip />
            <HomeTiles onCartoon={() => { setCartMode("bot"); setTab("cartoon"); }} />
            {/* HiMeet install */}
            <AppDownload />

            <details id="games" open={gamesOpen} onToggle={(e) => setGamesOpen((e.currentTarget as HTMLDetailsElement).open)} className="card">
              <summary className="hm-panel-summary cursor-pointer select-none text-lg font-extrabold" style={{ color: "#6d28d9" }}>♞ {ru ? "Играть в шахматы" : "Play chess"}</summary>
              <div className="space-y-4 pt-4">
                <Hero onBot={() => setTab("bot")} onEarn={() => setTab("earn")} />
                <FriendCard onStart={(c, mins) => { setFriend((f) => ({ room: null, color: c, minutes: mins, n: (f?.n ?? 0) + 1 })); setTab("friend"); }} />
                <MyFriendRooms onOpen={openRoom} />
                <details id="corr" open={corrOpen} onToggle={(e) => setCorrOpen((e.currentTarget as HTMLDetailsElement).open)} className="hm-game-subpanel rounded-2xl border border-black/10 dark:border-white/10 p-3">
                  <summary className="cursor-pointer select-none font-bold">♟ {ru ? "Партии по переписке (ход раз в час или сутки)" : "Correspondence chess (a move per hour or day)"}</summary>
                  <div className="pt-3">{corrOpen && <CorrLobby initialId={corrId} />}</div>
                </details>
                <details open={betsOpen} onToggle={(e) => setBetsOpen((e.currentTarget as HTMLDetailsElement).open)} className="rounded-2xl border border-black/10 dark:border-white/10 p-3">
                  <summary className="cursor-pointer select-none font-bold">💰 {ru ? "Ставки в USDC (только 18+)" : "USDC stakes (18+ only)"}</summary>
                  <p className="text-xs opacity-70 pt-2">{ru ? "Результат зависит от вашего мастерства, но выигрыш не гарантирован. Играйте только теми суммами, потерю которых можете себе позволить." : "The result depends on your skill, but winning is not guaranteed. Only play with amounts you can afford to lose."}</p>
                  <div className="pt-3"><Lobby /></div>
                </details>
                <LobbyLinks onArena={() => { setCartMode("arena"); setTab("cartoon"); }} />
              </div>
            </details>

            <details open={moreOpen} onToggle={(e) => setMoreOpen((e.currentTarget as HTMLDetailsElement).open)} className="card">
              <summary className="hm-panel-summary cursor-pointer select-none text-lg font-extrabold" style={{ color: "#6d28d9" }}>✨ {ru ? "Ещё" : "More"}</summary>
              <div className="space-y-4 pt-4">
                <RefBanner onEarn={() => setTab("earn")} />
                <button type="button" onClick={() => setTab("nft")} className="w-full rounded-2xl px-4 py-3 text-start shadow-glow" style={{ background: "linear-gradient(90deg,#ff5a1f,#ff4fa3,#8b4dff)", color: "#fff" }}><div className="text-base font-extrabold">🎨 {ru ? "Студия NFT" : "NFT Studio"}</div><div className="text-xs font-medium opacity-90">{ru ? "Выберите ход из своей партии и мультяшную фигуру: получится картинка-NFT" : "Pick a move from your game and a cartoon piece to make an NFT picture"}</div></button>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => { setCartMode("bot"); setTab("cartoon"); }} className="btn btn-ghost">🎭 {ru ? "Мультяшные шахматы" : "Cartoon chess"}{cartActive ? " •" : ""}</button>
                  <button type="button" onClick={() => setTab("roadmap")} className="btn btn-ghost">🗺 {ru ? "Дорожная карта" : "Roadmap"}</button>
                </div>
                <TelegramCard />
              </div>
            </details>

            <SeoAbout />
            {/* invite внизу */}
            <InviteFriend />
            <section aria-label="HiMeet on FindMini.app" className="card flex flex-col items-center gap-2 text-center">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-60">
                {ru ? "HiMeet в каталоге" : "HiMeet listed on"}
              </span>
              <a
                href="https://www.findmini.app/chess_betlolbot/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-5 py-3 font-bold text-sky-700 transition hover:bg-sky-500/20 dark:text-sky-300"
                aria-label="HiMeet on FindMini.app"
              >
                <span aria-hidden="true">✦</span>
                <span>FindMini.app</span>
                <span aria-hidden="true">↗</span>
              </a>
              <p className="text-xs opacity-60">
                {ru ? "Откройте страницу HiMeet в каталоге FindMini" : "View HiMeet in the FindMini app directory"}
              </p>
            </section>
            <SiteFooter />
          </div>
        )}
        {tab === "play" && (gid !== null
          ? <OnlineGame id={gid} onExit={() => { setGid(null); setTab("lobby"); }} />
          : openCount ? <WaitingSplash /> : <div className="card text-center space-y-1 py-10"><div className="text-4xl">♞</div><div className="font-medium">{t("noActive")}</div></div>)}
        {tab === "friend" && friend && <FriendGame key={friend.n} roomId={friend.room} color={friend.color} minutes={friend.minutes} onRoom={(id) => setFriend((f) => (f && f.room !== id ? { ...f, room: id } : f))} onExit={() => { setFriend(null); setTab("lobby"); }} />}
        {tab === "bot" && <BotGame />}
        {tab === "cartoon" && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button type="button" className={"chip flex-1 justify-center " + (cartMode === "bot" ? "chip-on" : "")} onClick={() => setCartMode("bot")}>{ru ? "🤖 С ботом (бесплатно)" : "🤖 Vs bot (free)"}</button>
              <button type="button" className={"chip flex-1 justify-center " + (cartMode === "arena" ? "chip-on" : "")} style={cartMode === "arena" ? { background: "linear-gradient(90deg,#fde68a,#f5b301,#b8860b)", color: "#2b1a00", fontWeight: 700 } : { border: "1px solid #d4a017", color: "#d4a017", fontWeight: 700 }} onClick={() => setCartMode("arena")}>{ru ? "🎭👑 Мульт-арена на токены" : "🎭👑 Cartoon arena (tokens)"}</button>
            </div>
            <PieceShowcase />
            {cartMode === "bot" ? <BotGame cartoon /> : <Lobby arena />}
          </div>
        )}
        {tab === "earn" && <Earn />}
        {tab === "nft" && <div className="space-y-3"><button type="button" className="btn btn-ghost !px-3 !py-2" onClick={() => setTab("lobby")}>← {ru ? "Назад" : "Back"}</button><NftStudio /></div>}
        {tab === "roadmap" && (
          <div className="space-y-3">
            <h1 className="text-xl font-bold">🗺 {ru ? "Дорожная карта" : "Roadmap"}</h1>
            <Roadmap open />
          </div>
        )}
        {tab === "profile" && <Profile onOpenGame={openGame} onOpenRoom={openRoom} />}
        <p className="text-center text-xs opacity-50 mt-8">18+ · <a className="underline" href={TERMS_URL}>Terms</a> · <a className="underline" href={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/roadmap/"}>{ru ? "Дорожная карта" : "Roadmap"}</a> · Play responsibly</p>
      </main>
      <BottomNav tab={tab} setTab={setTab} badge={gid !== null} botBadge={botActive} cartBadge={cartActive} />
    </>
  );
}

/** Первая страница: лендинг работает как ворота. Он виден, пока посетитель сам не нажмёт «Начать» или «Войти»;
 *  после нажатия в этой вкладке сразу открывается приложение. Ссылки с параметрами (приглашения, игры) ведут в приложение сразу. */
export default function Home() {
  const [mode, setMode] = useState<"landing" | "app">("landing");
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    let entered = false;
    try {
      if (q.get("landing") === "1") sessionStorage.removeItem("hm_gate"); // /?landing=1 снова показывает лендинг
      else entered = sessionStorage.getItem("hm_gate") === "1";
    } catch { /* без хранилища: ворота показываются при каждом открытии */ }
    // Telegram Mini App добавляет к адресу служебный хеш #tgWebApp…: он не считается ссылкой-приглашением, ворота показываются и там
    const realHash = !!location.hash && !/tgWebApp(Data|Version|Platform|ThemeParams|StartParam)=/.test(location.hash);
    if (q.get("landing") !== "1" && (location.search || realHash || entered)) setMode("app");
  }, []);
  const enter = () => {
    try { sessionStorage.setItem("hm_gate", "1"); } catch { /* без хранилища */ }
    setMode("app");
    window.scrollTo(0, 0);
  };
  if (mode === "landing") return <Landing onStart={enter} />;
  return <AppHome />;
}
