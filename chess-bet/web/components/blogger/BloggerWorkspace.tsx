"use client";
// «Панель управления блогера»: оболочка (DashProvider + DashboardLayout) и содержимое вкладок.
// Еженедельник — медиатека, редактор публикации, недельная сетка и последние публикации;
// Моя Студия — конструктор роликов; Сообщества HiMeet — живая лента; Аналитика — сводка.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import Studio from "./studio/Studio";
import { DashProvider, useDash } from "./dash/store";
import DashboardLayout, { type DashSection } from "./dash/DashboardLayout";
import MediaUploader from "./dash/MediaUploader";
import VoiceBlock from "./dash/VoiceBlock";
import PublishPanel from "./dash/PublishPanel";
import PublishScheduler from "./dash/PublishScheduler";
import AnalyticsCards from "./dash/AnalyticsCards";
import RecentPosts from "./dash/RecentPosts";
import CommunitiesPanel from "./dash/CommunitiesPanel";
import PlatformAccounts from "./dash/PlatformAccounts";

export type BloggerSection = DashSection;

function ResetDemoButton() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { resetDemo } = useDash();
  const onClick = () => {
    if (!window.confirm(ru ? "Заменить текущий план и черновик демо-примерами? Ваши посты в этой панели будут потеряны." : "Replace the current plan and draft with demo examples? Your posts in this panel will be lost.")) return;
    resetDemo();
    toast(ru ? "Демо-план восстановлен" : "Demo plan restored", "ok");
  };
  return (
    <button type="button" onClick={onClick} className="rounded-lg px-2 py-1 text-[11px] font-semibold underline-offset-2 opacity-70 hover:underline hover:opacity-100">
      {ru ? "Восстановить демо-план" : "Restore demo plan"}
    </button>
  );
}

function WeekView() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const openPlanner = () => document.getElementById("dash-week")?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="space-y-5">
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] xl:items-start">
        <PublishPanel onOpenPlanner={openPlanner} />
        <MediaUploader />
      </section>
      <VoiceBlock />
      <div id="dash-week" className="scroll-mt-4">
        <PublishScheduler />
      </div>
      <AnalyticsCards />
      <section aria-labelledby="recent-title">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="recent-title" className="text-base font-extrabold">{ru ? "Последние публикации" : "Recent posts"}</h2>
          <ResetDemoButton />
        </div>
        <RecentPosts />
      </section>
    </div>
  );
}

function StudioView() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950">
      <h2 className="text-lg font-extrabold">{ru ? "Блогер-студия: видео, музыка и сообщения" : "Blogger Studio: video, music and voice messages"}</h2>
      <p className="mt-1 max-w-3xl text-sm opacity-70">
        {ru
          ? "Создайте видео до 1 минуты, 15 минут или 3 часов — с камеры или из готового файла, — а также музыку, песню или голосовое сообщение до тех же лимитов. Добавьте титры, картинки и звук, соберите всё прямо на устройстве и опубликуйте в сообщество HiMeet. Во вкладке «ИИ» — бесплатный помощник: описание, хештеги, идеи и сценарий. Черновики хранятся только в этом браузере."
          : "Create video up to 1 minute, 15 minutes or 3 hours — from the camera or a ready file — and music, songs or voice messages up to the same limits. Add text, stickers and audio, render it on your device and publish it to a HiMeet community. The AI tab is a free assistant for captions, hashtags, ideas and scripts. Drafts are stored in this browser only."}
      </p>
      <div className="mt-4"><Studio /></div>
    </section>
  );
}

function AnalyticsView() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <div className="space-y-5">
      <AnalyticsCards />
      <section aria-labelledby="analytics-posts-title">
        <h2 id="analytics-posts-title" className="mb-2 text-base font-extrabold">{ru ? "Публикации, по которым считается сводка" : "Posts behind this summary"}</h2>
        <RecentPosts />
      </section>
    </div>
  );
}

