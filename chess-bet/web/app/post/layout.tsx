import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Post | HiMeet",
  description: "A post on HiMeet, the community for chess, crypto and NFT fans.",
  alternates: { canonical: "/post/" },
  robots: { index: false, follow: true },
  openGraph: { title: "Post on HiMeet", description: "Chess, crypto and NFT community by HiMeet.", url: "https://himeet.online/post/", siteName: "HiMeet", type: "article" },
};

export default function PostLayout({ children }: { children: React.ReactNode }) {
  return children;
}
