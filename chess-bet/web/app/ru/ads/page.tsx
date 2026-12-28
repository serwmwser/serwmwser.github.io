import type { Metadata } from "next";
import AdsPage from "@/app/ads/page";
import { RU } from "@/app/ads/content";

const SITE = "https://himeet.online";

export const metadata: Metadata = {
  title: { absolute: RU.seoTitle },
  description: RU.seoDesc,
  keywords: ["доска объявлений HiMeet", "международная доска объявлений", "купить и продать", "аренда жилья и транспорта", "работа и вакансии", "найти услуги", "заказать услуги", "объявления по странам и городам", "альтернатива Авито", "classifieds marketplace", "international classifieds", "buy and sell online", "jobs and rentals"],
  alternates: { canonical: "/ru/ads/", languages: { ru: "/ru/ads/", en: "/ads/", "x-default": "/ads/" } },
  openGraph: { type: "website", url: SITE + "/ru/ads/", locale: "ru_RU", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE + "/ru/ads/#page", url: SITE + "/ru/ads/", name: RU.seoTitle, description: RU.seoDesc, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["ru"] },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: RU.crumb, item: SITE + "/ru/ads/" },
    ] },
    { "@type": "FAQPage", mainEntity: RU.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@type": "WebSite", url: SITE + "/ru/ads/", potentialAction: { "@type": "SearchAction", target: SITE + "/ru/ads/?q={search_term_string}", "query-input": "required name=search_term_string" } },
  ],
}).replace(/</g, "\\u003c");

export default function RuAdsHub() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <AdsPage locale="ru" />
    </>
  );
}
