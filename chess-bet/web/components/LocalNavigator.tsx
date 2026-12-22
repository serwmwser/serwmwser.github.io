"use client";

import { useEffect, useMemo, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT } from "@/components/LocationManager";

type Place = { key: string; icon: string; ru: string; en: string; query: string };
const PLACES: Place[] = [
  { key: "food", icon: "🛒", ru: "Магазины", en: "Shops", query: "supermarket" },
  { key: "cafe", icon: "☕", ru: "Кафе", en: "Cafes", query: "cafe" },
  { key: "pharmacy", icon: "💊", ru: "Аптеки", en: "Pharmacies", query: "pharmacy" },
  { key: "health", icon: "🏥", ru: "Больницы", en: "Hospitals", query: "hospital" },
  { key: "transport", icon: "🚉", ru: "Транспорт", en: "Transport", query: "train station" },
  { key: "fuel", icon: "⛽", ru: "Заправки", en: "Fuel", query: "petrol station" },
  { key: "atm", icon: "🏧", ru: "Банкоматы", en: "ATMs", query: "ATM" },
  { key: "sights", icon: "🏛️", ru: "Достопримечательности", en: "Attractions", query: "tourist attraction" },
];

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

  const mapUrl = useMemo(() => {
    if (!location) return "";
    const { latitude: lat, longitude: lon } = location;
    const bbox = [lon - 0.025, lat - 0.015, lon + 0.025, lat + 0.015].join("%2C");
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
  }, [location]);

  const searchUrl = (query: string) => location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query + " near " + [location.city, location.country].filter(Boolean).join(" "))}&center=${location.latitude}%2C${location.longitude}`
    : "https://www.openstreetmap.org/";

  return (
    <section aria-labelledby="hm-local-navigator" className="overflow-hidden rounded-2xl border border-violet-200/70 bg-white/95 shadow-sm dark:border-violet-300/15 dark:bg-slate-900/80">
      <div className="flex items-center justify-between gap-3 p-4 pb-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.16em] text-violet-700 dark:text-violet-300">HiMeet Local</p>
          <h2 id="hm-local-navigator" className="text-base font-black text-slate-900 dark:text-white">{ru ? "Навигатор рядом" : "Explore nearby"}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{location ? ([location.city, location.country].filter(Boolean).join(", ") || (location.source === "gps" ? (ru ? "Координаты GPS определены" : "GPS coordinates detected") : (ru ? "Местоположение определено" : "Location detected"))) : (ru ? "Нужно разрешить геолокацию" : "Location permission needed")}</p>
          {location?.source === "ip" && <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-300">{ru ? "Приблизительно по IP — проверьте разрешение GPS." : "Approximate IP location — check GPS permission."}</p>}
          <a href="/settings/" className="mt-2 inline-flex text-xs font-semibold text-violet-700 underline dark:text-violet-300">{ru ? "Уточнить местоположение" : "Improve location accuracy"}</a>
        </div>
        <span className="text-2xl" aria-hidden="true">🧭</span>
      </div>
      {location ? (
        <>
          <div className="px-3">
            <iframe title={ru ? "Карта местности" : "Local area map"} src={mapUrl} className="h-52 w-full rounded-xl border-0 bg-slate-100" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          </div>
          <div className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4">
            {PLACES.map((place) => (
              <a key={place.key} href={searchUrl(place.query)} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-violet-50 hover:text-violet-800 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-violet-400/10 dark:hover:text-violet-200">
                <span aria-hidden="true">{place.icon}</span><span>{ru ? place.ru : place.en}</span>
              </a>
            ))}
          </div>
          <div className="px-3 pb-3">
            <a href={`https://www.google.com/maps/dir/?api=1&origin=${location.latitude}%2C${location.longitude}`} target="_blank" rel="noreferrer" className="flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700">
              {ru ? "Построить маршрут от меня →" : "Plan a route from my location →"}
            </a>
          </div>
        </>
      ) : (
        <div className="p-4 pt-0">
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">{ru ? "Разрешите доступ к местоположению в браузере или откройте настройки HiMeet." : "Allow location access in your browser or open HiMeet settings."}</div>
          <a href="/settings/" className="mt-3 inline-flex min-h-10 items-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">{ru ? "Настроить геолокацию" : "Set up location"}</a>
        </div>
      )}
      <p className="px-4 pb-3 text-[10px] text-slate-400">© OpenStreetMap · {ru ? "Поиск мест и маршруты открываются в Google Maps." : "Place search and directions open in Google Maps."}</p>
    </section>
  );
}
