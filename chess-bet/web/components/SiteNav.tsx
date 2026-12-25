"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useActiveAccount } from "thirdweb/react";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { NAVIGATION_GROUPS, getVisibleNavigation } from "@/lib/navigation";
import { SESSION_EVENT, tokenFor } from "@/lib/social";
import { useUnread } from "@/lib/dm";
import { useAdminInfo } from "./AdminPanel";

const norm = (p: string) => {
  const clean = p.split(/[?#]/, 1)[0] || "/";
  return clean.endsWith("/") ? clean : clean + "/";
};

const ITEMS = getVisibleNavigation("desktop");

export default function SiteNav() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const pathname = usePathname() || "/";
  const path = norm(pathname);
  const diaryEnabled = process.env.NEXT_PUBLIC_FEATURE_DIARY === "true";
  const activeMode = path.startsWith(norm(ROUTES.diary)) ? "diary" : "himeet";
  const router = useRouter();
  const [shellMode, setShellMode] = useState<"himeet" | "diary">("himeet");
  const [modeReady, setModeReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hm-shell-start-mode");
      if (saved === "diary" || saved === "himeet") setShellMode(saved);
    } catch { /* storage may be unavailable */ }
    setModeReady(true);
  }, []);

  useEffect(() => {
    if (!modeReady) return;
    if (path === "/") {
      if (shellMode === "diary" && diaryEnabled) router.replace(ROUTES.diary);
      else router.replace(ROUTES.feed);
      return;
    }
    try {
      const currentMode = path.startsWith(norm(ROUTES.diary)) ? "diary" : "himeet";
      window.localStorage.setItem(`hm-shell-last-${currentMode}`, pathname + window.location.search + window.location.hash);
    } catch { /* storage may be unavailable */ }
  }, [modeReady, path, pathname, router, shellMode, diaryEnabled]);

  const chooseShell = (mode: "himeet" | "diary") => {
    setShellMode(mode);
    try { window.localStorage.setItem("hm-shell-start-mode", mode); } catch { /* storage may be unavailable */ }
    const currentMode = path.startsWith(norm(ROUTES.diary)) ? "diary" : "himeet";
    const currentLocation = pathname + window.location.search + window.location.hash;
    try { window.localStorage.setItem(`hm-shell-last-${currentMode}`, currentLocation); } catch { /* storage may be unavailable */ }
    let target = mode === "diary" && diaryEnabled ? ROUTES.diary : ROUTES.feed;
    try {
      const saved = window.localStorage.getItem(`hm-shell-last-${mode}`);
      if (saved && saved.startsWith("/") && !saved.startsWith("//")) target = saved;
    } catch { /* storage may be unavailable */ }
    if (mode === currentMode || (mode === "diary" && !diaryEnabled)) return;
    router.push(target);
  };
  const account = useActiveAccount();
  const [token, setToken] = useState("");

  useEffect(() => {
    const refresh = () => setToken(tokenFor(account?.address));
    refresh();
    window.addEventListener(SESSION_EVENT, refresh);
    return () => window.removeEventListener(SESSION_EVENT, refresh);
  }, [account?.address]);

  const unread = useUnread(token);
  const adm = useAdminInfo(token);
  const groups = NAVIGATION_GROUPS
    .filter((group) => !group.featureFlag || process.env.NEXT_PUBLIC_FEATURE_DIARY === "true")
    .map((group) => ({
      ...group,
      items: group.items.flatMap((entry) => {
        const item = ITEMS.find((candidate) => candidate.id === entry.id);
        return item ? [{ ...item, ru: entry.ru ?? item.ru, en: entry.en ?? item.en }] : [];
      }),
    }));

  const isMatch = (href: string, aliases: readonly string[] = []) =>
    [href, ...aliases].some((value) => {
      const target = norm(value);
      return target === "/" ? path === "/" : path === target || path.startsWith(target);
    });

  const activeGroup = path === norm(ROUTES.crypto)
    ? "play"
    : groups.find((group) => isMatch(group.href, group.aliases))?.id
      ?? groups.find((group) => group.items.some((item) => isMatch(item.href, item.aliases)))?.id;

  const selected = groups.find((group) => group.id === activeGroup);

  return (
    <nav
      aria-label={ru ? "Разделы сайта" : "Site sections"}
      className="hm-site-nav mx-auto w-full max-w-6xl px-3 pt-3 sm:px-5"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-200/70 bg-white/80 px-3 py-2 text-xs dark:border-violet-400/20 dark:bg-slate-950/60">
        <span className="font-semibold">{ru ? "Режим приложения" : "App mode"}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label={ru ? "Выбор оболочки приложения" : "Choose app shell"}>
          <button type="button" onClick={() => chooseShell("himeet")} aria-pressed={activeMode === "himeet"} className={`min-h-9 rounded-lg px-3 font-semibold ${activeMode === "himeet" ? "bg-violet-700 text-white" : "border border-violet-200 dark:border-violet-400/30"}`}>HiMeet</button>
          {diaryEnabled && <button type="button" onClick={() => chooseShell("diary")} aria-pressed={activeMode === "diary"} className={`min-h-9 rounded-lg px-3 font-semibold ${activeMode === "diary" ? "bg-violet-700 text-white" : "border border-violet-200 dark:border-violet-400/30"}`}>{ru ? "Ежедневник" : "Diary"}</button>}
        </div>
        <span className="w-full text-[11px] opacity-65">{ru ? "Стартовый режим сохраняется на этом устройстве; все разделы доступны в обеих оболочках." : "Your start mode is saved on this device; all sections are available in both shells."}</span>
      </div>
      <ul className="grid grid-cols-3 gap-2 lg:grid-cols-9">
        {groups.map((group) => {
          const on = activeGroup === group.id;
          return (
            <li key={group.id} className="min-w-0">
              <a
                href={group.href}
                aria-current={on ? "page" : undefined}
                aria-expanded={on}
                className={`hm-nav-item !min-h-[44px] !justify-center !gap-1 !px-2 !py-2 !text-center !text-[11px] sm:!text-xs ${on ? "hm-nav-item-active" : ""}`}
              >
                <span className="hm-nav-icon !h-6 !w-6 !rounded-lg !text-sm" aria-hidden="true">{group.icon}</span>
                <span className="min-w-0 truncate">{ru ? group.ru : group.en}</span>
                {group.id === "messenger" && unread > 0 && (
                  <span className="hm-unread-badge">{unread > 99 ? "99+" : unread}</span>
                )}
              </a>
            </li>
          );
        })}
        {adm.admin && (
          <li className="min-w-0">
            <a href={ROUTES.profile + "#admin"} className="hm-nav-item !min-h-[44px] !justify-center !px-2 !py-2 !text-center !text-xs">
              <span className="hm-nav-icon !h-6 !w-6" aria-hidden="true">🛡</span>
              <span className="min-w-0 truncate">{ru ? "Админ" : "Admin"}</span>
              {adm.todo > 0 && <span className="hm-unread-badge">{adm.todo > 99 ? "99+" : adm.todo}</span>}
            </a>
          </li>
        )}
      </ul>
      {selected?.items.length ? (
        <ul className="mt-2 flex flex-wrap items-center gap-2" aria-label={ru ? `Подразделы: ${selected.ru}` : `Subsections: ${selected.en}`}>
          {selected.items.map((item) => {
            const on = isMatch(item.href, item.aliases);
            return (
              <li key={item.id}>
                <a
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className="inline-flex min-h-8 max-w-full items-center gap-1.5 rounded-full border border-violet-200/70 bg-white/75 px-3 py-1.5 text-xs font-semibold text-violet-800 shadow-sm hover:bg-violet-50 dark:border-violet-400/20 dark:bg-white/5 dark:text-violet-200 dark:hover:bg-violet-400/10"
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{ru ? item.ru : item.en}</span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : null}
    </nav>
  );
}
