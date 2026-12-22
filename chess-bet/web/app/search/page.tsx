import type { Metadata } from "next";
import SearchClient from "@/components/SearchClient";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Unified Search — HiMeet",
  description: "Search public HiMeet profiles, posts, communities, classifieds, services and the open web. Search in your language and translate results.",
  alternates: { canonical: "/search/" },
  openGraph: {
    title: "Unified Search — HiMeet",
    description: "Discover public people, posts, communities, offers and websites across languages.",
    url: "https://himeet.online/search/",
    siteName: "HiMeet",
    type: "website",
  },
  twitter: { card: "summary", title: "Unified Search — HiMeet", description: "Search HiMeet and the open web." },
  robots: { index: true, follow: true },
};

export default function SearchPage() {
  return <>
    <Header />
    <SiteNav />
    <SearchClient />
    <div className="mx-auto max-w-6xl px-3 sm:px-5"><SiteFooter /></div>
  </>;
}
