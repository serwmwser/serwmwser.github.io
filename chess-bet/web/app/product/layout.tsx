import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Community product and order | HiMeet",
  description: "View a community product and access order information on HiMeet.",
  alternates: { canonical: "/product/" },
  robots: { index: false, follow: true },
};

export default function PageMetadataLayout({ children }: { children: React.ReactNode }) {
  return children;
}
