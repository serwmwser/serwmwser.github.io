"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/ctx";
import { ROUTES } from "@/lib/urls";
import { normPath, type ShellMode } from "@/lib/shellMode";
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

  function makeStartMode() {
    const next: ShellMode = diaryEnabled ? "diary" : activeMode;
    setStartMode(next);
    try { window.localStorage.setItem("hm-shell-start-mode", next); } catch { /* storage may be unavailable */ }
  }

  // Ежедневник — постоянная внешняя оболочка: HiMeet всегда открывается внутри неё, какой бы раздел ни выбран.
  const scopeLabel = ru ? "HiMeet внутри Ежедневника" : "HiMeet inside Diary";

  return (
    <div className="hm-shell-switch mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-2 px-3 pt-2 sm:px-5" data-pt aria-label={ru ? "HiMeet внутри Ежедневника" : "HiMeet inside Diary"}>
      <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-[#071A3A]">
        <span aria-hidden="true">📔</span>
        {ru ? "Ежедневник" : "Diary"}
        <span aria-hidden="true">→</span>
        {scopeLabel}
      </span>
      {ready && (diaryEnabled ? startMode !== "diary" : activeMode !== startMode) && (
        <button type="button" onClick={makeStartMode} className="min-h-11 rounded-lg border border-[#E2DDD6] bg-white px-3 text-xs font-semibold text-[#071A3A]">
          {ru ? "Сделать Ежедневник стартовым" : "Start in Diary"}
        </button>
      )}
      <span className="sr-only">{ru ? `Стартовый режим: ${startMode === "diary" ? "Ежедневник" : "HiMeet"}` : `Preferred start mode: ${startMode}`}</span>
    </div>
  );
}
