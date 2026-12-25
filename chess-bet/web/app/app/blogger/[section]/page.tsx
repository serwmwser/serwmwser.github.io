import { notFound } from "next/navigation";
import BloggerWorkspace from "@/components/blogger/BloggerWorkspace";

const SECTIONS = ["dashboard", "content", "publish", "analytics", "accounts", "settings"] as const;

export function generateStaticParams() {
  return SECTIONS.map(section => ({ section }));
}

export default function BloggerPage({ params }: { params: { section: string } }) {
  if (process.env.NEXT_PUBLIC_FEATURE_DIARY !== "true") notFound();
  if (!SECTIONS.includes(params.section as (typeof SECTIONS)[number])) notFound();
  return <BloggerWorkspace section={params.section as (typeof SECTIONS)[number]} />;
}
