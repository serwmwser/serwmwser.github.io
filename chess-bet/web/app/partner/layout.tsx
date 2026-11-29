import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community partner dashboard | HiMeet",
  description: "Manage your HiMeet community partner links and earnings.",
  alternates: { canonical: "/partner/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
