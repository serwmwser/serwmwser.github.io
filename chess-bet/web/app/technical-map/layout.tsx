import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "HiMeet Technical Overview: Platform Architecture & Products";
const DESC = "Explore the public HiMeet technical overview: Web3 ecosystem, social platform, messenger, communities, marketplace, Polygon integrations, HiMeet World and SEO quality standards.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  keywords: ["HiMeet technical overview", "HiMeet platform architecture", "HiMeet Web3 ecosystem", "HiMeet World", "HiMeet technology", "техническая карта HiMeet", "архитектура HiMeet"],
  alternates: { canonical: "/technical-map/" },
  openGraph: { type: "article", url: SITE + "/technical-map/", siteName: "HiMeet", title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "TechArticle", "@id": SITE + "/technical-map/#article", headline: TITLE, description: DESC, url: SITE + "/technical-map/", inLanguage: ["en", "ru"], dateModified: "2026-12-23", author: { "@id": SITE + "/#org" }, publisher: { "@id": SITE + "/#org" }, mainEntityOfPage: SITE + "/technical-map/" },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Technical overview", item: SITE + "/technical-map/" }
    ] }
  ]
}).replace(/</g, "\\u003c");

export default function TechnicalMapLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} /></>;
}
