import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import BloggerWorkspace from "@/components/blogger/BloggerWorkspace";
import DashOrientation from "@/components/blogger/DashOrientation";

export const metadata: Metadata = {
  title: "HiMeet Blogger Workspace",
  description: "Private creator workspace inside HiMeet Diary.",
  robots: { index: false, follow: false },
};

const SECTIONS = ["dashboard", "content", "communities", "analytics", "publish", "accounts", "settings"] as const;

export function generateStaticParams() {
  return SECTIONS.map(section => ({ section }));
}

export default function BloggerPage({ params }: { params: { section: string } }) {
  if (process.env.NEXT_PUBLIC_FEATURE_DIARY !== "true") notFound();
  if (!SECTIONS.includes(params.section as (typeof SECTIONS)[number])) notFound();
  return (
    <DashOrientation>
      <Header />
      <SiteNav />
      <BloggerWorkspace section={params.section as (typeof SECTIONS)[number]} />
    </DashOrientation>
  );
}
