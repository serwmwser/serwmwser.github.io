import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/creator-guide/";

const SEO_TITLE = "How to Create a Paid Community and Earn | HiMeet";
const SEO_DESC = "Step-by-step guide for creators: create a community on HiMeet, set a subscription in rubles or USDC, add products and services and invite your audience.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["how to create a paid community", "start a membership community", "earn from community subscriptions", "как создать сообщество", "как заработать на сообществе", "платное сообщество инструкция"],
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
