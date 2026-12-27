"use client";
// Пока идёт звонок, обычные ссылки внутри сайта открываются без перезагрузки страницы, чтобы окно и соединение звонка не пропадали.
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getCallState } from "@/lib/calls";
import { setNavigator } from "@/lib/nav";

const BP = process.env.NEXT_PUBLIC_BASE_PATH || "";
const inCall = () => ["incoming", "calling", "connecting", "active"].includes(getCallState().status);

function routerPath(u: URL) {
  const p = BP && u.pathname.startsWith(BP) ? (u.pathname.slice(BP.length) || "/") : u.pathname;
  return p + u.search + u.hash;
}

export default function SoftNav() {
  const router = useRouter();

  useEffect(() => {
    setNavigator((url, opts) => {
      try {
        const u = new URL(url, window.location.href);
        if (u.origin === window.location.origin) {
          if (opts?.replace) router.replace(routerPath(u)); else router.push(routerPath(u));
          return;
        }
      } catch { /* обычный переход ниже */ }
      if (opts?.replace) window.location.replace(url); else window.location.assign(url);
    });

    // Обычные <a href> внутри приложения — без перезагрузки страницы (она оборвала бы звонок).
    // Слушаем последними (window, всплытие): обработчики страницы уже успели сказать своё слово
    // (например, подтверждение в Ежедневнике), а <Link> перехватывает ссылки сам.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!inCall()) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let u: URL;
      try { u = new URL(a.href, window.location.href); } catch { return; }
      if (u.origin !== window.location.origin) return;
      if (u.pathname === window.location.pathname && u.search === window.location.search) {
        // переход на ту же страницу: якорь не перезагружает страницу, а обычная ссылка перезагрузила бы её и оборвала звонок
        if (!u.hash || u.hash === window.location.hash) e.preventDefault();
        return;
      }
      if (/\.[a-z0-9]{2,5}$/i.test(u.pathname)) return; // файлы (apk, pdf…) открываем как обычно
      e.preventDefault();
      router.push(routerPath(u));
    };
    window.addEventListener("click", onClick);
    return () => {
      setNavigator(null);
      window.removeEventListener("click", onClick);
    };
  }, [router]);

  return null;
}
