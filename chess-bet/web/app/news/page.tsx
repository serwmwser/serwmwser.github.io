import type { Metadata } from "next";
import NewsClient from "./NewsClient";

const title = "HiMeet News — World News in Your Language";
const description = "Explore international headlines about world events, technology, AI, Web3, business, science, sports and culture. Search global news, choose a topic and open original reports from publishers.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://himeet.online/news/" },
  openGraph: {
    type: "website",
    url: "https://himeet.online/news/",
    siteName: "HiMeet",
    title,
    description,
  },
  twitter: { card: "summary", title, description },
  robots: { index: true, follow: true },
};

export default function NewsPage() {
  return <NewsClient />;
}
