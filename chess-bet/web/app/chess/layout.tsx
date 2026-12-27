import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const TITLE = "Play Chess Online Free — vs Bot or Friend, No Download | HiMeet";
const DESC = "Play free online chess in your browser: challenge a bot or invite a friend with a private link. No download needed; optional USDC stakes are separate.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["play chess online", "free online chess", "play chess online free", "online chess game", "play chess with friends online", "online chess against computer", "chess game in browser", "browser chess no download", "private chess game link", "бесплатные шахматы онлайн", "шахматы онлайн бесплатно", "играть в шахматы онлайн", "играть в шахматы с другом", "шахматы против компьютера", "шахматы в браузере"],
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
