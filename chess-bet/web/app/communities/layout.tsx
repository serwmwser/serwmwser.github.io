import type { Metadata } from "next";

const SITE = "https://himeet.online";
const PATH = "/communities/";
const TITLE = "Online Communities by Interest: Find or Create Groups | HiMeet";
const DESC = "Find international online communities by interest, language and category. Join free or paid public and private groups, connect with members and create your own community on HiMeet.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["HiMeet communities", "online communities", "online community platform", "community groups", "communities by interest", "find online groups", "create an online community", "international communities", "free communities", "private online groups", "сообщества онлайн", "платформа сообществ", "сообщества по интересам", "создать сообщество", "группы по интересам", "международные сообщества"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE, description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "CollectionPage", "@id": SITE + PATH + "#page", url: SITE + PATH, name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: "en" },
    { "@type": "FAQPage", mainEntity: [
      ["How do I find an online community by interest?", "Choose a category or search community names and descriptions. You can also filter groups by language, access type and price."],
      ["Can I create my own online community?", "Yes. Open the community creation page and add a name, description and access settings."],
      ["Are there free and private communities?", "The directory includes filters for free, paid, public and private communities. The creator sets the membership terms."],
      ["Can I connect with members in other countries?", "Yes. HiMeet brings together members internationally, and private chat includes message translation."]
    ].map(([q,a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Communities", item: SITE + PATH },
    ] },
  ],
}).replace(/</g, "\\u003c");

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
