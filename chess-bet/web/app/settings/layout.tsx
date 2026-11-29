import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Account settings | HiMeet",
  description: "Manage your HiMeet account preferences and notification settings.",
  alternates: { canonical: "/settings/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
