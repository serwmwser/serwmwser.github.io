import type { Metadata } from "next";

const SITE = "https://himeet.online";
const PATH = "/book/";
const TITLE = "30-Day Healthy Eating Plan: 5 Meal Plans & 120 Recipes | HiMeet";
const DESC = "Explore 5 practical 30-day meal plans and 120 healthy recipes with calories, nutrition information, step-by-step instructions, and weekly grocery lists. A digital guide in English and Russian.";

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
