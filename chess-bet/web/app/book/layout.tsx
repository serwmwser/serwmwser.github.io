import type { Metadata } from "next";

const SITE = "https://himeet.online";
const PATH = "/book/";
const TITLE = "Digital book: 30-day meal plans, 120 recipes | HiMeet";
const DESC = "A digital PDF book with 5 meal plans, 120 recipes with macros and weekly shopping lists. Tap a recipe number to jump straight to the recipe. Russian and English editions.";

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
