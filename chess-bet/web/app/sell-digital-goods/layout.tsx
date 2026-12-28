import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/sell-digital-goods/";

const SEO_TITLE = "Sell Digital Products & eBooks Online | HiMeet";
const SEO_DESC = "Sell eBooks, PDF books, guides and downloads on HiMeet. Reach an international audience and earn from completed customer sales.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["sell digital products online", "sell PDF ebooks", "sell consultations online", "digital goods marketplace", "sell digital downloads", "Web3 digital marketplace", "creator monetization", "продажа цифровых товаров", "продавать pdf книги онлайн", "продажа услуг онлайн", "заработок на цифровых товарах", "продажа электронных книг", "продавать цифровые продукты онлайн"],
  alternates: { canonical: PATH, languages: { en: PATH, ru: "/ru/sell-digital-goods/", "x-default": PATH } },
  openGraph: { type: "website", url: SITE + PATH, locale: "en_US", title: SEO_TITLE, description: SEO_DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + PATH + "#page", url: SITE + PATH, name: SEO_TITLE, description: SEO_DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + PATH },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
