"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT, refreshHiMeetLocation } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";
import SectionDescription from "@/components/SectionDescription";
type LocationValue = { latitude:number; longitude:number; city?:string; region?:string; country?:string; source?:"gps"|"ip" };
const PLACES = [
 {slug:"shops",icon:"🛒",ru:"Магазины",en:"Shops",query:"supermarket"},
 {slug:"cafes",icon:"☕",ru:"Кафе",en:"Cafes",query:"cafe"},
 {slug:"pharmacies",icon:"💊",ru:"Аптеки",en:"Pharmacies",query:"pharmacy"},
 {slug:"hospitals",icon:"🏥",ru:"Больницы",en:"Hospitals",query:"hospital"},
 {slug:"transport",icon:"🚉",ru:"Транспорт",en:"Transport",query:"train station"},
 {slug:"fuel",icon:"⛽",ru:"Заправки",en:"Fuel",query:"petrol station"},
 {slug:"atms",icon:"🏧",ru:"Банкоматы",en:"ATMs",query:"ATM"},
 {slug:"attractions",icon:"🏛️",ru:"Достопримечательности",en:"Attractions",query:"tourist attraction"}
];
export default function LocalNavigatorPageClient({showBackLink=true}:{showBackLink?:boolean}){
 const {lang}=useApp(); const ru=lang==="ru"; const [location,setLocation]=useState<LocationValue|null>(null); const [locating,setLocating]=useState(false); const [locationError,setLocationError]=useState("");
 useEffect(()=>{setLocation(getSavedHiMeetLocation());const update=(e:Event)=>setLocation((e as CustomEvent<LocationValue|null>).detail||null);window.addEventListener(HIMEET_LOCATION_EVENT,update);return()=>window.removeEventListener(HIMEET_LOCATION_EVENT,update)},[]);
 const refreshLocation=async()=>{setLocating(true);setLocationError("");try{setLocation(await refreshHiMeetLocation())}catch{setLocation(null);setLocationError(ru?"Не удалось обновить местоположение. Проверьте разрешение GPS и подключение к интернету.":"Could not refresh your location. Check GPS permission and your internet connection.")}finally{setLocating(false)}};
 const mapUrl=location?`https://www.openstreetmap.org/export/embed.html?bbox=${location.longitude-0.025}%2C${location.latitude-0.018}%2C${location.longitude+0.025}%2C${location.latitude+0.018}&layer=mapnik&marker=${location.latitude}%2C${location.longitude}`:"";
 return <main className="mx-auto min-h-[65vh] w-full max-w-5xl min-w-0 overflow-x-clip px-3 py-8 sm:px-5">
  {showBackLink&&<Link href="/" className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">← {ru?"Назад в HiMeet World":"Back to HiMeet World"}</Link>}
  <article className="mt-5 min-w-0 max-w-full overflow-hidden rounded-3xl border border-violet-200/70 bg-white/95 shadow-xl dark:border-white/10 dark:bg-slate-900/80">
   <header className="p-5 sm:p-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700 dark:text-violet-300">HiMeet Local · Navigator</p>
    <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white">{ru?"Навигатор рядом":"Explore nearby"}</h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{location?[location.city,location.region,location.country].filter(Boolean).join(", ")||(ru?"Ваше местоположение":"Your location"):(ru?"Местоположение пока не определено":"Location is not available yet")}</p>
    {location?.source==="ip"&&<SectionDescription className="mt-2" textClassName="text-xs text-amber-700 dark:text-amber-300" text={ru?"Местоположение определено приблизительно по IP. Для точности разрешите GPS.":"Location is approximate from IP. Allow GPS for better accuracy."} />}
    <button type="button" onClick={()=>void refreshLocation()} disabled={locating} className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-violet-300 px-4 py-2 text-sm font-bold text-violet-800 disabled:opacity-50 dark:border-violet-300/30 dark:text-violet-200">{locating?(ru?"Обновляем местоположение…":"Refreshing location…"):(ru?"Обновить местоположение":"Refresh location")}</button>
    {locationError&&<p role="status" className="mt-2 text-xs text-rose-600">{locationError}</p>}
   </header>
   {location?<section className="px-5 pb-5 sm:px-8"><h2 className="mb-3 text-lg font-extrabold text-slate-900 dark:text-white">{ru?"Карта вашего района":"Your local map"}</h2><div className="overflow-hidden rounded-2xl border border-violet-200 dark:border-violet-300/20"><iframe title={ru?"Карта местности HiMeet":"HiMeet local area map"} src={mapUrl} className="h-[420px] w-full border-0 sm:h-[520px]" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /></div><SectionDescription className="mt-2" textClassName="text-xs text-slate-500 dark:text-slate-400" text={ru?"Карта OpenStreetMap отображается прямо в HiMeet.":"OpenStreetMap is displayed directly inside HiMeet."} /></section>:<section className="p-5 sm:p-8"><p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">{ru?"Разрешите доступ к местоположению в браузере или настройте его в HiMeet.":"Allow location access in your browser or configure it in HiMeet."}</p><Link href="/settings/" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">{ru?"Настроить геолокацию":"Set up location"}</Link></section>}
   <section className="p-5 sm:p-8"><h2 className="mb-3 text-lg font-extrabold text-slate-900 dark:text-white">{ru?"Что находится рядом":"Find places nearby"}</h2>
    <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">{PLACES.map(p=><Link key={p.slug} href={`/navigator/${p.slug}/`} className="flex min-h-12 w-full min-w-0 items-center gap-2 overflow-hidden rounded-xl bg-slate-50 px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-violet-50 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-violet-400/10"><span className="shrink-0" aria-hidden="true">{p.icon}</span><span className="min-w-0 flex-1 break-words leading-snug [overflow-wrap:anywhere]">{ru?p.ru:p.en}</span></Link>)}</div>
    {location&&<a href={`https://www.google.com/maps/dir/?api=1&origin=${location.latitude}%2C${location.longitude}`} target="_blank" rel="noreferrer" className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white">{ru?"Построить маршрут от меня →":"Plan a route from my location →"}</a>}
   </section>
   <section className="m-5 mt-0 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5 dark:border-violet-300/15 dark:bg-violet-400/10 sm:m-8 sm:mt-0">
    <h2 className="font-extrabold text-slate-900 dark:text-white">{ru?"Обсудим это в HiMeet?":"Join the conversation on HiMeet"}</h2>
    <SectionDescription className="mt-1" textClassName="text-sm leading-6 text-slate-600 dark:text-slate-300" text={ru?"Общайтесь с людьми рядом и по всему миру, находите сообщества и открывайте цифровые возможности.":"Connect with people nearby and worldwide, discover communities and explore digital opportunities."} />
    <a href="https://himeet.online/#hm-world-services" className="btn btn-primary mt-3">{ru?"Присоединиться к HiMeet":"Join HiMeet"} →</a>
   </section>
  </article>
 </main>
}
