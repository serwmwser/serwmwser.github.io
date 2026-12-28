import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "Join HiMeet — Web3 Social Super App";
const DESC = "Create a free HiMeet profile: make friends worldwide, chat with automatic translation, call, join communities, explore crypto and TCH, play games, use NFT Studio, classifieds, services and a diary.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["join HiMeet", "free global chat", "international chat app", "free voice calls", "chat with translation", "international communities", "global social network", "meet people worldwide", "classifieds", "online dating 18+", "online chess", "присоединиться к HiMeet", "бесплатный чат", "международный мессенджер", "звонки с переводом", "международные сообщества"],
  alternates: { canonical: "/join/" },
  openGraph: { type: "website", url: SITE + "/join/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/join/#page", url: SITE + "/join/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"], dateModified: "2026-12-25" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Join", item: SITE + "/join/" },
    ] },
  ],
}).replace(/</g, "\\u003c");

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
