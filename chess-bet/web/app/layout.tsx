import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/lib/ctx";
import OpenSplash from "@/components/OpenSplash";
import Snow from "@/components/Snow";
import YandexMetrika from "@/components/YandexMetrika";
import TelegramInit from "@/components/TelegramInit";
import Analytics from "@/components/Analytics";
import YandexAds from "@/components/YandexAds";
import CallWindow from "@/components/CallWindow";
import SoftNav from "@/components/SoftNav";
import AutoLogin from "@/components/AutoLogin";
import WelcomeInvite from "@/components/WelcomeInvite";
import GlobalPageTranslate from "@/components/GlobalPageTranslate";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

const SITE = "https://himeet.online";
const TITLE = "HiMeet: International Web3 Social Super App";
const DESC = "HiMeet is an international Web3 social super app combining a global social network, translated messenger and calls, dating, communities, digital goods, services, partner earnings, Polygon crypto features and TCH token rewards.";

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#site", url: SITE, name: "HiMeet", alternateName: "HiMeet: International Web3 Social Super App", publisher: { "@id": SITE + "/#org" }, description: DESC, inLanguage: ["en", "de", "fr", "es", "pt", "zh", "ar", "tr", "ru"] },
    { "@type": "Organization", "@id": SITE + "/#org", name: "HiMeet", alternateName: "Rook Club", url: SITE, logo: SITE + "/icon-512.png", email: "chessgrokearn@gmail.com", sameAs: ["https://t.me/chess_betlolbot", "https://www.producthunt.com/products/chess-bet", "https://www.producthunt.com/products/chess-bet/himeet-2"] },
    { "@type": "WebApplication", "@id": SITE + "/#app", name: "HiMeet", url: SITE, applicationCategory: "SocialNetworkingApplication", applicationSubCategory: "International Web3 social super app, global social network, translated messenger, dating, paid communities, digital goods, services marketplace, crypto ecosystem, TCH token rewards, NFT Studio and online games", featureList: ["International social network with profiles, posts, feed and communities", "Messenger with private chats, voice calls and automatic message translation", "Worldwide classifieds for goods, services, jobs and rentals, with translated ads and chats", "Free 18+ dating with profiles, likes and matches", "Crypto community for people interested in blockchain and digital assets", "NFT Studio for creating NFTs from chess game positions on Polygon", "Online chess, puzzles and tournaments, with optional USDC stakes on Polygon", "TCH token rewards on Polygon for eligible calls between profiles, free games against real opponents and feed posts", "Paid communities with subscriptions in RUB or USDC", "USDC services marketplace with escrow", "Digital goods and ebook sales", "Partner referral commissions in USDC"], operatingSystem: "Any (web browser, Android, Telegram Mini App)", downloadUrl: SITE + "/downloads/himeet.apk", inLanguage: ["en", "ru"], description: DESC, offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free to open and practise; stakes are optional" } },
    { "@type": "FAQPage", mainEntity: [
      { "@type": "Question", name: "What is HiMeet (Rook Club)?", acceptedAnswer: { "@type": "Answer", text: "HiMeet is an international Web3 social super app combining a global social network, translated messenger and calls, 18+ dating, communities, paid clubs, digital goods, services, classifieds, games, Crypto Community and NFT Studio on Polygon. Creators can monetize communities and digital products; partners can earn USDC commissions; eligible calls, free games against real opponents and feed posts can earn TCH rewards, subject to limits. Optional USDC chess stakes are separate from social features." } },
      { "@type": "Question", name: "Does HiMeet have a crypto community and NFT creation?", acceptedAnswer: { "@type": "Answer", text: "HiMeet includes a crypto community for people interested in blockchain and digital assets, plus an NFT Studio where users can create NFTs from positions in their chess games on Polygon." } },
      { "@type": "Question", name: "Is there dating on HiMeet?", acceptedAnswer: { "@type": "Answer", text: "Yes. Dating is free and for adults only (18+): profiles with up to 3 photos, filters, likes, matches and private chat." } },
      { "@type": "Question", name: "What is a chess NFT on HiMeet?", acceptedAnswer: { "@type": "Answer", text: "In the NFT Studio you pick a move from your own finished game and combine it with a cartoon chess piece, a mood and a background. The result is an ERC-721 NFT on Polygon that shows the board position of that move. Each move of a game can become an NFT only once." } },
      { "@type": "Question", name: "What are HiMeet classifieds and are chats translated?", acceptedAnswer: { "@type": "Answer", text: "HiMeet has an international classifieds board in the Rook Club community: for sale, wanted, rent, jobs and services in any country and city. Ads and chat messages can be translated into your language with one tap. Your first ad is free." } },
      { "@type": "Question", name: "Can I practise for free?", acceptedAnswer: { "@type": "Answer", text: "Yes. You can play chess against a bot or a friend for free without any stake." } },
    ] },
  ],
}).replace(/</g, "\\u003c");

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | HiMeet" },
  description: DESC,
  applicationName: "HiMeet",
  keywords: ["HiMeet", "HiMeet app", "international Web3 social app", "Web3 social super app", "21st century social network", "global social platform", "crypto social network", "blockchain social network", "social network with token rewards", "earn TCH tokens", "TCH token Polygon", "TCH rewards for calls", "international messenger with translation", "voice calls", "international dating app", "paid online communities", "create a paid community", "sell digital products online", "sell ebooks online", "services marketplace", "USDC escrow marketplace", "USDC partner commissions", "Polygon NFT Studio", "international classifieds", "online chess", "HiMeet Web3", "международная Web3 платформа", "международная социальная сеть", "Web3 суперапп", "социальная сеть с заработком", "заработок токенов TCH", "начисление TCH за звонки", "криптовалюта Polygon", "платные сообщества", "продажа цифровых товаров", "маркетплейс услуг", "заработок USDC", "партнерская программа", "мессенджер с переводом", "международные знакомства", "NFT студия", "international Web3 social platform", "SocialFi platform", "Web3 social network", "global social networking app", "blockchain social platform", "social app with crypto rewards", "TCH token rewards", "TCH rewards for eligible calls", "Polygon social app", "creator monetization platform", "paid communities platform", "create and monetize a community", "digital products marketplace", "digital downloads marketplace", "online services marketplace", "USDC services marketplace", "international freelance marketplace", "global messenger with translation", "international classifieds marketplace", "Web3 app 2027", "SocialFi платформа", "социальная сеть с криптовознаграждениями", "платформа для платных сообществ", "монетизация сообществ", "маркетплейс цифровых товаров", "продажа цифровых продуктов", "международный мессенджер с переводом", "токен TCH", "вознаграждения TCH", "Polygon", "USDC"],
  alternates: { canonical: "/" },
  authors: [{ name: "HiMeet" }],
  creator: "HiMeet",
  category: "social",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website", url: SITE, siteName: "HiMeet", locale: "en_US",
    title: TITLE, description: DESC,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "HiMeet: social network, translated messenger, crypto community and NFT Studio" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#fff4f8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no" className={`dark ${inter.variable}`} suppressHydrationWarning>
      <head>
        <meta name="p:domain_verify" content="b1e803f65b4dc0d395f213b8020cf18d" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
        <link rel="manifest" href={`${BASE}/manifest.json`} />
        <link rel="icon" href={`${BASE}/icon-192.png`} />
        <link rel="apple-touch-icon" href={`${BASE}/icon-192.png`} />
      </head>
      <body className="font-sans">
        <Providers><GlobalPageTranslate>{children}</GlobalPageTranslate><AutoLogin /><WelcomeInvite /><CallWindow /><SoftNav /><Analytics /><YandexAds /></Providers>
        <YandexMetrika />
        <OpenSplash />
        <Snow />
        <TelegramInit />
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker"in navigator){window.addEventListener("load",function(){navigator.serviceWorker.register("${BASE}/sw.js",{scope:"${BASE}/"}).catch(function(){})})}`,
          }}
        />
        <a href="https://www.launchpact.io/startups?utm_source=badge&utm_medium=embed&utm_campaign=directory-badge" target="_blank" rel="noopener noreferrer">
    <img src="https://www.launchpact.io/badge-listed.png" alt="Listed on LaunchPact" width="180" height="60" />
  </a>
  </body>
    </html>
  );
}
