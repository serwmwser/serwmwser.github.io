import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "TCH Token on Polygon: Utility, Tokenomics & HiMeet";
const DESC = "Read the TCH (ChessTalk Token) guide: Polygon ERC-20 contract, fixed supply, token distribution, planned in-app utility, reward status, roadmap and risks. TCH is a HiMeet utility token, not an investment promise; activity rewards are not live yet.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["TCH token", "TCH token Polygon", "ChessTalk Token", "HiMeet token", "TCH utility token", "TCH tokenomics", "Polygon ERC-20 token", "Polygon token contract", "TCH contract address", "TCH token supply", "TCH rewards", "HiMeet crypto", "whitepaper", "токен TCH", "TCH Polygon", "ChessTalk Token", "токен HiMeet", "токеномика TCH", "контракт токена Polygon", "эмиссия TCH", "награды TCH", "дорожная карта токена"],
  alternates: { canonical: "/token/" },
  openGraph: { type: "website", url: SITE + "/token/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const FAQ: [string, string][] = [
  ["What is the TCH token?", "TCH (ChessTalk Token) is the in-app token of HiMeet on the Polygon network (ERC-20), issued on 8 November 2026 at 0x14818b99E86fD4654Cb55BE57367d1BfaA2b0F82. Members earn it for calls and activity and spend it on paid options inside the app. Rewards are not live yet and TCH is not listed on any exchange."],
  ["What is the total supply of TCH?", "The total supply is fixed at 888,888,888 TCH. All tokens are created once at issue, and there is no function to create more."],
  ["How can users earn TCH?", "Activity rewards are planned for calls between profiles, games, posts, puzzles and invitations, with daily limits and anti-abuse checks. These rewards are not live yet; check the roadmap for updates."],
  ["What can TCH be spent on?", "Paid options such as boosting an ad, a VIP profile or dating extras, tournament entry fees and staking. Part of every payment in TCH is burned."],
  ["Is TCH an investment?", "No. TCH is an in-app unit, not a share in a company, and its price is not guaranteed. The token contracts have not been independently audited."],
  ["Is there a Russian version?", "Да. Страница токена TCH доступна на русском языке: токеномика, дорожная карта и риски."],
];

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/token/#page", url: SITE + "/token/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"], dateModified: "2026-11-08" },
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
