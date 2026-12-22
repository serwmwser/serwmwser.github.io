import type { Metadata } from "next";
import NewsArticleClient from "@/components/NewsArticleClient";

export const metadata: Metadata = {
  title: "World News & Global Discussions",
  description: "Read world news on HiMeet, explore current events and join conversations with people worldwide. Original reporting remains linked to its source.",
  alternates: { canonical: "/news/" },
  openGraph: {
    type: "website",
    url: "https://himeet.online/news/",
    siteName: "HiMeet",
    title: "World News | HiMeet",
    description: "Follow world news and join global conversations on HiMeet.",
  },
  twitter: {
    card: "summary",
    title: "World News | HiMeet",
    description: "Follow world news and join global conversations on HiMeet.",
  },
};

export default function NewsPage() {
  return <NewsArticleClient />;
}
