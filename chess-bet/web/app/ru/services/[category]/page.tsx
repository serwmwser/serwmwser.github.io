import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SeoLandingPage from "@/components/SeoLandingPage";
import { SITE, landingJsonLd } from "@/lib/seoLandings";
import { SERVICE_LANDINGS } from "@/lib/seoLandingsServices";

export const dynamicParams = false;

export function generateStaticParams() {
  return SERVICE_LANDINGS.map((l) => ({ category: l.slug }));
}

function find(slug: string) {
  return SERVICE_LANDINGS.find((l) => l.slug === slug);
}

export function generateMetadata({ params }: { params: { category: string } }): Metadata {
  const l = find(params.category);
  if (!l) return {};
  const path = `/ru/services/${l.slug}/`;
  const enPath = `/services/${l.slug}/`;
  return {
    title: { absolute: l.ru.title },
    description: l.ru.desc,
    keywords: [...l.ru.keywords, ...l.en.keywords],
    alternates: { canonical: path, languages: { ru: path, en: enPath, "x-default": enPath } },
    openGraph: { type: "website", url: SITE + path, locale: "ru_RU", title: l.ru.title, description: l.ru.desc, images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: l.ru.title, description: l.ru.desc, images: ["/og.png"] },
  };
}

export default function RuServiceCategoryLanding({ params }: { params: { category: string } }) {
  const l = find(params.category);
  if (!l) notFound();
  const path = `/ru/services/${l.slug}/`;
  const jsonLd = landingJsonLd({
    path,
    title: l.ru.title,
    description: l.ru.desc,
    crumbs: [["HiMeet", "/"], ["Биржа услуг", "/services/"], [l.ru.name, path]],
    faq: l.ru.faq,
    lang: "ru",
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SeoLandingPage landing={l} hub="services" locale="ru" />
    </>
  );
}
