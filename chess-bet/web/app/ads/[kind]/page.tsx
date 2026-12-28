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
  const path = `/ads/${l.slug}/`;
  return {
    title: { absolute: l.en.title },
    description: l.en.desc,
    keywords: [...l.ru.keywords, ...l.en.keywords],
    alternates: { canonical: path, languages: { en: path, ru: `/ru${path}`, "x-default": path } },
    openGraph: { type: "website", url: SITE + path, title: l.en.title, description: l.en.desc, images: ["/og.png"] },
    twitter: { card: "summary_large_image", title: l.en.title, description: l.en.desc, images: ["/og.png"] },
  };
}

export default function AdKindLanding({ params }: { params: { kind: string } }) {
  const l = find(params.kind);
  if (!l) notFound();
  const path = `/ads/${l.slug}/`;
  const jsonLd = landingJsonLd({
    path,
    title: l.en.title,
    description: l.en.desc,
    crumbs: [["HiMeet", "/"], ["Classifieds", "/ads/"], [l.en.name, path]],
    faq: l.en.faq,
    lang: "en",
  });
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
      <SeoLandingPage landing={l} hub="ads" locale="en" />
    </>
  );
}