function SettingsView() {
  const { lang, setLang, dark, toggleDark } = useApp();
  const ru = lang === "ru";
  const { posts, assets } = useDash();
  const card = "rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950";
  const btn = "rounded-xl border px-3.5 py-2 text-sm font-bold hover:bg-violet-500/10";
  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="text-base font-extrabold">{ru ? "Интерфейс" : "Interface"}</h2>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setLang(ru ? "en" : "ru")} className={btn}>{ru ? "Язык: русский → English" : "Language: English → русский"}</button>
          <button type="button" onClick={toggleDark} className={btn}>{dark ? (ru ? "Тёмная тема: включена" : "Dark theme: on") : (ru ? "Тёмная тема: выключена" : "Dark theme: off")}</button>
        </div>
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{ru ? "Где хранятся данные" : "Where your data lives"}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm opacity-80">
          <li>{ru ? `Контент-план — в этом браузере (localStorage): сейчас ${posts.length} публикаций и идей. Он не синхронизируется между устройствами.` : `Content plan — in this browser (localStorage): ${posts.length} posts and ideas right now. It is not synced across devices.`}</li>
          <li>{ru ? `Медиатека — в памяти вкладки: сейчас ${assets.length} файлов. После перезагрузки страницы файлы нужно добавить заново.` : `Media library — in tab memory: ${assets.length} files right now. After a page reload, add the files again.`}</li>
          <li>{ru ? "Опубликованные посты («Опубликовать сейчас») сохраняются на сервере HiMeet в ленте сообщества." : "Posts published with “Publish now” are stored on the HiMeet server in the community feed."}</li>
        </ul>
        <div className="mt-3"><ResetDemoButton /></div>
      </section>

      <section className={card}>
        <h2 className="text-base font-extrabold">{ru ? "Публикация и ИИ" : "Publishing and AI"}</h2>
        <p className="mt-2 text-sm opacity-80">
          {ru
            ? "Сейчас пост реально уходит только в ленту сообщества HiMeet. Остальные площадки (YouTube Shorts, TikTok, Instagram Reels, Telegram, VK, Pinterest, Twitch) отмечаются в плане как целевые — авто-постинг в них появится позже, после подключения официальных API. ИИ-помощник бесплатный: он доступен в редакторе публикации и во вкладке «ИИ» внутри «Моей Студии»."
            : "Right now a post is actually sent only to the HiMeet community feed. The other networks (YouTube Shorts, TikTok, Instagram Reels, Telegram, VK, Pinterest, Twitch) are recorded in the plan as targets — auto-posting to them comes later, once official APIs are connected. The AI assistant is free: it is available in the post composer and in the AI tab inside My Studio."}
        </p>
      </section>
    </div>
  );
}

type Platform = "HiMeet" | "YouTube" | "TikTok" | "Instagram" | "ВКонтакте" | "Telegram" | "MAX" | "X (Twitter)" | "Pinterest" | "Twitch" | "StarMaker";
type Account = { platform: Platform; url: string };
// Те же площадки, что во вкладке «Аккаунты» (server/src/publishcore.ts ACCOUNT_PLATFORMS), плюс HiMeet.
const ACCOUNT_PLATFORMS: Platform[] = [
  "HiMeet", "YouTube", "TikTok", "Instagram", "ВКонтакте", "Telegram", "MAX", "X (Twitter)", "Pinterest", "Twitch", "StarMaker",
];
// Домены публичных ссылок площадки; пустой список — принимаем любую HTTPS-ссылку (у StarMaker нет сайта-профиля).
const ACCOUNT_DOMAINS: Record<Platform, string[]> = {
  HiMeet: ["himeet.online"],
  YouTube: ["youtube.com", "youtu.be"],
  TikTok: ["tiktok.com"],
  Instagram: ["instagram.com"],
  "ВКонтакте": ["vk.com", "vkontakte.ru"],
  Telegram: ["t.me", "telegram.me"],
  MAX: ["max.ru"],
  "X (Twitter)": ["x.com", "twitter.com"],
  Pinterest: ["pinterest.com", "pin.it"],
  Twitch: ["twitch.tv"],
  StarMaker: [],
};
const ACCOUNTS_KEY = "hm-blogger-workspace-v1";

