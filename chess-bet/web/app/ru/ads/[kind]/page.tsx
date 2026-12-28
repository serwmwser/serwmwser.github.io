import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeoLandingPage from "@/components/SeoLandingPage";
import { SITE, landingJsonLd } from "@/lib/seoLandings";
import { AD_LANDINGS } from "@/lib/seoLandingsAds";

export const dynamicParams = false;

export function generateStaticParams() {
  return AD_LANDINGS.map((l) => ({ kind: l.slug }));
}

function find(kind: string) {
  return AD_LANDINGS.find((l) => l.slug === kind);
}

export function generateMetadata({ params }: { params: { kind: string } }): Metadata {
  const l = find(params.kind);
  if (!l) return {};
  const path = `/ru/ads/${l.slug}/`;
  const enPath = `/ads/${l.slug}/`;
  return {
    title: { absolute: l.ru.title },
    description: l.ru.desc,
    keywords: [...l.ru.keywords, ...l.en.keywords],
    alternates: { canonical: path, languages: { ru: path, en: enPath, "x-default": enPath } },
    openGraph: { type: "website", url: SITE + path, locale: "ru_RU", title: l.ru.title, description: l.ru.desc, images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: l.ru.title, description: l.ru.desc, images: ["/og.png"] },
  };
}

export default function RuAdKindLanding({ params }: { params: { kind: string } }) {
  const l = find(params.kind);
  if (!l) notFound();
  const path = `/ru/ads/${l.slug}/`;
  const jsonLd = landingJsonLd({
    path,
    title: l.ru.title,
    description: l.ru.desc,
    crumbs: [["HiMeet", "/"], ["Объявления", "/ads/"], [l.ru.name, path]],
    faq: l.ru.faq,
    lang: "ru",
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SeoLandingPage landing={l} hub="ads" locale="ru" />
    </>
  );
}
