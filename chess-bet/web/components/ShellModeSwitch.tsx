"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { isRouteAvailableInShell } from "@/lib/routeRegistry";
import { normPath, setShellMode, type ShellMode } from "@/lib/shellMode";
import { SESSION_EVENT, tokenFor } from "@/lib/social";

// Вложенные пространства: «HiMeet» открывает HiMeet с Ежедневником внутри, «Ежедневник» — ежедневник с HiMeet внутри.
// Шапка HiMeet и рамка Ежедневника остаются на месте, меняется только содержимое между ними.
export default function ShellModeSwitch() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const pathname = usePathname() || "/";
  const path = normPath(pathname);
  const router = useRouter();
  const diaryEnabled = true;
  // Рамка Ежедневника теперь постоянная, поэтому активная кнопка определяется текущей страницей, а не сохранённым когда-то режимом
  const activeMode: ShellMode = path === normPath(ROUTES.diary) ? "diary" : "himeet";
  const [startMode, setStartMode] = useState<ShellMode>("himeet");
  const [ready, setReady] = useState(false);
  const checkedStart = useRef(false);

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
      // Стартовая страница после входа — Ежедневник, но только при самом открытии «/»: переход по «HiMeet Мир» не должен возвращать в Ежедневник
      if (startMode === "diary" && diaryEnabled && !checkedStart.current) {
        checkedStart.current = true;
        router.replace(ROUTES.diary);
      }
      return;
    }
    checkedStart.current = true;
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
      if (normPath(window.location.pathname) !== "/") return;
      window.setTimeout(() => { if (normPath(window.location.pathname) === "/") router.replace(ROUTES.diary); }, 300);
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, [diaryEnabled, router]);

  function choose(mode: ShellMode) {
    if (mode === "diary" && !diaryEnabled) return;
    if (mode === activeMode) {
      // Повторное нажатие «Ежедневник» из любого раздела открывает сам ежедневник
      if (mode === "diary" && path !== normPath(ROUTES.diary)) router.push(ROUTES.diary);
      return;
    }

    const transition = new Event("hm:before-shell-switch", { cancelable: true });
    window.dispatchEvent(transition);
    if (transition.defaultPrevented) return;

    const current = pathname + window.location.search + window.location.hash;
    try { window.localStorage.setItem(`hm-shell-last-${activeMode}`, current); } catch { /* storage may be unavailable */ }

    let target: string = mode === "diary" ? ROUTES.diary : ROUTES.feed;
    if (mode === "himeet") {
      try {
        const saved = window.localStorage.getItem(`hm-shell-last-${mode}`);
        if (saved && saved.startsWith("/") && !saved.startsWith("//") && isRouteAvailableInShell(saved, "himeet")) target = saved;
      } catch { /* storage may be unavailable */ }
    }
    setShellMode(diaryEnabled ? "diary" : mode);
    router.push(target);
  }

  function makeStartMode() {
    const next: ShellMode = diaryEnabled ? "diary" : activeMode;
    setStartMode(next);
    try { window.localStorage.setItem("hm-shell-start-mode", next); } catch { /* storage may be unavailable */ }
  }

  // Вложенные пространства: на страницах HiMeet подпись «HiMeet внутри Ежедневника», на /diary/ — «Ежедневник внутри HiMeet».
  const scopeLabel = activeMode === "diary"
    ? (ru ? "Ежедневник внутри HiMeet" : "Diary inside HiMeet")
    : (ru ? "HiMeet внутри Ежедневника" : "HiMeet inside Diary");

  return (
    <div className="hm-shell-switch mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-3 pt-2 sm:px-5" data-pt aria-label={ru ? "Вложенные пространства HiMeet и Ежедневник" : "Nested HiMeet and Diary spaces"}>
      <span className="text-xs font-semibold opacity-70">{scopeLabel}</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label={ru ? "Открыть HiMeet или Ежедневник" : "Open HiMeet or Diary"}>
        <button type="button" onClick={() => choose("himeet")} aria-pressed={activeMode === "himeet"} title={ru ? "Открыть HiMeet с Ежедневником внутри" : "Open HiMeet with Diary inside"} className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${activeMode === "himeet" ? "bg-violet-700 text-white" : "border border-violet-300/70 bg-white/70 text-violet-900 dark:border-violet-400/30 dark:bg-slate-950/60 dark:text-violet-100"}`}>HiMeet</button>
        {diaryEnabled && <button type="button" onClick={() => choose("diary")} aria-pressed={activeMode === "diary"} title={ru ? "Открыть Ежедневник с HiMeet внутри" : "Open Diary with HiMeet inside"} className={`min-h-9 rounded-lg px-3 text-xs font-semibold ${activeMode === "diary" ? "bg-violet-700 text-white" : "border border-violet-300/70 bg-white/70 text-violet-900 dark:border-violet-400/30 dark:bg-slate-950/60 dark:text-violet-100"}`}>{ru ? "Ежедневник" : "Diary"}</button>}
      </div>
      {ready && (diaryEnabled ? startMode !== "diary" : activeMode !== startMode) && (
        <button type="button" onClick={makeStartMode} className="min-h-11 rounded-lg border border-[#E2DDD6] bg-white px-3 text-xs font-semibold text-[#071A3A]">
          {ru ? "Сделать Ежедневник стартовым" : "Start in Diary"}
        </button>
      )}
      <span className="sr-only">{ru ? `Стартовый режим: ${startMode === "diary" ? "Ежедневник" : "HiMeet"}` : `Preferred start mode: ${startMode}`}</span>
    </div>
  );
}
