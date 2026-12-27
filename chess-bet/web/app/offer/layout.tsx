import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Public offer | HiMeet",
  description: "Terms of the HiMeet public offer for digital products and services.",
  alternates: { canonical: "/offer/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
