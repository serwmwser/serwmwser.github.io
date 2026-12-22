"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT } from "@/components/LocationManager";

type LocationValue = { latitude: number; longitude: number; city?: string; country?: string; source?: "gps" | "ip" };

export default function LocalNavigator({ lang }: { lang: string }) {
  const ru = lang === "ru";
  const [location, setLocation] = useState<LocationValue | null>(null);
  useEffect(() => {
    setLocation(getSavedHiMeetLocation());
    const update = (event: Event) => setLocation((event as CustomEvent<LocationValue>).detail || null);
    window.addEventListener(HIMEET_LOCATION_EVENT, update);
    return () => window.removeEventListener(HIMEET_LOCATION_EVENT, update);
  }, []);

  const place = location
    ? [location.city, location.country].filter(Boolean).join(", ") || (location.source === "gps" ? (ru ? "Координаты GPS определены" : "GPS coordinates detected") : (ru ? "Местоположение определено" : "Location detected"))
    : (ru ? "Разрешите доступ к геолокации" : "Allow location access");

  return (
    <Link href="/navigator/" className="group block overflow-hidden rounded-2xl border border-violet-200/70 bg-white/95 shadow-sm transition hover:border-violet-400 hover:shadow-lg dark:border-violet-300/15 dark:bg-slate-900/80">
      <div className="flex items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-violet-700 dark:text-violet-300">HiMeet Local</p>
          <h2 className="mt-1 text-lg font-black text-slate-900 dark:text-white">{ru ? "Навигатор рядом" : "Explore nearby"}</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{place}</p>
          {location?.source === "ip" && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{ru ? "Приблизительно по IP" : "Approximate IP location"}</p>}
          <span className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white group-hover:bg-violet-700">{ru ? "Открыть навигатор →" : "Open navigator →"}</span>
        </div>
        <span className="shrink-0 text-4xl" aria-hidden="true">🧭</span>
      </div>
    </Link>
  );
}
