"use client";
// Каркас «Панели управления блогера»: левая панель вкладок (на телефоне — горизонтальная лента),
// заголовок и состояние загрузки/ошибки сохранения. Содержимое вкладок приходит из BloggerWorkspace.

import type { ReactNode } from "react";
import Link from "next/link";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import { useDash } from "./store";
import { useDashOrientation } from "../DashOrientation";

export type DashSection = "dashboard" | "content" | "communities" | "analytics" | "publish" | "accounts" | "settings";

const TABS: { id: DashSection; ru: string; en: string; icon: string }[] = [
  { id: "dashboard", ru: "Ежедневник", en: "Diary", icon: "📔" },
  { id: "content", ru: "Моя Студия", en: "My Studio", icon: "🎬" },
  { id: "communities", ru: "Сообщества HiMeet", en: "HiMeet Communities", icon: "👥" },
  { id: "analytics", ru: "Аналитика", en: "Analytics", icon: "📈" },
  { id: "publish", ru: "Публикации", en: "Publishing", icon: "📤" },
];

const EXTRA: { id: DashSection; ru: string; en: string; icon: string }[] = [
  { id: "accounts", ru: "Аккаунты", en: "Accounts", icon: "◎" },
  { id: "settings", ru: "Настройки", en: "Settings", icon: "⚙" },
];

function Skeleton() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Загрузка панели…</span>
      <div className="grid gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border bg-violet-500/5" />)}
      </div>
      <div className="h-72 animate-pulse rounded-2xl border bg-violet-500/5" />
    </div>
  );
}

export default function DashboardLayout({ section, children }: { section: DashSection; children: ReactNode }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { ready, posts, assets, saveError } = useDash();
  const { canTurn, rotated, toggle } = useDashOrientation();
  const account = useActiveAccount();
  const { token, me } = useSocial();
  const addr = account?.address || "";
  const shortAddr = addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";
  const active: DashSection = section;
  const badges: Partial<Record<DashSection, number>> = {
    publish: posts.filter((p) => p.status === "scheduled").length,
    content: assets.length,
  };

  const item = (t: { id: DashSection; ru: string; en: string; icon: string }, small = false) => (
    <Link
      key={t.id}
      href={hrefForAppRoute("blogger-" + t.id)}
      aria-current={active === t.id ? "page" : undefined}
      className={
        "flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold transition lg:w-full " +
        (small ? "text-xs " : "") +
        (active === t.id ? "bg-violet-700 text-white shadow-sm" : "opacity-80 hover:bg-violet-500/10 hover:opacity-100")
      }
    >
      <span aria-hidden="true" className="text-base leading-none">{t.icon}</span>
      <span className="whitespace-nowrap">{ru ? t.ru : t.en}</span>
      {!!badges[t.id] && (
        <span className={"ml-auto rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums " + (active === t.id ? "bg-white/20" : "bg-violet-500/15 text-violet-700 dark:text-violet-200")}>
          {badges[t.id]}
        </span>
      )}
    </Link>
  );

  return (
    <main className="dash-main mx-auto w-full max-w-7xl px-3 pb-24 pt-5 sm:px-6 md:pb-10">
      <header className="dash-head mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600">HiMeet · Diary</p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{ru ? "Панель управления блогера" : "Blogger dashboard"}</h1>
          <p className="mt-1 max-w-2xl text-sm opacity-70">
            {ru ? "Контент-план, медиатека, ИИ-помощник и публикация в сообщества HiMeet — в одном месте." : "Content plan, media library, AI assistant and publishing to HiMeet communities — all in one place."}
          </p>
          {canTurn && (
            <button
              type="button"
              onClick={toggle}
              aria-pressed={rotated}
              className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-500/20 dark:border-violet-300/30 dark:text-violet-200"
            >
              <span aria-hidden="true">{rotated ? "↕" : "↔"}</span>
              {rotated ? (ru ? "Вертикально" : "Portrait") : (ru ? "Горизонтально" : "Landscape")}
            </button>
          )}
        </div>
          <div className="flex flex-wrap items-center gap-2">
            {addr ? (
              <span
                title={addr}
                className={"inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold " + (token ? "border-emerald-500/40 bg-emerald-500/10" : "border-amber-400/50 bg-amber-500/10")}
              >
                <span aria-hidden="true">◎</span>
                <span>{ru ? "Кошелёк" : "Wallet"} {shortAddr}</span>
                <span className={"h-2 w-2 rounded-full " + (token ? "bg-emerald-500" : "bg-amber-500")} aria-hidden="true" />
                <span className="font-normal opacity-75">{token ? (me?.name ? me.name : ru ? "подключён" : "connected") : ru ? "не подписан" : "not signed"}</span>
              </span>
            ) : (
              <Link href={hrefForAppRoute("diary")} className="inline-flex items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-xs font-semibold opacity-80 hover:bg-violet-500/10 hover:opacity-100">
                <span aria-hidden="true">◎</span>
                {ru ? "Войти через кошелёк или Telegram" : "Sign in with wallet or Telegram"}
              </Link>
            )}
            <Link href={hrefForAppRoute("diary")} className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-violet-500/10">← {ru ? "В Ежедневник" : "Back to Diary"}</Link>
          </div>
        </header>

      <div className="dash-layout grid gap-5 lg:grid-cols-[216px_minmax(0,1fr)]">
        <aside className="min-w-0">
          {/* На телефоне вертикально вкладки переносятся строками, в горизонтальном режиме — липкая левая панель. */}
          <nav aria-label={ru ? "Разделы панели блогера" : "Blogger dashboard sections"} className="dash-tabs flex flex-wrap gap-1.5 pb-2 lg:sticky lg:top-4 lg:flex-col lg:overflow-visible lg:rounded-2xl lg:border lg:bg-white lg:p-2 dark:lg:bg-slate-950">
            {TABS.map((t) => item(t))}
            <span aria-hidden="true" className="mx-1 w-px shrink-0 bg-current opacity-10 lg:hidden" />
            {EXTRA.map((t) => item(t, true))}
          </nav>
          <div className="mt-4 hidden rounded-2xl border bg-violet-500/5 p-4 text-xs leading-relaxed text-slate-700 dark:text-slate-200 lg:block">
            {ru
              ? "ИИ-помощник бесплатный: описание, хештеги, идеи и сценарии — во вкладке «ИИ» внутри «Моей Студии»."
              : "The AI assistant is free: captions, hashtags, ideas and scripts live in the AI tab inside My Studio."}
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          {saveError && <p role="alert" className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3 text-sm">{saveError}</p>}
          {ready ? children : <Skeleton />}
        </div>
      </div>
    </main>
  );
}
