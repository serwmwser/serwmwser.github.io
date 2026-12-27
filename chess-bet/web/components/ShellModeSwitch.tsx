"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { findAppRoute, isRouteAvailableInShell } from "@/lib/routeRegistry";
import { SESSION_EVENT, tokenFor } from "@/lib/social";

const norm = (value: string) => {
  const clean = value.split(/[?#]/, 1)[0] || "/";
  return clean.endsWith("/") ? clean : clean + "/";
};

type ShellMode = "himeet" | "diary";

export default function ShellModeSwitch() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const pathname = usePathname() || "/";
  const path = norm(pathname);
  const router = useRouter();
  const diaryEnabled = process.env.NEXT_PUBLIC_FEATURE_DIARY === "true";
  const activeRoute = findAppRoute(path);
  const activeMode: ShellMode = path.startsWith(norm(ROUTES.diary)) || activeRoute?.group === "diary" ? "diary" : "himeet";
  const [startMode, setStartMode] = useState<ShellMode>("himeet");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("hm-shell-start-mode");
      if (saved === "diary" || saved === "himeet") setStartMode(saved);
    } catch { /* storage may be unavailable */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (path === "/") {
      if (startMode === "diary" && diaryEnabled) router.replace(ROUTES.diary);
      return;
    }
    try {
      window.localStorage.setItem(
        `hm-shell-last-${activeMode}`,
        pathname + window.location.search + window.location.hash,
      );
    } catch { /* storage may be unavailable */ }
  }, [activeMode, diaryEnabled, path, pathname, ready, router, startMode]);

  // Стартовая страница после входа — Ежедневник: если человек вошёл, находясь на главной, сразу открываем его
  const hadToken = useRef(false);
  useEffect(() => {
    hadToken.current = Boolean(tokenFor());
    const onSession = () => {
      const now = Boolean(tokenFor());
      const justSignedIn = now && !hadToken.current;
      hadToken.current = now;
      if (!justSignedIn || !diaryEnabled) return;
      if (norm(window.location.pathname) !== "/") return;
      window.setTimeout(() => { if (norm(window.location.pathname) === "/") router.replace(ROUTES.diary); }, 300);
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, [diaryEnabled, router]);

  function choose(mode: ShellMode) {
    if (mode === activeMode || (mode === "diary" && !diaryEnabled)) return;

    const transition = new Event("hm:before-shell-switch", { cancelable: true });
    window.dispatchEvent(transition);
    if (transition.defaultPrevented) return;

    const current = pathname + window.location.search + window.location.hash;
    try { window.localStorage.setItem(`hm-shell-last-${activeMode}`, current); } catch { /* storage may be unavailable */ }

    let target: string = mode === "diary" ? ROUTES.diary : ROUTES.feed;
    try {
      const saved = window.localStorage.getItem(`hm-shell-last-${mode}`);
      if (saved && saved.startsWith("/") && !saved.startsWith("//") && isRouteAvailableInShell(saved, mode)) target = saved;
    } catch { /* storage may be unavailable */ }
    router.push(target);
  }

  function makeStartMode() {
    setStartMode(activeMode);
    try { window.localStorage.setItem("hm-shell-start-mode", activeMode); } catch { /* storage may be unavailable */ }
  }

  return (
    <div className="hm-shell-switch mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-3 pt-2 sm:px-5" aria-label={ru ? "Переключение оболочки приложения" : "App shell switcher"}>
      <span className="text-xs font-semibold opacity-70">{ru ? "Режим приложения" : "App mode"}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={ru ? "Выберите оболочку" : "Choose app shell"}>
        <button type="button" onClick={() => choose("himeet")} aria-pressed={activeMode === "himeet"} className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${activeMode === "himeet" ? "bg-violet-700 text-white" : "border border-violet-300/70 bg-white/70 text-violet-900 dark:border-violet-400/30 dark:bg-slate-950/60 dark:text-violet-100"}`}>HiMeet</button>
        {diaryEnabled && <button type="button" onClick={() => choose("diary")} aria-pressed={activeMode === "diary"} className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${activeMode === "diary" ? "bg-violet-700 text-white" : "border border-violet-300/70 bg-white/70 text-violet-900 dark:border-violet-400/30 dark:bg-slate-950/60 dark:text-violet-100"}`}>{ru ? "Ежедневник" : "Diary"}</button>}
      </div>
      {ready && activeMode !== startMode && (activeMode !== "diary" || diaryEnabled) && (
        <button type="button" onClick={makeStartMode} className="min-h-9 rounded-lg border border-violet-300/70 px-3 text-xs font-semibold text-violet-800 dark:border-violet-400/30 dark:text-violet-100">
          {ru ? "Сделать стартовым" : "Make default"}
        </button>
      )}
      <span className="sr-only">{ru ? `Стартовый режим: ${startMode === "diary" ? "Ежедневник" : "HiMeet"}` : `Preferred start mode: ${startMode}`}</span>
    </div>
  );
}
