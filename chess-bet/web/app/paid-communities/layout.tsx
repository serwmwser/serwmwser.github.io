import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/paid-communities/";

const SEO_TITLE = "Create a Paid Community and Earn RUB or USDC | HiMeet";
const SEO_DESC = "Launch a paid international community on HiMeet, grow your audience and receive membership subscriptions in RUB or USDC. Offer free trials, manage access and chat with members using automatic translation. Income is not guaranteed.";

export const metadata: Metadata = {
  title: { absolute: SEO_TITLE },
  description: SEO_DESC,
  keywords: ["paid community", "membership community platform", "monetize a community", "community subscription payments USDC", "creator earnings platform", "private club subscription", "Skool alternative", "создать платное сообщество", "закрытый клуб по подписке", "платная подписка сообщество", "заработок на сообществе", "принимать подписки USDC", "монетизация сообщества"],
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
