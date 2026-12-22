import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const SEO_TITLE = "International Classifieds: Buy, Sell, Rent & Find Work | HiMeet";
const SEO_DESC = "Discover international classifieds on HiMeet: buy and sell goods, find rentals, jobs and local services worldwide. Search by country and city and contact people through translated chat. HiMeet also connects listings with a wider Web3 social and creator ecosystem.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["HiMeet classifieds", "international classifieds", "classified ads", "free classifieds", "international marketplace", "global classified ads", "Web3 social marketplace", "buy and sell marketplace", "buy and sell online", "sell items online", "property rentals", "local services", "jobs and services", "Avito alternative", "объявления HiMeet", "доска объявлений онлайн", "бесплатные объявления", "объявления по городам", "купить и продать", "аренда жилья", "работа и услуги", "альтернатива Авито", "международная доска объявлений", "объявления по всему миру", "Web3 маркетплейс"],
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
