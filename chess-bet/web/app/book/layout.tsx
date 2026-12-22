import type { Metadata } from "next";

const SITE = "https://himeet.online";
const PATH = "/book/";
const TITLE = "30-Day Healthy Eating Plan: 120 Recipes | HiMeet";
const DESC = "Get 5 practical meal plans, 120 healthy recipes, nutrition facts and weekly shopping lists in this English and Russian digital guide.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESC,
  keywords: ["30-day healthy eating plan", "healthy meal plans", "120 healthy recipes", "weekly grocery lists", "meal planning", "план питания на 30 дней", "120 рецептов", "здоровое питание"],
  alternates: { canonical: PATH },
  openGraph: { type: "website", url: SITE + PATH, title: TITLE, description: DESC, images: ["/book/en-cover.jpg"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESC, images: ["/book/en-cover.jpg"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
