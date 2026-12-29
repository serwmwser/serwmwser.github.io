"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ROUTES } from "@/lib/urls";

/**
 * Режим оболочки приложения.
 * "diary" — рамка Ежедневника (заголовок, подпись и все разделы HiMeet) остаётся над любой страницей сайта;
 * "himeet" — обычные страницы HiMeet со своим верхним меню.
 */
export type ShellMode = "himeet" | "diary";

const MODE_KEY = "hm-shell-mode";
const START_KEY = "hm-shell-start-mode";
const EVENT = "hm-shell-mode";
// Рамка Ежедневника — постоянная оболочка сайта, а не экспериментальная функция сборки.
const diaryEnabled = true;
let memory: ShellMode | null = null;

export const normPath = (value: string) => {
  const clean = value.split(/[?#]/, 1)[0] || "/";
  return clean.endsWith("/") ? clean : clean + "/";
};

export function isDiaryRoute(pathname: string): boolean {
  const diary = normPath(ROUTES.diary);
  const path = normPath(pathname);
  return path === diary || path.startsWith(diary);
}

function storedMode(): ShellMode | null {
  try {
    const mode = window.localStorage.getItem(MODE_KEY);
    if (mode === "diary" || mode === "himeet") return mode;
    const start = window.localStorage.getItem(START_KEY);
    if (start === "diary" || start === "himeet") return start;
  } catch { /* storage may be unavailable */ }
  return memory;
}

export function setShellMode(mode: ShellMode) {
  memory = mode;
  try { window.localStorage.setItem(MODE_KEY, mode); } catch { /* storage may be unavailable */ }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useShellMode(): ShellMode {
  const pathname = usePathname() || "/";
  const fromStore = useSyncExternalStore(subscribe, storedMode, () => null);
  const [hydrated, setHydrated] = useState(false);
  const onDiary = isDiaryRoute(pathname);
  useEffect(() => { setHydrated(true); }, []);
  // Открытый /diary/… всегда включает оболочку Ежедневника, не дожидаясь хранилища: так рамка есть уже в первом кадре
  useEffect(() => {
    if (onDiary && storedMode() !== "diary") setShellMode("diary");
  }, [onDiary]);
  if (onDiary || diaryEnabled) return "diary";
  if (fromStore) return fromStore;
  // Режим нигде не выбран: до гидратации — «himeet» (как в статическом HTML), после — оболочка Ежедневника по умолчанию,
  // чтобы разделы HiMeet оставались в ежедневнике на любой странице, даже открытой напрямую или в новой вкладке
  return hydrated && diaryEnabled ? "diary" : "himeet";
}
