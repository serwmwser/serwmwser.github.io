import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create a community | HiMeet",
  description: "Create and configure your own HiMeet community.",
  alternates: { canonical: "/communities/new/" },
  robots: { index: false, follow: true },
};

export default function NewCommunityLayout({ children }: { children: React.ReactNode }) {
  return children;
}
