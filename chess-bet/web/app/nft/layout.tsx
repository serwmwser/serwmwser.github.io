import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "NFT Studio: Create Chess NFTs or Mint Your Own Art on Polygon | HiMeet";
const DESC = "Create NFTs on Polygon with HiMeet: turn a move from your own chess game into a collectible, or mint your own image or GIF. ERC-721, IPFS storage and OpenSea collection links. You keep responsibility for the rights to uploaded art.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["NFT studio", "create NFT on Polygon", "chess NFT", "mint NFT from chess game", "NFT creator", "image to NFT", "GIF NFT", "ERC-721 NFT", "IPFS NFT", "NFT Studio HiMeet", "создать NFT", "шахматные NFT", "NFT на Polygon"],
  alternates: { canonical: "/nft/" },
  openGraph: { type: "website", url: SITE + "/nft/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/nft/#page", url: SITE + "/nft/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"] },
    { "@type": "WebApplication", "@id": SITE + "/nft/#studio", name: "HiMeet NFT Studio", applicationCategory: "MultimediaApplication", operatingSystem: "Web", description: DESC, url: SITE + "/nft/" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "NFT Studio", item: SITE + "/nft/" }
    ] }
  ]
}).replace(/</g, "\\u003c");

export default function NftLayout({ children }: { children: React.ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />{children}</>;
}
