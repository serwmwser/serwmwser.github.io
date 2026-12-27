import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "HiMeet Contract Transparency on Polygon";
const DESC = "Check the HiMeet Polygon contract on-chain: USDC held, fees, limits, ownership, oracle settings and smart contract risks.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["HiMeet transparency", "ChessEscrow", "Polygon USDC escrow", "chess betting contract", "прозрачность контракта", "ставки в шахматах USDC"],
  alternates: { canonical: "/transparency/" },
  robots: { index: false, follow: true },
  openGraph: { type: "website", url: SITE + "/transparency/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/transparency/#page", url: SITE + "/transparency/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"], dateModified: "2026-11-09" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Transparency", item: SITE + "/transparency/" },
    ] },
  ],
}).replace(/</g, "\\u003c");

export default function TransparencyLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
