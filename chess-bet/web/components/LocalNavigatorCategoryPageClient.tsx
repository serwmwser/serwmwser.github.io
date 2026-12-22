"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT } from "@/components/LocationManager";
import { useApp } from "@/lib/ctx";
type LocationValue = { latitude:number; longitude:number; city?:string; country?:string; source?:"gps"|"ip" };
const PLACES = [
 {slug:"shops",icon:"🛒",ru:"Магазины",en:"Shops",query:"supermarket",ruDesc:"Найдите супермаркеты, продуктовые магазины и торговые точки рядом с вами.",enDesc:"Find supermarkets, grocery stores and shops near your location."},
 {slug:"cafes",icon:"☕",ru:"Кафе",en:"Cafes",query:"cafe",ruDesc:"Посмотрите кафе, кофейни и места, где можно перекусить поблизости.",enDesc:"Explore nearby cafes, coffee shops and places to grab a bite."},
 {slug:"pharmacies",icon:"💊",ru:"Аптеки",en:"Pharmacies",query:"pharmacy",ruDesc:"Найдите ближайшие аптеки и пункты продажи лекарств.",enDesc:"Find nearby pharmacies and medicine stores."},
 {slug:"hospitals",icon:"🏥",ru:"Больницы",en:"Hospitals",query:"hospital",ruDesc:"Посмотрите больницы и медицинские учреждения поблизости. При экстренной ситуации звоните в местную службу экстренной помощи.",enDesc:"Find nearby hospitals and medical facilities. In an emergency, contact your local emergency service."},
 {slug:"transport",icon:"🚉",ru:"Транспорт",en:"Transport",query:"train station",ruDesc:"Найдите станции, остановки и транспортные узлы рядом с вами.",enDesc:"Find nearby stations, stops and transport hubs."},
 {slug:"fuel",icon:"⛽",ru:"Заправки",en:"Fuel",query:"petrol station",ruDesc:"Посмотрите автозаправочные станции и пункты зарядки поблизости.",enDesc:"Find nearby fuel stations and vehicle charging points."},
 {slug:"atms",icon:"🏧",ru:"Банкоматы",en:"ATMs",query:"ATM",ruDesc:"Найдите банкоматы рядом с вашим местоположением.",enDesc:"Find ATMs close to your location."},
 {slug:"attractions",icon:"🏛️",ru:"Достопримечательности",en:"Attractions",query:"tourist attraction",ruDesc:"Откройте интересные места, достопримечательности и туристические объекты поблизости.",enDesc:"Discover nearby landmarks, attractions and places of interest."}
];
export default function LocalNavigatorCategoryPageClient({category}:{category:string}){
 const {lang}=useApp(); const ru=lang==="ru"; const [location,setLocation]=useState<LocationValue|null>(null);
 const item=PLACES.find(p=>p.slug===category);
 useEffect(()=>{setLocation(getSavedHiMeetLocation());const update=(e:Event)=>setLocation((e as CustomEvent<LocationValue>).detail||null);window.addEventListener(HIMEET_LOCATION_EVENT,update);return()=>window.removeEventListener(HIMEET_LOCATION_EVENT,update)},[]);
 const placeName=[location?.city,location?.country].filter(Boolean).join(", ")||(location? `${location.latitude}, ${location.longitude}`:"");
 const searchTerm=item?`${item.query}${placeName?` near ${placeName}`:""}`:"";
 const mapUrl=useMemo(()=>`https://www.google.com/maps?q=${encodeURIComponent(searchTerm)}&output=embed`,[searchTerm]);
 const searchUrl=`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchTerm)}`;
 if(!item)return null;
 return <main className="mx-auto min-h-[65vh] w-full max-w-5xl px-3 py-8 sm:px-5">
  <Link href="/navigator/" className="text-sm font-bold text-violet-700 hover:underline dark:text-violet-300">← {ru?"Назад к разделам навигатора":"Back to navigator"}</Link>
  <article className="mt-5 overflow-hidden rounded-3xl border border-violet-200/70 bg-white/95 shadow-xl dark:border-white/10 dark:bg-slate-900/80">
   <header className="p-5 sm:p-8">
    <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-700 dark:text-violet-300">HiMeet Local · Navigator</p>
    <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white"><span aria-hidden="true">{item.icon} </span>{ru?item.ru:item.en}</h1>
    <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{ru?item.ruDesc:item.enDesc}</p>
    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{placeName||(ru?"Местоположение не определено":"Location not available")}</p>
    {location?.source==="ip"&&<p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{ru?"Местоположение определено приблизительно по IP. Для точности разрешите GPS.":"Location is approximate from IP. Allow GPS for better accuracy."}</p>}
   </header>
   <div className="px-3 sm:px-5"><iframe title={ru?`Карта: ${item.ru}`:`Map: ${item.en}`} src={mapUrl} className="h-[380px] w-full rounded-2xl border-0 bg-slate-100" loading="lazy" referrerPolicy="no-referrer-when-downgrade"/></div>
   <section className="flex flex-col gap-3 p-5 sm:flex-row sm:p-8">
    <a href={searchUrl} target="_blank" rel="noreferrer" className="flex min-h-12 flex-1 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white hover:bg-violet-700">{ru?"Открыть результаты поиска →":"Open search results →"}</a>
    {location&&<a href={`https://www.google.com/maps/dir/?api=1&origin=${location.latitude}%2C${location.longitude}&destination=${encodeURIComponent(item.query)}`} target="_blank" rel="noreferrer" className="flex min-h-12 flex-1 items-center justify-center rounded-xl border border-violet-300 px-4 text-sm font-bold text-violet-800 dark:border-violet-300/30 dark:text-violet-200">{ru?"Построить маршрут →":"Get directions →"}</a>}
   </section>
   <section className="m-5 mt-0 rounded-2xl border border-violet-200/70 bg-violet-50/70 p-5 dark:border-violet-300/15 dark:bg-violet-400/10 sm:m-8 sm:mt-0">
    <h2 className="font-extrabold text-slate-900 dark:text-white">{ru?"Обсудим это в HiMeet?":"Join the conversation on HiMeet"}</h2>
    <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{ru?"Общайтесь с людьми рядом и по всему миру, находите сообщества и открывайте цифровые возможности.":"Connect with people nearby and worldwide, discover communities and explore digital opportunities."}</p>
    <a href="/#hm-world-services" className="btn btn-primary mt-3">{ru?"Присоединиться к HiMeet":"Join HiMeet"} →</a>
   </section>
  </article>
 </main>
}
