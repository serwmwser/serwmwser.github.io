"use client";
import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

type GamesApi = { destroy: () => void };
type GamesModule = { mountGames?: (el: HTMLElement, opts?: { lang?: string; translateTo?: string | null; initialGame?: string; initialMode?: string }) => Promise<GamesApi> };

/** Бесплатные офлайн-игры без ставок: модули лежат в /games и не требуют сети после загрузки. */
export default function OfflineGames({ lang = "en" }: { lang?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<GamesApi | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const url = `${BASE}/games/core/player.js`;
        const mod = (await import(/* webpackIgnore: true */ url)) as GamesModule;
        const mount = mod.mountGames || (window as unknown as { HimeetGames?: GamesModule }).HimeetGames?.mountGames;
        if (typeof mount !== "function") throw new Error("mountGames is missing");
        if (cancelled || !hostRef.current) return;
        const params = new URLSearchParams(window.location.search);
        const initialGame = params.get("game") || undefined;
        const initialMode = params.get("mode") || undefined;
        const api = await mount(hostRef.current, { lang: "en", translateTo: lang === "ru" ? "ru" : null, initialGame, initialMode });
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
    <section className="card" id="offline-games" aria-label="Offline games">
      <div ref={hostRef} />
      {state === "loading" && <p className="text-sm opacity-70">Loading games…</p>}
      {state === "error" && <p className="text-sm">Could not load games. Reload the page.</p>}
    </section>
  );
}
