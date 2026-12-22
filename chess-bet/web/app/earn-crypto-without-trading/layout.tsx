import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "TCH Token on Polygon: Description & 5 Ways to Earn Crypto Without Trading";
const DESCRIPTION = "Learn about HiMeet’s TCH token on Polygon: fixed supply, tokenomics, current reward rules and risks. Then explore five ways to earn without trading, including communities, digital products and services.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "TCH token on Polygon",\n    "TCH token description",\n    "TCH tokenomics and supply",\n    "HiMeet TCH rewards",\n    "how to earn cryptocurrency without trading",
    "earn crypto without buying or trading",
    "ways to earn crypto online",
    "make money with cryptocurrency without trading",
    "earn crypto through social media",
    "SocialFi earning opportunities",
    "Web3 creator monetization",
    "earn USDC online",
    "paid community income",
    "sell digital products for crypto",
    "crypto rewards for calls",
    "TCH token rewards",
    "как заработать криптовалюту без торговли",
    "как заработать крипту без трейдинга",
    "способы заработка на криптовалюте",
    "заработок в интернете без трейдинга",
    "заработок на платных сообществах",
    "продажа цифровых товаров за криптовалюту",
    "заработок USDC",
    "награды TCH за звонки"
  ],
  alternates: { canonical: "/earn-crypto-without-trading/" },
  openGraph: {
    type: "article",
    url: SITE + "/earn-crypto-without-trading/",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og.png"]
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/og.png"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
};

const jsonLd = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Article",
      "@id": SITE + "/earn-crypto-without-trading/#article",
      headline: TITLE,
      description: DESCRIPTION,
      mainEntityOfPage: SITE + "/earn-crypto-without-trading/",
      author: { "@type": "Organization", name: "HiMeet" },
      publisher: { "@type": "Organization", name: "HiMeet", url: SITE },
      inLanguage: ["en", "ru"]
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Earn Crypto Without Trading", item: SITE + "/earn-crypto-without-trading/" }
      ]
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "Can you earn cryptocurrency without trading?", acceptedAnswer: { "@type": "Answer", text: "Yes. Depending on the platform and eligibility, people may earn through creator subscriptions, digital product sales, services, partner programmes or specific token reward programmes. These methods do not guarantee income." } },
        { "@type": "Question", name: "Can social media creators earn crypto?", acceptedAnswer: { "@type": "Answer", text: "Creators may monetize paid communities, sell digital products and services, or participate in eligible partner programmes. Results depend on audience demand, completed sales and programme rules." } },
        { "@type": "Question", name: "Do all calls earn TCH rewards?", acceptedAnswer: { "@type": "Answer", text: "No. Only qualifying calls between profiles may receive TCH rewards, subject to platform rules and limits. Chats and all other calls do not automatically earn tokens." } },
        { "@type": "Question", name: "Is crypto income guaranteed?", acceptedAnswer: { "@type": "Answer", text: "No. Creator revenue and token rewards are conditional. Digital assets involve risk, and users should review the applicable terms before participating." } }
      ]
    }
  ]
}).replace(/</g, "\\u003c");

export default function EarnCryptoWithoutTradingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} /></>;
}
