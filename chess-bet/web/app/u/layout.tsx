import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile | HiMeet",
  description: "HiMeet: a community for chess, crypto and NFT fans. Profiles with posts, photos, followers and NFTs.",
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
