import type { Metadata, Viewport } from "next";
import { Inter, Onest } from "next/font/google";
import "./globals.css";
import "./himeet-warm.css";
import { Providers } from "@/lib/ctx";
import OpenSplash from "@/components/OpenSplash";
import YandexMetrika from "@/components/YandexMetrika";
import TelegramInit from "@/components/TelegramInit";
import Analytics from "@/components/Analytics";
import YandexAds from "@/components/YandexAds";
import CallWindow from "@/components/CallWindow";
import SoftNav from "@/components/SoftNav";
import AutoLogin from "@/components/AutoLogin";
import WelcomeInvite from "@/components/WelcomeInvite";
import GlobalPageTranslate from "@/components/GlobalPageTranslate";
import { LocationSync } from "@/components/LocationManager";
import ShellModeSwitch from "@/components/ShellModeSwitch";
import DiaryFrame from "@/components/DiaryFrame";
import DiaryAlarmRuntime from "@/components/DiaryAlarmRuntime";
import Header from "@/components/Header";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const onest = Onest({ subsets: ["latin", "cyrillic"], variable: "--font-onest" });
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

const SITE = "https://himeet.online";
const TITLE = "HiMeet — Web3 Social Super App: Dating, Chat, Games & More";
const DESC = "HiMeet is an international Web3 social super app: 18+ dating, a messenger with translation and calls, communities, a crypto ecosystem and TCH token, online games, NFT Studio, classifieds, services and a personal diary.";

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#site", url: SITE, name: "HiMeet", alternateName: "HiMeet: International Web3 Social Super App", publisher: { "@id": SITE + "/#org" }, description: DESC, inLanguage: ["en", "de", "fr", "es", "pt", "zh", "ar", "tr", "ru"] },
    { "@type": "Organization", "@id": SITE + "/#org", name: "HiMeet", url: SITE, logo: SITE + "/icon-512.png", email: "chessgrokearn@gmail.com", sameAs: ["https://t.me/chess_betlolbot", "https://www.producthunt.com/products/chess-bet", "https://www.producthunt.com/products/chess-bet/himeet-2"] },
    { "@type": "WebApplication", "@id": SITE + "/#app", name: "HiMeet", url: SITE, applicationCategory: "SocialNetworkingApplication", applicationSubCategory: "International Web3 social super app, global social network, translated messenger, dating, paid communities, digital goods, services marketplace, crypto ecosystem, TCH token rewards, NFT Studio and online games", featureList: ["International social network with profiles, posts, feed and communities", "Messenger with private chats, voice calls and automatic message translation", "Worldwide classifieds for goods, services, jobs and rentals, with translated ads and chats", "Free 18+ dating with profiles, likes and matches", "Crypto community for people interested in blockchain and digital assets", "NFT Studio for creating NFTs from chess game positions on Polygon", "Online chess, puzzles and tournaments, with optional USDC stakes on Polygon", "TCH token rewards on Polygon for eligible calls between profiles, free games against real opponents and feed posts", "Paid communities with subscriptions in RUB or USDC", "USDC services marketplace with escrow", "Digital goods and ebook sales", "Partner referral commissions in USDC"], operatingSystem: "Any (web browser, Android, Telegram Mini App)", downloadUrl: SITE + "/downloads/himeet.apk", inLanguage: ["en", "ru"], description: DESC, offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "Free to open and practise; stakes are optional" } },
    { "@type": "FAQPage", mainEntity: [
      { "@type": "Question", name: "What is HiMeet?", acceptedAnswer: { "@type": "Answer", text: "HiMeet is an international Web3 social super app combining a global social network, translated messenger and calls, 18+ dating, communities, paid clubs, digital goods, services, classifieds, games, Crypto Community and NFT Studio on Polygon. Creators can monetize communities and digital products; partners can earn USDC commissions; eligible calls, free games against real opponents and feed posts can earn TCH rewards, subject to limits. Optional USDC chess stakes are separate from social features." } },
      { "@type": "Question", name: "Does HiMeet have a crypto community and NFT creation?", acceptedAnswer: { "@type": "Answer", text: "HiMeet includes a crypto community for people interested in blockchain and digital assets, plus an NFT Studio where users can create NFTs from positions in their chess games on Polygon." } },
      { "@type": "Question", name: "Is there dating on HiMeet?", acceptedAnswer: { "@type": "Answer", text: "Yes. Dating is free and for adults only (18+): profiles with up to 3 photos, filters, likes, matches and private chat." } },
      { "@type": "Question", name: "What is a chess NFT on HiMeet?", acceptedAnswer: { "@type": "Answer", text: "In the NFT Studio you pick a move from your own finished game and combine it with a cartoon chess piece, a mood and a background. The result is an ERC-721 NFT on Polygon that shows the board position of that move. Each move of a game can become an NFT only once." } },
      { "@type": "Question", name: "What are HiMeet classifieds and are chats translated?", acceptedAnswer: { "@type": "Answer", text: "HiMeet has an international classifieds board on HiMeet: for sale, wanted, rent, jobs and services in any country and city. Ads and chat messages can be translated into your language with one tap. Your first ad is free." } },
      { "@type": "Question", name: "Can I practise for free?", acceptedAnswer: { "@type": "Answer", text: "Yes. You can play chess against a bot or a friend for free without any stake." } },
    ] },
  ],
}).replace(/</g, "\\u003c");

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: "%s | HiMeet" },
  description: DESC,
  applicationName: "HiMeet",
  keywords: [
    "HiMeet", "international social network", "international social app", "Web3 social network",
    "Web3 social platform", "SocialFi platform", "global social networking app",
    "messenger with translation", "international messenger", "chat app with auto translation",
    "international online communities", "paid communities platform", "creator monetization",
    "sell digital products online", "digital goods marketplace", "services marketplace",
    "USDC services marketplace", "international classifieds", "18+ dating app", "find friends online",
    "TCH token", "TCH rewards", "Polygon social app", "Polygon NFT Studio", "online chess", "Web3 social super app", "online diary", "services marketplace",
    "международная социальная сеть", "международная Web3 платформа", "Web3 социальная сеть",
    "мессенджер с переводом", "платные сообщества", "монетизация сообществ",
    "продажа цифровых товаров", "маркетплейс цифровых товаров", "биржа услуг", "Web3 суперапп", "ежедневник онлайн",
    "международные знакомства", "поиск друзей", "токен TCH", "вознаграждения TCH"
  ],
  alternates: { canonical: "/" },
  authors: [{ name: "HiMeet" }],
  creator: "HiMeet",
  category: "social",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  openGraph: {
    type: "website", url: SITE, siteName: "HiMeet", locale: "en_US",
    title: TITLE, description: DESC,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "HiMeet — Web3 social super app: dating, translated messenger, communities, crypto, games and NFT Studio" }],
  },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#04122c", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" translate="no" className={`dark ${inter.variable} ${onest.variable}`} suppressHydrationWarning>
      <head>
        <meta name="p:domain_verify" content="b1e803f65b4dc0d395f213b8020cf18d" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
        <link rel="manifest" href={`${BASE}/manifest.json`} />
        <link rel="icon" href={`${BASE}/favicon.ico`} sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href={`${BASE}/favicon-32.png`} />
        <link rel="icon" type="image/png" sizes="192x192" href={`${BASE}/icon-192.png`} />
        <link rel="apple-touch-icon" sizes="180x180" href={`${BASE}/apple-touch-icon.png`} />
      </head>
      <body className="font-sans">
        <Providers>
          <GlobalPageTranslate>
            <div className="hm-himeet-shell" data-shell="himeet">
              <Header />
              <LocationSync />
              <ShellModeSwitch />
              <DiaryFrame>{children}</DiaryFrame>
            </div>
            <AutoLogin /><WelcomeInvite /><CallWindow /><DiaryAlarmRuntime /><SoftNav /><Analytics /><YandexAds />
          </GlobalPageTranslate>
        </Providers>
        <YandexMetrika />
        <OpenSplash />
        <TelegramInit />
        <script
          dangerouslySetInnerHTML={{
            __html: `if("serviceWorker"in navigator){var hadController=!!navigator.serviceWorker.controller,reloading=false;function reloadWhenSafe(){if(reloading)return;if(window.__hmCallActive){window.__hmReloadAfterCall=true;window.dispatchEvent(new Event("hm-update-waiting"));return}reloading=true;window.location.reload()}navigator.serviceWorker.addEventListener("controllerchange",function(){if(hadController)reloadWhenSafe()});window.addEventListener("load",function(){navigator.serviceWorker.register("${BASE}/sw.js",{scope:"${BASE}/"}).then(function(reg){if(reg&&reg.update)reg.update().catch(function(){})}).catch(function(){})})}`,
          }}
        />
        <a href="https://www.launchpact.io/startups?utm_source=badge&utm_medium=embed&utm_campaign=directory-badge" target="_blank" rel="noopener noreferrer">
    <img src="https://www.launchpact.io/badge-listed.png" alt="Listed on LaunchPact" width="180" height="60" />
  </a>
  </body>
    </html>
  );
}
