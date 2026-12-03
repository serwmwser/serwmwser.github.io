"use client";
// Яндекс Метрика (счётчик 114848740).
// Приватность: вебвизор (запись экрана) выключен, чтобы не попадали переписки и данные кошельков;
// в Метрику уходит адрес страницы без параметров (?with=имя и т.п.); админка не считается.
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const ID = 114848740;
type YM = ((...a: unknown[]) => void) & { a?: unknown[]; l?: number };
type W = Window & { ym?: YM };

function boot() {
  const w = window as W;
  if (w.ym) return;
  const ym = function (...a: unknown[]) { (ym.a = ym.a || []).push(a); } as YM;
  ym.l = Date.now();
  w.ym = ym;
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://mc.yandex.ru/metrika/tag.js?id=" + ID;
  document.head.appendChild(s);
  ym(ID, "init", { defer: true, clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
}

export default function YandexMetrika() {
  const pathname = usePathname();
  const prev = useRef<string>("");
  useEffect(() => {
    try {
      const p = pathname || "/";
      if (p.startsWith("/admin")) return;
      boot();
      const url = window.location.origin + p;
      const ref = prev.current || document.referrer;
      (window as W).ym?.(ID, "hit", url, { referrer: ref });
      prev.current = url;
    } catch { /* счётчик не должен ломать сайт */ }
  }, [pathname]);
  return null;
}
