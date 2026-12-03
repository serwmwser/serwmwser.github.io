import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/sell-digital-goods/";

const SEO_TITLE = "Sell Digital Goods and Services Online | HiMeet";
const SEO_DESC = "Sell PDF books, guides and services in your own community on HiMeet. Buyers pay without registering and download the file right away. 20% platform fee.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["sell digital products online", "sell PDF ebooks", "sell consultations online", "digital goods marketplace", "продажа цифровых товаров", "продавать pdf книги онлайн", "продажа услуг онлайн", "заработок на цифровых товарах"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: SEO_TITLE, description: SEO_DESC, images: ["/og.png"] },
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
