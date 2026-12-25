import type { Metadata } from "next";
import NewsArticleClient from "@/components/NewsArticleClient";

export const metadata: Metadata = {
  title: "News story | HiMeet World",
  description: "Read a news summary on HiMeet World and follow the link to the original publisher.",
  alternates: { canonical: "https://himeet.online/news/article/" },
  robots: { index: false, follow: true },
};

export default function NewsStoryPage() {
  return <NewsArticleClient />;
}
