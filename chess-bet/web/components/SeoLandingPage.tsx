"use client";
// Общий вид SEO-лендингов /ads/<slug>/ и /services/<slug>/: текст RU/EN, живые карточки с API,
// вопросы-ответы, перелинковка на соседние лендинги и кнопка перехода в приложение.
import { useEffect, useState } from "react";
import Link from "next/link";
import PageShell from "./PageShell";
import AdCard from "./AdCard";
import SectionDescription from "./SectionDescription";
import { API_URL } from "@/lib/config";
import { listAds, type Ad } from "@/lib/classifieds";
import type { SeoLanding } from "@/lib/seoLandings";
import { AD_LANDINGS } from "@/lib/seoLandingsAds";
import { SERVICE_LANDINGS } from "@/lib/seoLandingsServices";

type ServiceItem = { id: number; kind: "service" | "task"; category: string; title: string; price: number | null; currency: string; owner: { address: string; name: string; avatar: string } };

const MAX_LIVE = 6;

export default function SeoLandingPage({ landing, hub, locale }: { landing: SeoLanding; hub: "ads" | "services"; locale: "ru" | "en" }) {
  const ru = locale === "ru";
  const t = ru ? landing.ru : landing.en;
  const ads = hub === "ads";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [adsItems, setAdsItems] = useState<Ad[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    (async () => {
      try {
        if (ads && landing.kind) {
          const r = await listAds({ kind: landing.kind, country: "", city: "", q: "" }, 0);
          if (alive) setAdsItems(r.items.slice(0, MAX_LIVE));
        } else if (!ads && landing.category) {
          const r = await fetch(`${API_URL}/api/services/list?category=${encodeURIComponent(landing.category)}`, { cache: "no-store" });
          const j = (await r.json()) as { ok: boolean; items?: ServiceItem[] };
          if (alive) {
            if (!j.ok) throw new Error("error");
            setServices((j.items || []).slice(0, MAX_LIVE));
          }
        }
      } catch {
        if (alive) setError(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [ads, landing.kind, landing.category]);

  const hubPath = ads ? "/ads/" : "/services/";
  const hubName = ads ? (ru ? "Объявления" : "Classifieds") : (ru ? "Биржа услуг" : "Services marketplace");
  const ctaHref = ads ? `/ads/?kind=${landing.kind}` : `/services/?category=${encodeURIComponent(landing.category || "")}`;
  const ctaLabel = ads ? (ru ? "Смотреть объявления в приложении" : "Browse listings in the app") : (ru ? "Открыть категорию в бирже услуг" : "Open this category on the marketplace");
  const postHref = ads ? "/ads/" : "/services/";
  const postLabel = ads ? (ru ? "Подать объявление" : "Post an ad") : (ru ? "Разместить услугу или задание" : "Post a service or task");
  const siblings = (ads ? AD_LANDINGS : SERVICE_LANDINGS).filter((x) => x.slug !== landing.slug);
  const altHref = ads ? (ru ? `/ads/${landing.slug}/` : `/ru/ads/${landing.slug}/`) : (ru ? `/services/${landing.slug}/` : `/ru/services/${landing.slug}/`);
  const altLabel = ru ? "Read in English" : "Читать по-русски";
  const liveEmpty = ads ? (ru ? "В этом разделе пока нет активных объявлений — станьте первым." : "No active listings in this section yet — be the first.") : (ru ? "В этой категории пока нет активных предложений — опубликуйте своё." : "No active offers in this category yet — post yours.");

  return (
    <div lang={ru ? "ru" : "en"}>
    <PageShell title={t.h1} intro={t.intro}>
      <nav aria-label="Breadcrumb" className="hm-section-breadcrumb flex flex-wrap items-center gap-x-2 text-xs opacity-70">
        <span><Link href="/" className="underline">HiMeet</Link> › <Link href={hubPath} className="underline">{hubName}</Link> › <span>{t.name}</span></span>
        <Link href={altHref} hrefLang={ru ? "en" : "ru"} className="underline">{altLabel}</Link>
      </nav>

      <div className="flex flex-col sm:flex-row gap-2">
        <Link href={ctaHref} className="btn btn-primary flex-1 justify-center text-center">{ctaLabel}</Link>
        <Link href={postHref} className="btn btn-ghost flex-1 justify-center text-center">{postLabel}</Link>
      </div>

      <section className="card space-y-2" aria-label={ru ? "Что здесь есть" : "What you can find here"}>
        <h2 className="text-lg font-bold">{t.name}</h2>
        <ul className="list-disc pl-5 space-y-1 text-sm opacity-90">
          {t.bullets.map((b) => <li key={b}>{b}</li>)}
        </ul>
      </section>

      <section className="space-y-3" aria-label={ru ? "Актуальные предложения" : "Live listings"}>
        <h2 className="text-lg font-bold">{ru ? "Сейчас на площадке" : "Live on the marketplace"}</h2>
        {loading && <div className="card text-sm opacity-75" aria-busy="true">{ru ? "Загружаем предложения…" : "Loading listings…"}</div>}
        {!loading && error && (
          <div className="card text-sm opacity-80">
            {ru ? "Не удалось загрузить предложения. " : "Could not load listings. "}
            <Link href={hubPath} className="underline">{ru ? "Открыть весь раздел" : "Open the full section"}</Link>
          </div>
        )}
        {!loading && !error && ads && adsItems.length === 0 && <div className="card text-sm opacity-80">{liveEmpty}</div>}
        {!loading && !error && !ads && services.length === 0 && <div className="card text-sm opacity-80">{liveEmpty}</div>}
        {!loading && !error && ads && adsItems.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {adsItems.map((a) => <AdCard key={a.id} ad={a} />)}
          </div>
        )}
        {!loading && !error && !ads && services.length > 0 && (
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {services.map((s) => (
              <li key={s.id} className="card flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="chip">{s.kind === "service" ? (ru ? "Услуга" : "Service") : (ru ? "Задание" : "Task")} · {s.category}</span>
                  <strong>{s.price === null ? (ru ? "По договорённости" : "Negotiable") : `${s.price} ${s.currency}`}</strong>
                </div>
                <Link href={`/services/?category=${encodeURIComponent(landing.category || s.category)}#service-listing-${s.id}`} className="font-semibold underline underline-offset-2">{s.title}</Link>
                {s.owner?.name && <span className="text-xs opacity-70">{s.owner.name}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {t.body.map((p) => (
        <section key={p} className="card"><SectionDescription text={p} textClassName="text-sm opacity-90" /></section>
      ))}

      <section className="card space-y-3" aria-label={ru ? "Похожие запросы" : "Related searches"}>
        <h2 className="text-lg font-bold">{ru ? "Что ещё ищут на HiMeet" : "What else people search for on HiMeet"}</h2>
        <p className="text-xs opacity-70">{t.keywords.join(" · ")}</p>
      </section>

      <section className="space-y-2" aria-label={ru ? "Вопросы и ответы" : "Questions and answers"}>
        <h2 className="text-lg font-bold">{ru ? "Частые вопросы" : "Frequently asked questions"}</h2>
        {t.faq.map(([q, a]) => (
          <details key={q} className="card">
            <summary className="font-semibold cursor-pointer">{q}</summary>
            <SectionDescription className="mt-2" text={a} textClassName="text-sm opacity-85" />
          </details>
        ))}
      </section>

      <nav aria-label={ru ? "Другие разделы" : "More sections"} className="card space-y-3">
        <h2 className="text-lg font-bold">{ads ? (ru ? "Другие разделы объявлений" : "More classifieds sections") : (ru ? "Другие категории услуг" : "More service categories")}</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          {siblings.map((s) => (
            <li key={s.slug}><Link href={`${hubPath}${s.slug}/`} className="underline underline-offset-2">{ru ? s.ru.name : s.en.name}</Link></li>
          ))}
          <li><Link href={hubPath} className="underline underline-offset-2">{ru ? "Весь раздел" : "Full section"}</Link></li>
          <li><Link href={ads ? "/services/" : "/ads/"} className="underline underline-offset-2">{ads ? (ru ? "Биржа услуг" : "Services marketplace") : (ru ? "Доска объявлений" : "Classifieds")}</Link></li>
          <li><Link href={ads ? "/free-classifieds/" : ru ? "/ru/sell-digital-goods/" : "/sell-digital-goods/"} className="underline underline-offset-2">{ads ? (ru ? "Бесплатные объявления" : "Free classifieds") : (ru ? "Продажа цифровых товаров и услуг" : "Sell digital goods and services")}</Link></li>
        </ul>
      </nav>

      <div className="flex flex-col sm:flex-row gap-2">
        <Link href={ctaHref} className="btn btn-primary flex-1 justify-center text-center">{ctaLabel}</Link>
        <Link href={postHref} className="btn btn-ghost flex-1 justify-center text-center">{postLabel}</Link>
      </div>
    </PageShell>
    </div>
  );
}
