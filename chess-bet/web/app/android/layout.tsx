import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/android/";
const TITLE = "HiMeet Android App: Free Chat & Calls (APK)";
const DESC = "Download the HiMeet Android app (APK) — an international Web3 social super app with dating, messenger with translation and calls, communities, crypto and TCH, games, NFT Studio, classifieds, services and diary.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["HiMeet Android app", "download HiMeet APK", "free Android chat app", "Android voice calls", "messenger with message translation", "international social network Android", "global chat app", "Android communities app", "official HiMeet APK", "скачать HiMeet APK", "HiMeet для Android", "бесплатный чат Android", "звонки с переводом", "международная социальная сеть"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + PATH + "#page", url: SITE + PATH, name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en", dateModified: "2026-12-25" },
    { "@type": "SoftwareApplication", "@id": SITE + PATH + "#app", name: "HiMeet for Android", operatingSystem: "Android", applicationCategory: "SocialNetworkingApplication", downloadUrl: SITE + "/downloads/himeet.apk", url: SITE + PATH, description: DESC, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, featureList: ["Free chat and messaging", "Voice calls", "Message translation", "International communities"] },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: EN.crumb, item: SITE + PATH },
    ] },
    { "@type": "FAQPage", mainEntity: EN.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ],
}).replace(/</g, "\\u003c");

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />{children}</>;
}
