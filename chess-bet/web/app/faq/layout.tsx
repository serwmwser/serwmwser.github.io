import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const TITLE = "HiMeet FAQ: Features, Safety, Rewards and Fair Play";
const DESC = "Answers about HiMeet, the international Web3 social super app: dating, translated messenger, communities, crypto and TCH, games, NFT Studio, classifieds, services and diary.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/faq/" },
  openGraph: { type: "website", url: SITE + "/faq/", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/faq/#page", url: SITE + "/faq/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/faq/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.groups.flatMap((g) => g.items).map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
