import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const SEO_TITLE = "International Classifieds: Buy, Sell & Rent | HiMeet";
const SEO_DESC = "Buy, sell, rent, find jobs and services in the HiMeet international classifieds. Search by country and city, with translated chats.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["HiMeet classifieds", "international classifieds", "classified ads", "free classifieds", "Avito alternative", "alternative to Avito", "classifieds like Avito", "buy and sell online", "sell items online", "rentals", "jobs and services", "объявления HiMeet", "доска объявлений", "бесплатные объявления", "альтернатива Авито", "купить и продать", "аренда", "работа", "услуги"],
  alternates: { canonical: "/ads/" },
  openGraph: { type: "website", url: SITE + "/ads/", title: SEO_TITLE, description: SEO_DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE + "/ads/#page", url: SITE + "/ads/", name: SEO_TITLE, description: SEO_DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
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
