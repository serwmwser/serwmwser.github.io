import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "HiMeet affiliate dashboard",
  description: "Manage referrals, affiliate earnings and payouts on HiMeet.",
  alternates: { canonical: "/affiliates/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