function AccountsView() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountPlatform, setAccountPlatform] = useState<Platform>("YouTube");
  const [accountUrl, setAccountUrl] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(ACCOUNTS_KEY);
      const parsed = saved ? (JSON.parse(saved) as { accounts?: Account[] }) : null;
      if (parsed && Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
    } catch { /* ignore invalid or unavailable tab storage */ }
  }, []);

  const save = (list: Account[]) => {
    setAccounts(list);
    try { window.sessionStorage.setItem(ACCOUNTS_KEY, JSON.stringify({ accounts: list })); }
    catch { setNotice(ru ? "Не удалось сохранить ссылки в текущей вкладке." : "Could not save the links in this browser tab."); }
  };

  const addAccount = () => {
    let parsed: URL;
    try { parsed = new URL(accountUrl.trim()); } catch { setNotice(ru ? "Введите корректную ссылку HTTPS." : "Enter a valid HTTPS link."); return; }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const domains = ACCOUNT_DOMAINS[accountPlatform];
    if (parsed.protocol !== "https:" || (domains.length > 0 && !domains.some((domain) => host === domain || host.endsWith("." + domain)))) {
      setNotice(ru ? "Ссылка не соответствует выбранной платформе." : "The link does not match the selected platform.");
      return;
    }
    save([...accounts.filter((item) => item.platform !== accountPlatform), { platform: accountPlatform, url: parsed.toString() }]);
    setAccountUrl("");
    setNotice(ru ? "Ссылка добавлена в текущую сессию. OAuth не подключается." : "Link added to this session. No OAuth connection is made.");
  };

  return (
    <div className="space-y-5">
      <section aria-labelledby="pub-accounts-title">
        <h2 id="pub-accounts-title" className="text-lg font-extrabold">{ru ? "Автопубликация: площадки" : "Auto-posting: platforms"}</h2>
        <p className="mb-3 mt-1 text-sm opacity-65">{ru ? "Подключите соцсети один раз — и публикуйте ролик сразу на все из «Моей Студии». Токены площадок хранятся только на сервере." : "Connect your networks once and publish a clip to all of them from My Studio. Platform tokens are kept on the server only."}</p>
        <PlatformAccounts />
      </section>
      <section aria-labelledby="pub-links-title">
        <h2 id="pub-links-title" className="text-lg font-extrabold">{ru ? "Публичные ссылки на каналы" : "Public channel links"}</h2>
        <p className="mb-3 mt-1 text-sm opacity-65">{ru ? "Необязательно: укажите ссылки на свои каналы, чтобы видеть их в одном месте. На автопубликацию они не влияют." : "Optional: keep links to your channels in one place. They do not affect auto-posting."}</p>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]">
      <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950">
        {notice && <p role="status" className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-sm">{notice}</p>}
        <label className="mt-4 block text-sm font-semibold">{ru ? "Площадка" : "Platform"}
          <select value={accountPlatform} onChange={(e) => setAccountPlatform(e.target.value as Platform)} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal">
            {ACCOUNT_PLATFORMS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label className="mt-3 block text-sm font-semibold">{ru ? "Публичная ссылка HTTPS" : "Public HTTPS link"}
          <input value={accountUrl} onChange={(e) => setAccountUrl(e.target.value)} placeholder="https://" className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal" />
        </label>
        <button type="button" onClick={addAccount} className="btn btn-primary mt-4 rounded-xl px-5 py-3 font-semibold">{ru ? "Добавить ссылку" : "Add link"}</button>
      </div>
      <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950">
        <h2 className="text-lg font-extrabold">{ru ? "Ваши ссылки" : "Your links"}</h2>
        {accounts.length ? (
          <ul className="mt-3 space-y-2">
            {accounts.map((account) => (
              <li key={account.platform} className="flex items-center justify-between gap-2 rounded-xl bg-violet-500/5 p-3 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{account.platform}</p>
                  <a href={account.url} target="_blank" rel="noopener noreferrer" className="block truncate text-violet-700 underline dark:text-violet-300">{account.url}</a>
                </div>
                <button type="button" onClick={() => save(accounts.filter((x) => x.platform !== account.platform))} className="rounded-lg border px-2 py-1 text-xs">{ru ? "Удалить" : "Remove"}</button>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 text-sm opacity-65">{ru ? "Пока нет добавленных ссылок." : "No links added yet."}</p>}
      </div>
      </div>
      </section>
    </div>
  );
}

export default function BloggerWorkspace({ section }: { section: BloggerSection }) {
  const { lang } = useApp();
  const { signedIn } = useSocial();
  const ru = lang === "ru";

  if (!signedIn) return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <section className="rounded-3xl border border-violet-500/20 bg-white p-8 text-center shadow-sm dark:bg-slate-950">
        <div className="text-4xl" aria-hidden="true">✍️</div>
        <h1 className="mt-3 text-2xl font-bold">{ru ? "Панель управления блогера" : "Blogger dashboard"}</h1>
        <p className="mt-2 text-sm opacity-70">{ru ? "Войдите через HiMeet, чтобы открыть личное рабочее пространство." : "Sign in with HiMeet to open your private workspace."}</p>
        <Link href={hrefForAppRoute("diary")} className="btn btn-primary mt-5 inline-flex rounded-xl px-5 py-3 font-semibold">{ru ? "Открыть Ежедневник и войти" : "Open Diary and sign in"}</Link>
      </section>
    </main>
  );

  return (
    <DashProvider>
      <DashboardLayout section={section}>
        {(section === "dashboard" || section === "publish") && <WeekView />}
        {section === "content" && <StudioView />}
        {section === "communities" && <CommunitiesPanel />}
        {section === "analytics" && <AnalyticsView />}
        {section === "accounts" && <AccountsView />}
        {section === "settings" && <SettingsView />}
      </DashboardLayout>
    </DashProvider>
  );
}
