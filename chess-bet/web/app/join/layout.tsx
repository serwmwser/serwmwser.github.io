import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "Join HiMeet: Free Chat, Calls & Communities";
const DESC = "Join HiMeet, an international social network with translated chats and calls, communities, classifieds, dating and games. Create your profile for free.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["free messenger", "free calls", "classifieds", "dating", "chess online", "HiMeet", "бесплатный мессенджер", "объявления", "знакомства", "шахматы онлайн"],
  alternates: { canonical: "/join/" },
  openGraph: { type: "website", url: SITE + "/join/", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/join/#page", url: SITE + "/join/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"], dateModified: "2026-11-09" },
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
