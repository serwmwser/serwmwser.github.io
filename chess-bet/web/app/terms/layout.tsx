import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "HiMeet Terms of Use: account rules, acceptable use, Google API and YouTube API Services compliance, content, payments, games, dating 18+ and liability.",
  alternates: { canonical: "/terms/" },
  robots: { index: false, follow: true },
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
