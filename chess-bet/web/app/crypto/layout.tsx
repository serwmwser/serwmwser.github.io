import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const TITLE = "Web3 Crypto Community, TCH Token & Polygon Ecosystem | HiMeet";
const DESC = "Explore the HiMeet Web3 ecosystem: TCH token rewards on Polygon, crypto community, NFT Studio, digital ownership and social features. Learn how eligible calls, free games and feed posts can earn TCH, with current limits and token utility explained transparently.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["crypto community", "Web3 community", "blockchain community", "crypto social network", "Web3 social super app", "TCH token rewards", "earn TCH on Polygon", "token rewards for calls", "digital assets community", "Polygon crypto community", "USDC chess", "crypto chess game", "play chess for USDC", "TCH token", "NFT on Polygon", "криптосообщество", "крипто сообщество", "блокчейн сообщество", "сообщество Web3", "крипто социальная сеть", "Web3 суперапп", "заработок токенов TCH", "награды за звонки", "крипто шахматы", "шахматы на USDC"],
  alternates: { canonical: "/crypto/" },
  openGraph: { type: "website", url: SITE + "/crypto/", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/crypto/#page", url: SITE + "/crypto/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"] },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/crypto/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function CryptoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
