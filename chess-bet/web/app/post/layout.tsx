import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Post | HiMeet",
  description: "A post on HiMeet, the international Web3 social super app for dating, translated chat, communities, crypto, games, NFT Studio and more.",
  alternates: { canonical: "/post/" },
  robots: { index: false, follow: true },
  openGraph: { title: "Post on HiMeet", description: "Posts, communities, games, crypto, NFT Studio and more on HiMeet.", url: "https://himeet.online/post/", siteName: "HiMeet", type: "article" },
};

export default function PostLayout({ children }: { children: React.ReactNode }) {
  return children;
}
