import type { Metadata } from "next";
import { EN } from "./content";

const SITE = "https://himeet.online";
const PATH = "/chat-with-translation/";
const TITLE = "Chat with Automatic Message Translation | HiMeet";
const DESC = "Use a free online chat with automatic message translation. HiMeet combines an international messenger, private messages, voice notes, photos, PDFs and calls.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  keywords: ["free chat with translation", "chat with automatic translation", "chat app with translation", "automatic message translation", "international chat app", "free online messenger", "translator chat", "чат с автоматическим переводом", "чат с переводчиком", "переводчик сообщений", "общение на разных языках", "бесплатный мессенджер с переводчиком"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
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
