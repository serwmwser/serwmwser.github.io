"use client";
// Пока идёт звонок, обычные ссылки внутри сайта открываются без перезагрузки страницы, чтобы окно и соединение звонка не пропадали.
// Также просит подтверждение, если звонящий пытается закрыть или обновить страницу посреди звонка.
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
    setNavigator((url) => {
      try {
        const u = new URL(url, window.location.href);
        if (u.origin === window.location.origin) { router.push(routerPath(u)); return; }
      } catch { /* обычный переход ниже */ }
      window.location.assign(url);
    });

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!inCall()) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      let u: URL;
      try { u = new URL(a.href, window.location.href); } catch { return; }
      if (u.origin !== window.location.origin) return;
      if (u.pathname === window.location.pathname && u.search === window.location.search) return; // якорь на этой же странице
      if (/\.[a-z0-9]{2,5}$/i.test(u.pathname)) return; // файлы (apk, pdf…) открываем как обычно
      e.preventDefault();
      router.push(routerPath(u));
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (inCall()) { e.preventDefault(); e.returnValue = ""; }
    };
    document.addEventListener("click", onClick);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      setNavigator(null);
      document.removeEventListener("click", onClick);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [router]);

  return null;
}
