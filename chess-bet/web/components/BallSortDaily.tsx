"use client";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

type GamesApi = { destroy: () => void };
type GamesModule = {
  mountGames?: (el: HTMLElement, opts?: {
    lang?: string; translateTo?: string | null; initialGame?: string; initialMode?: string; embedded?: boolean;
  }) => Promise<GamesApi>;
};

/** «Головоломка дня» из «Сортировки шариков» прямо на странице: играет без регистрации. */
export default function BallSortDaily() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<GamesApi | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const titleId = useId();

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    (async () => {
      try {
        const url = `${BASE}/games/core/player.js`;
        const mod = (await import(/* webpackIgnore: true */ url)) as GamesModule;
        const mount = mod.mountGames || (window as unknown as { HimeetGames?: GamesModule }).HimeetGames?.mountGames;
        if (typeof mount !== "function") throw new Error("mountGames is missing");
        if (cancelled || !hostRef.current) return;
        const api = await mount(hostRef.current, {
          lang: "en",
          translateTo: lang === "ru" ? "ru" : null,
          initialGame: "ballsort",
          initialMode: "daily",
          embedded: true,
        });
        if (cancelled) { api.destroy(); return; }
        apiRef.current = api;
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
      try { apiRef.current?.destroy(); } catch { /* already destroyed */ }
      apiRef.current = null;
    };
  }, [lang]);

  return (
    <section className="overflow-hidden rounded-2xl border border-[#FFA05C]/60 bg-white p-4 shadow-sm dark:border-[#FFA05C]/30 dark:bg-slate-900/80" aria-labelledby={titleId}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Головоломка дня" : "Daily puzzle"}</h2>
        <span className="text-lg" aria-hidden="true">🧩</span>
      </div>
      <div ref={hostRef} className="hm-daily-puzzle min-w-0" />
      {state === "loading" && <p className="text-xs opacity-70">{ru ? "Загружаем головоломку…" : "Loading the puzzle…"}</p>}
      {state === "error" && <p role="alert" className="text-xs opacity-80">{ru ? "Не удалось загрузить головоломку. Обновите страницу." : "Could not load the puzzle. Reload the page."}</p>}
      <Link href="/offline-games/" prefetch={false} className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#FFA05C] bg-[#FFF1E6] px-3 py-2 text-center text-xs font-extrabold leading-tight text-[#071A3A] transition hover:bg-[#FFE3CE] dark:bg-[#123362] dark:text-white dark:hover:bg-[#174078]">
        {ru ? "Офлайн-игры — бесплатно, без ставок и без интернета" : "Offline games — free, no stakes, no internet"}
      </Link>
    </section>
  );
}
