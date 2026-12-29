"use client";
import { useEffect, useRef, useState } from "react";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

type WellbeingApi = { destroy: () => void };
type WellbeingModule = {
  mountOfflineServices?: (el: HTMLElement, opts?: { lang?: string; initialTab?: string }) => WellbeingApi;
};

/** Офлайн-сервисы: дыхание, медитация, шум и звуки природы, зарядка для глаз и упражнения для спины. Модули в /offline-services, звук синтезируется на устройстве. */
export default function OfflineServices({ lang = "en", initialTab }: { lang?: string; initialTab?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<WellbeingApi | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const ru = lang === "ru";

  useEffect(() => {
    let cancelled = false;
    setState("loading");
    (async () => {
      try {
        const url = `${BASE}/offline-services/app.js`;
        const mod = (await import(/* webpackIgnore: true */ url)) as WellbeingModule;
        const mount = mod.mountOfflineServices || (window as unknown as { HimeetOfflineServices?: WellbeingModule }).HimeetOfflineServices?.mountOfflineServices;
        if (typeof mount !== "function") throw new Error("mountOfflineServices is missing");
        if (cancelled || !hostRef.current) return;
        const api = mount(hostRef.current, { lang: ru ? "ru" : "en", initialTab });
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
  }, [lang, ru, initialTab]);

  return (
    <section className="hm-offline-services" id="offline-services" aria-label={ru ? "Офлайн-сервисы" : "Offline services"}>
      <div ref={hostRef} />
      {state === "loading" && <p className="text-sm opacity-70">{ru ? "Загрузка…" : "Loading…"}</p>}
      {state === "error" && <p className="text-sm">{ru ? "Не удалось загрузить офлайн-сервисы. Перезагрузите страницу." : "Could not load offline services. Reload the page."}</p>}
    </section>
  );
}
