"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";

type LocationValue = { latitude: number; longitude: number; city?: string; country?: string; source?: "gps" | "ip" };

const PLACES = [
  { slug: "shops", icon: "🛒", ru: "Магазины", en: "Shops", query: "supermarket", ruDesc: "Найдите супермаркеты, продуктовые магазины и торговые точки рядом с вами.", enDesc: "Find supermarkets, grocery stores and shops near your location." },
  { slug: "cafes", icon: "☕", ru: "Кафе", en: "Cafes", query: "cafe", ruDesc: "Посмотрите кафе, кофейни и места, где можно перекусить поблизости.", enDesc: "Explore nearby cafes, coffee shops and places to grab a bite." },
  { slug: "pharmacies", icon: "💊", ru: "Аптеки", en: "Pharmacies", query: "pharmacy", ruDesc: "Найдите ближайшие аптеки и пункты продажи лекарств.", enDesc: "Find nearby pharmacies and medicine stores." },
  { slug: "hospitals", icon: "🏥", ru: "Больницы", en: "Hospitals", query: "hospital", ruDesc: "Посмотрите больницы и медицинские учреждения поблизости. При экстренной ситуации звоните в местную службу экстренной помощи.", enDesc: "Find nearby hospitals and medical facilities. In an emergency, contact your local emergency service." },
  { slug: "transport", icon: "🚉", ru: "Транспорт", en: "Transport", query: "train station", ruDesc: "Найдите станции, остановки и транспортные узлы рядом с вами.", enDesc: "Find nearby stations, stops and transport hubs." },
  { slug: "fuel", icon: "⛽", ru: "Заправки", en: "Fuel", query: "petrol station", ruDesc: "Посмотрите автозаправочные станции и пункты зарядки поблизости.", enDesc: "Find nearby fuel stations and vehicle charging points." },
  { slug: "atms", icon: "🏧", ru: "Банкоматы", en: "ATMs", query: "ATM", ruDesc: "Найдите банкоматы рядом с вашим местоположением.", enDesc: "Find ATMs close to your location." },
  { slug: "attractions", icon: "🏛️", ru: "Достопримечательности", en: "Attractions", query: "tourist attraction", ruDesc: "Откройте интересные места, достопримечательности и туристические объекты поблизости.", enDesc: "Discover nearby landmarks, attractions and places of interest." },
];

export default function LocalNavigatorCategoryPageClient({ category }: { category: string }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [location, setLocation] = useState<LocationValue | null>(null);
  const item = PLACES.find((place) => place.slug === category);

  useEffect(() => {
    setLocation(getSavedHiMeetLocation());
    const update = (event: Event) => setLocation((event as CustomEvent<LocationValue>).detail || null);
    window.addEventListener(HIMEET_LOCATION_EVENT, update);
    return () => window.removeEventListener(HIMEET_LOCATION_EVENT, update);
  }, []);

  const coordinates = location ? `${location.latitude},${location.longitude}` : "";
  const placeName = [location?.city, location?.country].filter(Boolean).join(", ");
  const mapQuery = item ? (location ? `${item.query} near ${coordinates}` : item.query) : "";
  const mapUrl = useMemo(
    () => `https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`,
    [mapQuery],
  );
  const searchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;
  const directionsUrl = location && item
    ? `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(coordinates)}&destination=${encodeURIComponent(`${item.query} near ${coordinates}`)}`
    : "";

  if (!item) return null;

  return (
    <main className="mx-auto min-h-[65vh] w-full max-w-4xl min-w-0 overflow-x-clip px-3 py-8 sm:px-5">
      <Link href="/navigator/" className="inline-flex items-center gap-2 text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">
        ← {ru ? "Все разделы навигатора" : "Back to navigator"}
      </Link>
      <article className="mt-5 min-w-0 max-w-full rounded-3xl border border-violet-200/70 bg-white/90 p-4 shadow-xl shadow-violet-950/5 dark:border-white/10 dark:bg-slate-900/80 sm:p-8">
        <div className="text-xs font-bold uppercase tracking-[.15em] text-violet-600 dark:text-violet-300">HiMeet World · Local Navigator</div>
        <h1 className="mt-3 min-w-0 max-w-full break-words text-xl font-black leading-tight text-slate-950 dark:text-white [overflow-wrap:anywhere] sm:text-4xl">
          <span aria-hidden="true">{item.icon} </span>{ru ? item.ru : item.en}
        </h1>
        <p className="mt-4 min-w-0 max-w-full whitespace-pre-line break-words text-sm leading-6 text-slate-700 dark:text-slate-200 [overflow-wrap:anywhere] sm:text-base sm:leading-7">
          {ru ? item.ruDesc : item.enDesc}
        </p>
        <p className="mt-3 min-w-0 max-w-full break-words text-xs text-slate-500 dark:text-slate-400 [overflow-wrap:anywhere] sm:text-sm">
          {placeName || (location ? coordinates : (ru ? "Местоположение не определено" : "Location not available"))}
        </p>
        {location?.source === "ip" && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
            {ru ? "Местоположение определено приблизительно по IP. Для точности разрешите GPS." : "Location is approximate from IP. Allow GPS for better accuracy."}
          </p>
        )}

        {location ? (
          <>
            <div className="mt-6 w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-white/10">
              <iframe
                title={ru ? `Карта: ${item.ru}` : `Map: ${item.en}`}
                src={mapUrl}
                className="block h-[380px] w-full max-w-full border-0 bg-slate-100"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 min-w-0 w-full flex-1 items-center justify-center rounded-xl bg-violet-600 px-4 text-center text-sm font-bold text-white hover:bg-violet-700">
                {ru ? "Все найденные места ↗" : "View search results ↗"}
              </a>
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-12 min-w-0 w-full flex-1 items-center justify-center rounded-xl border border-violet-300 px-4 text-center text-sm font-bold text-violet-800 hover:bg-violet-50 dark:border-violet-300/30 dark:text-violet-200 dark:hover:bg-white/5">
                {ru ? "Построить маршрут ↗" : "Get directions ↗"}
              </a>
            </div>
          </>
        ) : (
          <section className="mt-6 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5 dark:border-violet-300/15 dark:bg-violet-400/10">
            <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">
              {ru ? "Чтобы показать места рядом с вами на карте, сначала укажите местоположение в HiMeet или разрешите доступ к геолокации." : "To show nearby places on the map, first set your location in HiMeet or allow location access."}
            </p>
            <Link href="/settings/" className="btn btn-primary mt-3 inline-flex min-h-11 items-center justify-center">
              {ru ? "Настроить местоположение" : "Set up location"} →
            </Link>
          </section>
        )}

        <div className="mt-8 min-w-0 max-w-full rounded-2xl border border-violet-200/70 bg-violet-50/70 p-4 dark:border-violet-300/15 dark:bg-violet-400/10 sm:p-5">
          <h2 className="font-extrabold text-slate-900 dark:text-white">{ru ? "Обсудим это в HiMeet?" : "Join the conversation on HiMeet"}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
            {ru ? "Общайтесь с людьми рядом и по всему миру, находите сообщества и открывайте цифровые возможности." : "Connect with people nearby and worldwide, discover communities and explore digital opportunities."}
          </p>
          <a href="https://himeet.online/#hm-world-services" className="btn btn-primary mt-3 inline-flex max-w-full flex-wrap">
            {ru ? "Присоединиться к HiMeet" : "Join HiMeet"} →
          </a>
        </div>
      </article>
    </main>
  );
}