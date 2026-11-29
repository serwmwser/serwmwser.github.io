import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Character preview | HiMeet",
  description: "Preview HiMeet cartoon chess characters.",
  alternates: { canonical: "/preview/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
