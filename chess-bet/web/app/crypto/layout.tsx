import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const TITLE = "Crypto Community & USDC Chess on Polygon";
const DESC = "Explore crypto on HiMeet: join a community around blockchain and digital assets, play optional USDC chess on Polygon, and discover token and NFT features. Free chess practice is available. 18+ for stake-based games; risks apply.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["crypto community", "blockchain community", "Polygon crypto community", "USDC chess", "crypto chess game", "play chess for USDC", "криптосообщество", "блокчейн сообщество", "крипто шахматы"],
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
