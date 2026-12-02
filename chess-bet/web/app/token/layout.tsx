import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "TCH Token on Polygon: Utility, Tokenomics & HiMeet";
const DESC = "TCH is the HiMeet token on Polygon. Explore its 888,888,888 supply, tokenomics, allocation, smart contracts, planned utility, roadmap and risks.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["TCH token", "TCH token Polygon", "ChessTalk Token", "HiMeet token", "TCH utility token", "TCH tokenomics", "Polygon ERC-20 token", "Polygon token contract", "TCH contract address", "TCH token supply", "TCH rewards", "HiMeet crypto", "whitepaper", "токен TCH", "TCH Polygon", "ChessTalk Token", "токен HiMeet", "токеномика TCH", "контракт токена Polygon", "эмиссия TCH", "награды TCH", "дорожная карта токена"],
  alternates: { canonical: "/token/", languages: { en: "/token/", ru: "/ru/token/", de: "/de/token/", fr: "/fr/token/", es: "/es/token/", pt: "/pt/token/" } },
  openGraph: { type: "website", url: SITE + "/token/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const FAQ: [string, string][] = [
  ["What is the TCH token?", "TCH (ChessTalk Token) is HiMeet’s in-app token on Polygon (ERC-20), issued on 8 November 2026. Tokens for calls, free games and posts are credited in profiles now; withdrawal to a wallet and in-app payments are being rolled out step by step. TCH is not listed on an exchange or DEX."],
  ["What is the total supply of TCH?", "The total supply is fixed at 888,888,888 TCH. All tokens are created once at issue, and there is no function to create more."],
  ["How can users earn TCH?", "Tokens are credited for call time between profiles, free games against real opponents and feed posts, with daily limits and anti-abuse checks. Rewards for puzzles and the referral bonus are planned. Tokens are kept in your profile and can be withdrawn to your wallet once withdrawals are enabled."],
  ["What can TCH be spent on?", "Planned uses include ad boosts, VIP profiles, dating extras, tournament entry fees and staking. In-app payments in TCH are not available yet."],
  ["Is TCH an investment?", "No. TCH is an in-app unit, not a share in a company, and its price is not guaranteed. The token contracts have not been independently audited."],
  ["Is there a Russian version?", "Да. Страница токена TCH доступна на русском языке: токеномика, дорожная карта и риски."],
];

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/token/#page", url: SITE + "/token/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en", dateModified: "2026-11-30" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "TCH token", item: SITE + "/token/" },
    ] },
    { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function TokenLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
