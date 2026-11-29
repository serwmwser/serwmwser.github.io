import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Classified ad | HiMeet",
  description: "View a classified ad on HiMeet.",
  alternates: { canonical: "/ads/item/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
