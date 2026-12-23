"use client";
import { useEffect, useState, type FormEvent } from "react";
import { API_URL } from "@/lib/config";
import Link from "next/link";
import { useApp } from "@/lib/ctx";

type Item = { id:string; type:string; title:string; description:string; url:string; source:string };
type Payload = { ok:boolean; internal:Record<string,Item[]>; web:Item[]; webError:boolean };
const GROUPS: Record<string,[string,string]> = {
 profiles:["Люди","People"], posts:["Публикации","Posts"], communities:["Сообщества","Communities"],
 ads:["Объявления","Classifieds"], services:["Услуги","Services"]
};
export default function SearchClient() {
 const {lang}=useApp(); const ru=lang==="ru";
 const [q,setQ]=useState(""); const [searchedQuery,setSearchedQuery]=useState(""); const [mode,setMode]=useState<"all"|"web">("all");
 const [data,setData]=useState<Payload|null>(null); const [busy,setBusy]=useState(false); const [error,setError]=useState("");
 const [translations,setTranslations]=useState<Record<string,string>>({}); const [translating,setTranslating]=useState<string>("");
 async function search(e?:FormEvent, query?:string) {
  e?.preventDefault(); const term=(query ?? q).trim(); if(term.length<2)return;
  setSearchedQuery(term);
  setBusy(true);setError("");setData(null);setTranslations({});
  try { const p=new URLSearchParams({q:term,mode,lang:lang||"en"});
   const r=await fetch(API_URL.replace(/\/+$/,"")+"/api/search?"+p.toString(),{cache:"no-store"});
   const j=await r.json(); if(!r.ok||!j.ok)throw new Error(j.error||"search_failed");setData(j as Payload);
  } catch {setError(ru?"Поиск сейчас недоступен. Попробуйте ещё раз.":"Search is temporarily unavailable. Please try again.");}
  finally{setBusy(false);}
 }
 useEffect(() => {
  const initialQuery = new URLSearchParams(window.location.search).get("q")?.trim() || "";
  if (initialQuery.length >= 2) {
   setQ(initialQuery);
   void search(undefined, initialQuery);
  }
 }, []);
 async function translate(item:Item) {
  if(translations[item.id]) {setTranslations(v=>{const n={...v};delete n[item.id];return n;});return;}
  setTranslating(item.id);
  try {
   // Moldovan is represented by Romanian (ro) in the app language selector.
   const target=(lang||"en").slice(0,2);
   const g="himeetsearch"+crypto.randomUUID().replace(/-/g,"");
   const r=await fetch(API_URL.replace(/\/+$/,"")+"/api/page-translate",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({g,to:target,text:item.title+"\n"+item.description})});
   const j=await r.json();if(!r.ok||!j.ok)throw new Error("translate");
   setTranslations(v=>({...v,[item.id]:j.text}));
  } catch {setError(ru?"Перевод недоступен для этого результата. Оригинал сохранён.":"Translation is unavailable for this result. The original is preserved.");}
  finally{setTranslating("");}
 }
 const groupOrder=["communities","profiles","posts","ads","services"]; const groups=data?groupOrder.map(key=>[key,data.internal?.[key]||[]] as [string,Item[]]).filter(([,items])=>items.length):[];
 const resultHref=(item:Item)=>item.type==="community"?`/communities/?q=${encodeURIComponent(searchedQuery.slice(0,40))}`:item.type==="service"?`/services/?q=${encodeURIComponent(searchedQuery)}`:item.url;
 return <main className="mx-auto w-full max-w-5xl px-3 py-7 sm:px-5">
  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
   <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-violet-700 shadow-sm hover:bg-violet-50 dark:border-white/10 dark:bg-slate-900 dark:text-violet-300 dark:hover:bg-white/5">← {ru?"Вернуться в HiMeet":"Back to HiMeet"}</Link>
   <Link href="/play/" className="inline-flex min-h-11 items-center rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white hover:bg-violet-700">{ru?"Открыть приложение":"Open app"} →</Link>
  </div>
  <header className="mb-6"><p className="text-sm font-bold text-violet-600">HiMeet World</p><h1 className="mt-1 text-3xl font-black">{ru?"Единый поиск":"Unified search"}</h1>
   <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{ru?"Ищите публичные профили, публикации, сообщества, объявления, услуги и открытые сайты.":"Find public profiles, posts, communities, classifieds, services and open websites."}</p></header>
  <form onSubmit={search} className="flex w-full min-w-0 flex-row items-center gap-2 rounded-2xl border border-violet-200 bg-white p-2 shadow-sm dark:border-white/10 dark:bg-slate-900">
   <label className="flex h-12 min-h-12 min-w-0 flex-1 items-center gap-3 px-2 sm:px-3"><span aria-hidden="true">⌕</span><input aria-label={ru?"Поисковый запрос":"Search query"} value={q} onChange={e=>setQ(e.target.value)} maxLength={80} minLength={2} placeholder={ru?"Что ищем?":"What are you looking for?"} className="w-full bg-transparent text-base outline-none" /></label>
   <button type="submit" disabled={busy||q.trim().length<2} className="h-12 min-h-12 shrink-0 whitespace-nowrap rounded-xl bg-violet-600 px-3 text-sm font-bold text-white disabled:opacity-50 sm:px-5 sm:text-base">{busy?(ru?"Ищем…":"Searching…"):(ru?"Найти":"Search")}</button>
  </form>
  <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={ru?"Область поиска":"Search scope"}>
   <button type="button" onClick={()=>{setMode("all");setData(null);}} aria-pressed={mode==="all"} className={"rounded-full px-4 py-2 text-sm font-semibold "+(mode==="all"?"bg-violet-600 text-white":"bg-slate-100 dark:bg-white/10")}>{ru?"HiMeet + интернет":"HiMeet + web"}</button>
   <button type="button" onClick={()=>{setMode("web");setData(null);}} aria-pressed={mode==="web"} className={"rounded-full px-4 py-2 text-sm font-semibold "+(mode==="web"?"bg-violet-600 text-white":"bg-slate-100 dark:bg-white/10")}>{ru?"Только интернет":"Web only"}</button>
  </div>
  {error&&<p role="status" className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">{error}</p>}
  {busy&&<p className="mt-6 text-sm opacity-70">{ru?"Выполняется поиск…":"Searching…"}</p>}
  {data&&<div className="mt-7 space-y-7">
   {groups.length>0&&<h2 className="text-xl font-black">{ru?"Сначала результаты HiMeet":"HiMeet results first"}</h2>}
   {groups.map(([key,items])=><section key={key}><h2 className="mb-3 text-lg font-bold">{GROUPS[key]?.[ru?0:1]||key}</h2><div className="grid gap-3 sm:grid-cols-2">{items.map(item=><article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 p-4 dark:border-white/10"><p className="text-xs font-semibold text-violet-600">{item.source}</p><a href={resultHref(item)} className="mt-1 block break-words font-bold hover:underline">{item.title}</a>{item.description&&<p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">{item.description}</p>}{translations[item.id]&&<p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-violet-50 p-3 text-sm dark:bg-violet-400/10">{translations[item.id]}</p>}<button type="button" disabled={translating===item.id} onClick={()=>translate(item)} className="mt-3 text-xs font-semibold text-violet-700 underline dark:text-violet-300">{translating===item.id?(ru?"Переводим…":"Translating…"):translations[item.id]?(ru?"Скрыть перевод":"Hide translation"):(ru?"Перевести · оригинал сохранится":"Translate · keep original")}</button></article>)}</div></section>)}
   {data.web.length>0&&<section><h2 className="mb-3 text-xl font-black">{ru?"Затем результаты из интернета":"Then results from the web"}</h2><div className="space-y-3">{data.web.map(item=><article key={item.id} className="rounded-2xl border border-slate-200 p-4 dark:border-white/10"><p className="text-xs text-slate-500">{item.source}</p><a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 block break-words font-bold text-violet-700 hover:underline dark:text-violet-300">{item.title} ↗</a>{item.description&&<p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{item.description}</p>}{translations[item.id]&&<p className="mt-3 whitespace-pre-wrap rounded-lg bg-violet-50 p-3 text-sm dark:bg-violet-400/10">{translations[item.id]}</p>}<button type="button" disabled={translating===item.id} onClick={()=>translate(item)} className="mt-3 text-xs font-semibold text-violet-700 underline dark:text-violet-300">{translating===item.id?(ru?"Переводим…":"Translating…"):translations[item.id]?(ru?"Скрыть перевод":"Hide translation"):(ru?"Перевести · оригинал сохранится":"Translate · keep original")}</button></article>)}</div></section>}
   {data.webError&&<p className="text-sm text-amber-700">{ru?"Внешний поисковик временно не ответил. Внутренние результаты показаны отдельно.":"The external search provider did not respond. HiMeet results are shown separately."}</p>}
   {!groups.length&&!data.web.length&&<p className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-white/5">{ru?"Ничего не найдено. Попробуйте изменить запрос.":"No results found. Try a different query."}</p>}
   <p className="text-xs text-slate-500">{ru?"В поиске участвуют только публичные данные. Личные сообщения и закрытые разделы не индексируются.":"Only public data is searchable. Private messages and closed areas are never indexed."}</p>
  </div>}
 </main>;
}
