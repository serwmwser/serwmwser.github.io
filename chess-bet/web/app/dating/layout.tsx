import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";

export const metadata: Metadata = {
  title: { absolute: "Free 18+ Dating Online | Meet People Worldwide | HiMeet" },
  description: "Meet people worldwide with free 18+ dating on HiMeet. Create a profile, find matches and chat privately. Message translation helps you connect across languages.",
  keywords: ["HiMeet dating", "international dating app", "global dating platform", "Web3 social app", "Web3 super app", "crypto social network", "blockchain social network", "earn TCH tokens", "TCH token rewards", "get paid for calls", "dating app with translated chat", "meet people worldwide", "free dating 18+", "online dating", "international dating", "знакомства онлайн", "международные знакомства", "международная платформа знакомств", "Web3 приложение", "Web3 суперапп", "крипто социальная сеть", "заработок токенов TCH", "начисление токенов за звонки", "токен TCH", "блокчейн приложение", "криптовалюта Polygon"],
  alternates: { canonical: "/dating/" },
  openGraph: { type: "website", url: SITE + "/dating/", title: "Free 18+ Dating Online | Meet People Worldwide | HiMeet", description: "Meet people worldwide with free 18+ dating on HiMeet. Create a profile, find matches and chat privately. Message translation helps you connect across languages.", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/dating/#page", url: SITE + "/dating/", name: "Free 18+ Dating Online | Meet People Worldwide | HiMeet", description: "Meet people worldwide with free 18+ dating on HiMeet. Create a profile, find matches and chat privately. Message translation helps you connect across languages.", isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + "/dating/" },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function DatingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
