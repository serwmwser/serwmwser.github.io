import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "HiMeet Web3 Super App & TCH Token Whitepapers";
const DESC = "Read the HiMeet Web3 social super app and TCH token whitepapers. Explore the platform model, creator monetization, eligible TCH rewards, Polygon tokenomics, roadmap, current utility, planned features and project risks.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["HiMeet whitepaper", "Web3 social app whitepaper", "TCH token whitepaper", "Polygon tokenomics", "ChessTalk Token", "tokenomics", "Polygon", "chess for USDC", "белая книга", "токеномика"],
  alternates: { canonical: "/whitepaper/" },
  openGraph: { type: "article", url: SITE + "/whitepaper/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/whitepaper/#page", url: SITE + "/whitepaper/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en", dateModified: "2026-11-30" },
    { "@type": "TechArticle", "@id": SITE + "/whitepaper/#app", headline: "HiMeet (Rook Club): Whitepaper", url: SITE + "/whitepaper/#app", inLanguage: "en", dateModified: "2026-11-30", author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" } },
    { "@type": "TechArticle", "@id": SITE + "/whitepaper/#token", headline: "TCH (ChessTalk Token): Whitepaper", url: SITE + "/whitepaper/#token", inLanguage: "en", dateModified: "2026-11-30", author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" } },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Whitepapers", item: SITE + "/whitepaper/" },
    ] },
  ],
}).replace(/</g, "\\u003c");

export default function WhitepaperLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
