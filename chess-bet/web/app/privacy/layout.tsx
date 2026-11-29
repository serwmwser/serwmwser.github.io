import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy | HiMeet",
  description: "Read the HiMeet privacy policy: what information is collected, how it is used, and how purchases and account data are handled.",
  alternates: { canonical: "/privacy/" },
  robots: { index: true, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
