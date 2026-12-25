import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const SEO_TITLE = "Classifieds & Services Marketplace: Buy, Sell, Hire | HiMeet";
const SEO_DESC = "Buy and sell items, find rentals, jobs and local services worldwide on HiMeet. Search classifieds by country and city, hire service providers and contact sellers in chat with message translation.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["HiMeet classifieds", "classifieds marketplace", "international classifieds", "classified ads by city", "buy and sell online", "local services marketplace", "hire local services", "jobs and rentals", "property and vehicle rentals", "global marketplace", "translated seller chat", "Avito alternative", "доска объявлений HiMeet", "международная доска объявлений", "купить и продать", "аренда жилья и транспорта", "работа и вакансии", "найти услуги", "заказать услуги", "объявления по странам и городам", "альтернатива Авито"],
  alternates: { canonical: "/ads/" },
  openGraph: { type: "website", url: SITE + "/ads/", title: SEO_TITLE, description: SEO_DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE + "/ads/#page", url: SITE + "/ads/", name: SEO_TITLE, description: SEO_DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en", dateModified: "2026-12-25" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/ads/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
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
