import type { Metadata } from "next";

const SITE = "https://himeet.online";
const PATH = "/book/";
const TITLE = "30-Day Healthy Eating Plan: 120 Recipes | HiMeet";
const DESC = "Get a 30-day healthy eating plan: 5 meal plans, 120 recipes with nutrition info, and ready-to-use grocery lists. Available in English and Russian.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE, description: DESC, images: ["/book/en-cover.jpg"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/book/en-cover.jpg"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
