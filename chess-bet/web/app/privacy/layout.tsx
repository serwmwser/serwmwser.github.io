import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy | HiMeet",
  description: "HiMeet Privacy Policy: data we collect, Google OAuth and YouTube API data, how information is used, stored, shared and deleted.",
  alternates: { canonical: "/privacy/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
