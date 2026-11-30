import type { Metadata } from "next";

const SITE = "https://himeet.online";
const TITLE = "Free Online Chess Tournaments on HiMeet";
const DESC = "Join free online chess tournaments on HiMeet. Play hourly blitz arenas and the daily 18:00 UTC event. No entry fee or money stakes.";

export const metadata: Metadata = {
  title: { absolute: TITLE + " | HiMeet" },
  description: DESC,
  alternates: { canonical: "/tournaments/" },
  openGraph: { type: "website", url: SITE + "/tournaments/", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: TITLE + " | HiMeet", description: DESC, images: ["/og.png"] },
};

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebPage", "@id": SITE + "/tournaments/#page", url: SITE + "/tournaments/", name: TITLE, description: DESC, isPartOf: { "@id": SITE + "/#site" }, inLanguage: ["en", "ru"] },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Tournaments", item: SITE + "/tournaments/" },
    ] },
  ],
}).replace(/</g, "\\u003c");

export default function TournamentsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}
