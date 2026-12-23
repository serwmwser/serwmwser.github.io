"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT, refreshHiMeetLocation } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";

type LocationValue = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  city?: string;
  region?: string;
  country?: string;
  source?: "gps" | "ip";
  updatedAt?: number;
};

const PLACES = [
  { slug: "shops", icon: "🛒", ru: "Магазины", en: "Shops" },
  { slug: "cafes", icon: "☕", ru: "Кафе", en: "Cafes" },
  { slug: "pharmacies", icon: "💊", ru: "Аптеки", en: "Pharmacies" },
  { slug: "hospitals", icon: "🏥", ru: "Больницы", en: "Hospitals" },
  { slug: "transport", icon: "🚉", ru: "Транспорт", en: "Transport" },
  { slug: "fuel", icon: "⛽", ru: "Заправки", en: "Fuel" },
  { slug: "atms", icon: "🏧", ru: "Банкоматы", en: "ATMs" },
  { slug: "attractions", icon: "🏛️", ru: "Достопримечательности", en: "Attractions" },
];

export default function LocalNavigatorPageClient() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [location, setLocation] = useState<LocationValue | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [locationError, setLocationError] = useState("");

  useEffect(() => {
    setLocation(getSavedHiMeetLocation());
    const update = (event: Event) => setLocation((event as CustomEvent<LocationValue>).detail || null);
    window.addEventListener(HIMEET_LOCATION_EVENT, update);
    return () => window.removeEventListener(HIMEET_LOCATION_EVENT, update);
  }, []);

  const mapUrl = useMemo(() => {
    if (!location) return "";
    const { latitude, longitude } = location;
    const bbox = [longitude - 0.035, latitude - 0.022, longitude + 0.035, latitude + 0.022].join("%2C");
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  }, [location]);

  async function refreshLocation() {
    setRefreshing(true);
    setLocationError("");
    try {
      const next = await refreshHiMeetLocation();
      setLocation(next);
    } catch (error) {
      const code = (error as GeolocationPositionError)?.code;
      setLocationError(code === 1
        ? (ru ? "Доступ к GPS запрещён. Разрешите геолокацию в браузере." : "GPS access is blocked. Allow location in your browser.")
        : (ru ? "Не удалось получить GPS. Сохранённое точное местоположение не заменено приблизительным IP." : "GPS could not be obtained. Your saved precise location was not replaced with approximate IP data."));
    } finally {
      setRefreshing(false);
    }
  }

  const placeName = location
    ? [location.city, location.region, location.country].filter(Boolean).join(", ")
    : "";
  const coordinates = location
    ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
    : "";

  return (
    <main className="mx-auto min-h-[65vh] w-full max-w-5xl min-w-0 overflow-x-clip px-3 py-8 sm:px-5">
      <Link href="/" className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">← {ru ? "Назад в HiMeet World" : "Back to HiMeet World"}</Link>
      <article className="mt-5 min-w-0 max-w-full overflow-hidden rounded-3xl border border-violet-200/70 bg-white/95 shadow-xl dark:border-white/10 dark:bg-slate-900/80">
        <header className="p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700 dark:text-violet-300">HiMeet Local · Navigator</p>
          <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white">{ru ? "Навигатор рядом" : "Explore nearby"}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="min-w-0 text-sm font-semibold text-slate-700 dark:text-slate-200">
              {placeName || (location ? (ru ? "Местность определена по координатам" : "Area resolved from coordinates") : (ru ? "Местоположение пока не определено" : "Location is not available yet"))}
            </p>
            {location?.source === "gps"
              ? <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-200">{ru ? "GPS" : "GPS"}{location.accuracy ? ` · ±${Math.round(location.accuracy)} м` : ""}</span>
              : location?.source === "ip"
                ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">{ru ? "Приблизительно по IP" : "Approximate IP"}</span>
                : null}
          </div>
          {location && <p className="mt-1 break-all text-xs text-slate-500 dark:text-slate-400">{coordinates}{location.updatedAt ? ` · ${ru ? "Обновлено" : "Updated"}: ${new Date(location.updatedAt).toLocaleString(lang || "en")}` : ""}</p>}
          <button type="button" onClick={() => void refreshLocation()} disabled={refreshing} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700 disabled:opacity-50">
            {refreshing ? (ru ? "Определяем GPS…" : "Getting GPS…") : (ru ? "Обновить точное местоположение" : "Refresh precise location")}
          </button>
          {locationError && <p role="status" className="mt-2 text-sm text-rose-600 dark:text-rose-300">{locationError}</p>}
          {location?.source === "ip" && <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{ru ? "IP показывает только примерный регион и может ошибаться. Нажмите «Обновить точное местоположение» и разрешите GPS." : "IP only estimates your region and can be wrong. Refresh precise location and allow GPS."}</p>}
        </header>

        {location ? (
          <section className="px-5 pb-5 sm:px-8 sm:pb-8">
            <div className="overflow-hidden rounded-2xl border border-violet-200/70 dark:border-white/10">
              <iframe title={ru ? "Карта вашего местоположения" : "Map of your location"} src={mapUrl} className="h-[360px] w-full border-0 bg-slate-100 sm:h-[440px]" loading="lazy" referrerPolicy="no-referrer" />
            </div>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{ru ? "Метка на карте поставлена по координатам устройства. Название города определяется отдельно и может отличаться от района." : "The map pin uses your device coordinates. The city name is resolved separately and may differ from the neighbourhood."}</p>
          </section>
        ) : (
          <section className="p-5 sm:p-8">
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">{ru ? "Разрешите доступ к местоположению в браузере, затем нажмите кнопку обновления GPS." : "Allow location access in your browser, then refresh GPS."}</p>
          </section>
        )}

        <section className="p-5 sm:p-8">
          <h2 className="mb-3 text-lg font-extrabold text-slate-900 dark:text-white">{ru ? "Что находится рядом" : "Find places nearby"}</h2>
          <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
            {PLACES.map(place => <Link key={place.slug} href={`/navigator/${place.slug}/`} className="flex min-h-12 min-w-0 items-center gap-2 overflow-hidden rounded-xl bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-violet-50 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-violet-400/10"><span aria-hidden="true">{place.icon}</span><span className="min-w-0 break-words">{ru ? place.ru : place.en}</span></Link>)}
          </div>
        </section>

        <section className="m-5 mt-0 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5 dark:border-violet-300/15 dark:bg-violet-400/10 sm:m-8 sm:mt-0">
          <h2 className="font-extrabold text-slate-900 dark:text-white">{ru ? "Обсудим это в HiMeet?" : "Join the conversation on HiMeet"}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{ru ? "Общайтесь с людьми рядом и по всему миру, находите сообщества и открывайте цифровые возможности." : "Connect with people nearby and worldwide, discover communities and explore digital opportunities."}</p>
          <a href="https://himeet.online/#hm-world-services" className="btn btn-primary mt-3">{ru ? "Присоединиться к HiMeet" : "Join HiMeet"} →</a>
        </section>
      </article>
    </main>
  );
}
