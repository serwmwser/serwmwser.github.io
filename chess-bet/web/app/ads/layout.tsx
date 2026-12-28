import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const SEO_TITLE = EN.seoTitle;
const SEO_DESC = EN.seoDesc;

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["HiMeet classifieds", "classifieds marketplace", "international classifieds", "classified ads by city", "buy and sell online", "local services marketplace", "hire local services", "jobs and rentals", "property and vehicle rentals", "global marketplace", "translated seller chat", "Avito alternative", "доска объявлений HiMeet", "международная доска объявлений", "купить и продать", "аренда жилья и транспорта", "работа и вакансии", "найти услуги", "заказать услуги", "объявления по странам и городам", "альтернатива Авито"],
  alternates: { canonical: "/ads/", languages: { en: "/ads/", ru: "/ru/ads/", "x-default": "/ads/" } },
  openGraph: { type: "website", url: SITE + "/ads/", title: SEO_TITLE, description: SEO_DESC, locale: "en_US", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE + "/ads/#page", url: SITE + "/ads/", name: SEO_TITLE, description: SEO_DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en"], dateModified: "2026-12-27" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/ads/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@type": "WebSite", url: SITE + "/ads/", potentialAction: { "@type": "SearchAction", target: SITE + "/ads/?q={search_term_string}", "query-input": "required name=search_term_string" } },
  ],
}).replace(/</g, "\\u003c");

export default function AdsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}

