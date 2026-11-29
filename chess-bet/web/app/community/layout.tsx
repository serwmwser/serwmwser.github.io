import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community page | HiMeet",
  description: "Explore a community on HiMeet: its information, members, posts and products.",
  alternates: { canonical: "/community/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
