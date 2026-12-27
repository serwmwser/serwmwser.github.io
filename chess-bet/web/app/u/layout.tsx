import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Profile | HiMeet",
  description: "HiMeet member profile: posts, photos, interests, languages and public details.",
  robots: { index: false, follow: true },
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
