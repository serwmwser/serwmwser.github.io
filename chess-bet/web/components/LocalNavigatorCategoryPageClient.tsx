"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT, refreshHiMeetLocation } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";

type LocationValue = { latitude: number; longitude: number; accuracy?: number; city?: string; region?: string; country?: string; source?: "gps" | "ip"; updatedAt?: number };

const PLACES = [
  { slug: "shops", icon: "🛒", ru: "Магазины", en: "Shops", query: "supermarket", ruDesc: "Найдите супермаркеты, продуктовые магазины и торговые точки рядом с вами.", enDesc: "Find supermarkets, grocery stores and shops near your location." },
  { slug: "cafes", icon: "☕", ru: "Кафе", en: "Cafes", query: "cafe", ruDesc: "Посмотрите кафе, кофейни и места, где можно перекусить поблизости.", enDesc: "Explore nearby cafes, coffee shops and places to grab a bite." },
  { slug: "pharmacies", icon: "💊", ru: "Аптеки", en: "Pharmacies", query: "pharmacy", ruDesc: "Найдите ближайшие аптеки и пункты продажи лекарств.", enDesc: "Find nearby pharmacies and medicine stores." },
  { slug: "hospitals", icon: "🏥", ru: "Больницы", en: "Hospitals", query: "hospital", ruDesc: "Посмотрите больницы и медицинские учреждения поблизости. При экстренной ситуации звоните в местную службу экстренной помощи.", enDesc: "Find nearby hospitals and medical facilities. In an emergency, contact your local emergency service." },
  { slug: "transport", icon: "🚉", ru: "Транспорт", en: "Transport", query: "train station", ruDesc: "Найдите станции, остановки и транспортные узлы рядом с вами.", enDesc: "Find nearby stations, stops and transport hubs." },
  { slug: "fuel", icon: "⛽", ru: "Заправки", en: "Fuel", query: "fuel", ruDesc: "Посмотрите автозаправочные станции и пункты зарядки поблизости.", enDesc: "Find nearby fuel stations and vehicle charging points." },
  { slug: "atms", icon: "🏧", ru: "Банкоматы", en: "ATMs", query: "ATM", ruDesc: "Найдите банкоматы рядом с вашим местоположением.", enDesc: "Find ATMs close to your location." },
  { slug: "attractions", icon: "🏛️", ru: "Достопримечательности", en: "Attractions", query: "tourist attraction", ruDesc: "Откройте интересные места, достопримечательности и туристические объекты поблизости.", enDesc: "Discover nearby landmarks, attractions and places of interest." },
];

export default function LocalNavigatorCategoryPageClient({ category }: { category: string }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [location, setLocation] = useState<LocationValue | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const item = PLACES.find(place => place.slug === category);

  useEffect(() => {
    setLocation(getSavedHiMeetLocation());
    const update = (event: Event) => setLocation((event as CustomEvent<LocationValue>).detail || null);
    window.addEventListener(HIMEET_LOCATION_EVENT, update);
    return () => window.removeEventListener(HIMEET_LOCATION_EVENT, update);
  }, []);

  const coordinates = location ? `${location.latitude},${location.longitude}` : "";
  const placeName = [location?.city, location?.region, location?.country].filter(Boolean).join(", ");
  const mapUrl = useMemo(() => {
    if (!location) return "";
    const { latitude, longitude } = location;
    const bbox = [longitude - 0.035, latitude - 0.022, longitude + 0.035, latitude + 0.022].join("%2C");
    return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;
  }, [location]);
  const searchUrl = item && location
    ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(item.query + " near " + coordinates)}`
    : "";

  async function refreshLocation() {
    setRefreshing(true);
    setError("");
    try { setLocation(await refreshHiMeetLocation()); }
    catch { setError(ru ? "Не удалось получить GPS. Проверьте разрешение геолокации браузера." : "Could not get GPS. Check your browser location permission."); }
    finally { setRefreshing(false); }
  }

  if (!item) return null;
  return (
    <main className="mx-auto min-h-[65vh] w-full max-w-4xl min-w-0 overflow-x-clip px-3 py-8 sm:px-5">
      <Link href="/navigator/" className="inline-flex items-center gap-2 text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">← {ru ? "Все разделы навигатора" : "Back to navigator"}</Link>
      <article className="mt-5 min-w-0 max-w-full rounded-3xl border border-violet-200/70 bg-white/90 p-4 shadow-xl shadow-violet-950/5 dark:border-white/10 dark:bg-slate-900/80 sm:p-8">
        <div className="text-xs font-bold uppercase tracking-[.15em] text-violet-600 dark:text-violet-300">HiMeet World · Local Navigator</div>
        <h1 className="mt-3 break-words text-2xl font-black leading-tight text-slate-950 dark:text-white sm:text-4xl"><span aria-hidden="true">{item.icon} </span>{ru ? item.ru : item.en}</h1>
        <p className="mt-4 text-base leading-7 text-slate-700 dark:text-slate-200">{ru ? item.ruDesc : item.enDesc}</p>
        <p className="mt-3 break-words text-sm text-slate-500 dark:text-slate-400">{placeName || (location ? coordinates : (ru ? "Местоположение не определено" : "Location not available"))}</p>
        {location && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{location.source === "gps" ? (ru ? "GPS · точность около " : "GPS · accuracy about ") + (location.accuracy ? Math.round(location.accuracy) + (ru ? " м" : " m") : (ru ? "не указана" : "unknown")) : (ru ? "Приблизительно по IP — уточните через GPS" : "Approximate IP location — refine with GPS")}</p>}
        <button type="button" onClick={() => void refreshLocation()} disabled={refreshing} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white disabled:opacity-50">{refreshing ? (ru ? "Определяем…" : "Locating…") : (ru ? "Обновить GPS" : "Refresh GPS")}</button>
        {error && <p role="status" className="mt-2 text-sm text-rose-600">{error}</p>}
        {location ? <>
          <div className="mt-6 overflow-hidden rounded-2xl border border-violet-200/70 dark:border-white/10">
            <iframe title={ru ? `Карта рядом: ${item.ru}` : `Nearby map: ${item.en}`} src={mapUrl} className="h-[360px] w-full border-0 bg-slate-100" loading="lazy" referrerPolicy="no-referrer" />
          </div>
          <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-violet-600 px-4 text-center text-sm font-bold text-white hover:bg-violet-700">{ru ? "Найти места этой категории ↗" : "Search this category ↗"}</a>
        </> : <section className="mt-6 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5 dark:border-violet-300/15 dark:bg-violet-400/10">
          <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">{ru ? "Чтобы показать район на карте, разрешите доступ к геолокации." : "Allow location access to show your area on the map."}</p>
        </section>}
        <div className="mt-8 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-4 dark:border-violet-300/15 dark:bg-violet-400/10 sm:p-5">
          <h2 className="font-extrabold text-slate-900 dark:text-white">{ru ? "Обсудим это в HiMeet?" : "Join the conversation on HiMeet"}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{ru ? "Общайтесь с людьми рядом и по всему миру, находите сообщества и открывайте цифровые возможности." : "Connect with people nearby and worldwide, discover communities and explore digital opportunities."}</p>
          <a href="https://himeet.online/#hm-world-services" className="btn btn-primary mt-3 inline-flex max-w-full flex-wrap">{ru ? "Присоединиться к HiMeet" : "Join HiMeet"} →</a>
        </div>
      </article>
    </main>
  );
}
