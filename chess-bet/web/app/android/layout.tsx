import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/android/";
const TITLE = "HiMeet Android App: Download APK for Free Chat & Calls";
const DESC = "Download HiMeet for Android (APK). Use a free international social network and messenger with translated chat, voice calls, communities, classifieds and more.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["HiMeet Android app", "download HiMeet APK", "Android social network", "free messenger Android", "chat with translation", "international social app", "social media app Android", "free chat and voice calls", "скачать HiMeet на Android", "приложение HiMeet", "мессенджер с переводом"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + PATH + "#page", url: SITE + PATH, name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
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
