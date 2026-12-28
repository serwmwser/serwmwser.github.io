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
  const path = `/services/${l.slug}/`;
  return {
    title: { absolute: l.en.title },
    description: l.en.desc,
    keywords: [...l.ru.keywords, ...l.en.keywords],
    alternates: { canonical: path, languages: { en: path, ru: `/ru${path}`, "x-default": path } },
    openGraph: { type: "website", url: SITE + path, title: l.en.title, description: l.en.desc, images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: l.en.title, description: l.en.desc, images: ["/og.png"] },
  };
}

export default function ServiceCategoryLanding({ params }: { params: { category: string } }) {
  const l = find(params.category);
  if (!l) notFound();
  const path = `/services/${l.slug}/`;
  const jsonLd = landingJsonLd({
    path,
    title: l.en.title,
    description: l.en.desc,
    crumbs: [["HiMeet", "/"], ["Services marketplace", "/services/"], [l.en.name, path]],
    faq: l.en.faq,
    lang: "en",
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SeoLandingPage landing={l} hub="services" locale="en" />
    </>
  );
}
