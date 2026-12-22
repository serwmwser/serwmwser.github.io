import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "Earn Crypto Online Through SocialFi & Creator Communities";
const DESC = "Discover ways to earn with a Web3 social platform: monetize paid communities, sell digital products and services, join a partner programme, and receive TCH rewards for eligible calls. Learn how SocialFi creator earnings work.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: [
    "earn crypto online", "social media apps that pay users", "Web3 social rewards",
    "SocialFi creator earnings", "earn token rewards online", "TCH token rewards",
    "earn TCH rewards", "get crypto rewards for calls", "monetize online communities",
    "make money with paid communities", "sell digital products online",
    "creator monetization platform", "USDC creator payouts", "Web3 earning opportunities",
    "как заработать криптовалюту", "социальная сеть с криптонаградами",
    "заработок на платных сообществах", "монетизация контента",
    "продажа цифровых товаров", "награды TCH за звонки", "заработок в Web3"
  ],
  alternates: { canonical: "/earn-crypto/" },
  openGraph: {
    type: "website",
    url: SITE + "/earn-crypto/",
    title: TITLE + " | HiMeet",
    description: DESC,
    images: ["/og.png"]
  },
  twitter: { card: "summary_large_image", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } }
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": SITE + "/earn-crypto/#page",
      url: SITE + "/earn-crypto/",
      name: TITLE,
      description: DESC,
      isPartOf: { "@id": SITE + "/#site" },
      inLanguage: ["en", "ru"]
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: "Earn Crypto Online", item: SITE + "/earn-crypto/" }
      ]
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: "Can you earn cryptocurrency on a social network?", acceptedAnswer: { "@type": "Answer", text: "Some Web3 social platforms offer creator monetization or token reward features. On HiMeet, creators can monetize paid communities and digital products, while eligible calls between profiles can receive TCH rewards subject to platform limits and rules." } },
        { "@type": "Question", name: "How can creators earn on a Web3 social platform?", acceptedAnswer: { "@type": "Answer", text: "Creators can build free or paid communities, offer digital products and services, and use partner tools. Earnings depend on purchases, subscriptions, programme terms and audience activity; income is not guaranteed." } },
        { "@type": "Question", name: "Do all chats and calls earn crypto rewards?", acceptedAnswer: { "@type": "Answer", text: "No. TCH rewards apply only to eligible calls between profiles and are subject to platform limits and rules. Ordinary chats do not automatically generate cryptocurrency." } },
        { "@type": "Question", name: "Is crypto income guaranteed?", acceptedAnswer: { "@type": "Answer", text: "No. Creator revenue depends on sales, subscriptions and partner activity. Token rewards are conditional and may be subject to limits. Digital assets involve risks." } }
      ]
    }
  ]
}).replace(/</g, "\\u003c");

export default function EarnCryptoLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} /></>;
}
