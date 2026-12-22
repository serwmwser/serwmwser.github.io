import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "HiMeet Web3 Super App Roadmap: Social, Crypto & TCH",
  description: "See the HiMeet Web3 roadmap for social features, creator earnings, communities, digital goods, Polygon and TCH token utility.",
  keywords: ["HiMeet roadmap", "Web3 social app roadmap", "TCH token roadmap", "Polygon ecosystem roadmap", "дорожная карта HiMeet", "дорожная карта токена TCH", "Web3 суперапп"],
  alternates: { canonical: "/roadmap/" },
};

export default function RoadmapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
