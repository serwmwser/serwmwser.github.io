import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const TITLE = "Play Chess Online Free with Friends or a Bot | HiMeet";
const DESC = "Play free online chess against a computer or invite a friend with a private game link. No download or bet required. Optional USDC chess on Polygon is separate.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["play chess online free", "free online chess", "play chess with friends online", "online chess against computer", "chess game in browser", "бесплатные шахматы онлайн", "играть в шахматы с другом"],
  alternates: { canonical: "/chess/" },
  openGraph: { type: "website", url: SITE + "/chess/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/chess/#page", url: SITE + "/chess/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/chess/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function ChessLayout({ children }: { children: React.ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />{children}</>;
}
