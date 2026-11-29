import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "NFT Creator on Polygon: Mint Image, GIF & Chess NFTs | HiMeet";
const DESC = "Create NFTs on Polygon from your own images, GIFs or chess games. Mint ERC-721 digital collectibles, store media on IPFS and optionally list on OpenSea with HiMeet NFT Studio.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["NFT studio", "NFT creator", "create NFT on Polygon", "mint NFT", "image to NFT", "GIF to NFT", "create NFT from image", "chess NFT", "mint chess game NFT", "ERC-721 NFT", "IPFS NFT storage", "Polygon NFT creator", "создать NFT", "создать NFT на Polygon", "NFT из изображения", "NFT из GIF", "шахматные NFT", "NFT студия"],
  alternates: { canonical: "/nft/" },
  openGraph: { type: "website", url: SITE + "/nft/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/nft/#page", url: SITE + "/nft/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"] },
    { "@type": "WebApplication", "@id": SITE + "/nft/#studio", name: "HiMeet NFT Studio", applicationCategory: "MultimediaApplication", operatingSystem: "Web", description: DESC, url: SITE + "/nft/" },
    { "@type": "FAQPage", mainEntity: [
      ["How do I create an NFT on Polygon?", "Choose to create an NFT from your chess game or upload your own image or GIF, add a title and confirm you have the rights to the material. A compatible wallet and network fee are required to mint."],
      ["Can I turn a chess game into an NFT?", "Yes. Choose a completed game you participated in and create an NFT based on a selected move. Each move can be used only once."],
      ["Can I create an NFT from an image or GIF?", "Yes. You can upload your own image or GIF up to 10 MB, provided you have the necessary rights."],
      ["Which standard is used and where are files stored?", "NFTs are minted using ERC-721 on Polygon. Media files are stored on IPFS."],
      ["Do I have to sell my NFT?", "No. Minting does not require you to list an NFT for sale. Listing on OpenSea is optional."]
    ].map(([q,a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "NFT Studio", item: SITE + "/nft/" }
    ] }
  ]
}).replace(/</g, "\\u003c");

export default function NftLayout({ children }: { children: React.ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />{children}</>;
}
