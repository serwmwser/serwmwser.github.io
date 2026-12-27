"use client";
// «Панель управления блогера» на телефоне. Телефон повернули боком — на body класс hm-dash-land
// (см. globals.css): вся панель переходит в горизонтальный режим.
// Кнопка «Горизонтально» под описанием панели включает тот же режим, пока телефон вертикально:
// сначала просим телефон повернуть экран сам (Screen Orientation API во весь экран), а если он так
// не умеет (iPhone) — поворачиваем страницу целиком на 90° (body.hm-dash-rot).

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type DashOrientationValue = {
  /** включён горизонтальный режим: телефон боком или нажата кнопка */
  landscape: boolean;
  /** страница повёрнута на 90° кнопкой (телефон не умеет повернуть экран сам) */
  rotated: boolean;
  /** телефон вертикально — кнопка «Горизонтально» уместна */
  canTurn: boolean;
  toggle: () => void;
};

const Ctx = createContext<DashOrientationValue>({ landscape: false, rotated: false, canTurn: false, toggle: () => {} });
export const useDashOrientation = () => useContext(Ctx);

const PORTRAIT_PHONE = "(orientation: portrait) and (max-width: 640px)";
const SIDEWAYS = "(orientation: landscape) and (max-height: 540px)";
const COARSE = "(pointer: coarse)";

type Manual = "native" | "css" | null;

type Lockable = ScreenOrientation & { lock?: (o: "landscape") => Promise<void>; unlock?: () => void };
const orientation = (): Lockable | undefined => (typeof screen !== "undefined" ? (screen.orientation as Lockable | undefined) : undefined);
const unlockNative = () => {
  try { orientation()?.unlock?.(); } catch { /* не поддерживается */ }
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
};

export default function DashOrientation({ children }: { children: ReactNode }) {
  const [phone, setPhone] = useState(false);
  const [sideways, setSideways] = useState(false);
  const [manual, setManual] = useState<Manual>(null);
  const manualRef = useRef<Manual>(null);
  manualRef.current = manual;

  useEffect(() => {
    const portrait = window.matchMedia(PORTRAIT_PHONE);
    const side = window.matchMedia(SIDEWAYS);
    const coarse = window.matchMedia(COARSE);
    const on = () => {
      setPhone(portrait.matches && coarse.matches);
      setSideways(side.matches);
      // Телефон физически повернули — ручной режим больше не нужен, отдаём поворот системе.
      if (!manualRef.current) return;
      if (manualRef.current === "native" && !side.matches) { unlockNative(); setManual(null); }
      if (manualRef.current === "css" && side.matches) setManual(null);
    };
    on();
    portrait.addEventListener("change", on);
    side.addEventListener("change", on);
    coarse.addEventListener("change", on);
    return () => {
      portrait.removeEventListener("change", on);
      side.removeEventListener("change", on);
      coarse.removeEventListener("change", on);
    };
  }, []);

  // Вышли из полноэкранного режима (кнопка «назад») — родной поворот экрана больше не действует.
  useEffect(() => {
    if (manual !== "native") return;
    const onFs = () => {
      if (!document.fullscreenElement) { unlockNative(); setManual(null); }
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [manual]);

  // Ушли со страницы панели — возвращаем телефону обычный экран.
  useEffect(() => () => {
    if (manualRef.current === "native") unlockNative();
  }, []);

  const rotated = manual === "css";
  const landscape = sideways || manual !== null;

  useEffect(() => {
    const { classList } = document.body;
    classList.toggle("hm-dash-land", landscape);
    classList.toggle("hm-dash-rot", rotated);
    document.documentElement.classList.toggle("hm-dash-rot-root", rotated);
    return () => {
      classList.remove("hm-dash-land", "hm-dash-rot");
      document.documentElement.classList.remove("hm-dash-rot-root");
    };
  }, [landscape, rotated]);

  const toggle = useCallback(() => {
    if (manualRef.current) {
      unlockNative();
      setManual(null);
      return;
    }
    const root = document.documentElement;
    const o = orientation();
    if (o?.lock && root.requestFullscreen) {
      const lock = async () => {
        try {
          if (!document.fullscreenElement) await root.requestFullscreen();
          await o.lock!("landscape");
          return true;
        } catch {
          return false;
        }
      };
      void lock().then((ok) => {
        if (ok) { setManual("native"); return; }
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        setManual("css");
      });
      return;
    }
    setManual("css");
  }, []);

  return <Ctx.Provider value={{ landscape, rotated, canTurn: phone && !sideways, toggle }}>{children}</Ctx.Provider>;
}
