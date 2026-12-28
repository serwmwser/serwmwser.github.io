import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Feed | HiMeet",
  description: "HiMeet feed on the international Web3 social super app: latest posts from members and people you follow, plus communities, games, crypto, NFT Studio, classifieds, services and diary.",
  alternates: { canonical: "/feed/" },
  robots: { index: false, follow: true },
};

export default function FeedLayout({ children }: { children: React.ReactNode }) {
  return children;
}
