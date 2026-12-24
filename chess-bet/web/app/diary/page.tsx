import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DiaryClient from "./DiaryClient";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";

export const metadata: Metadata = {
  title: "HiMeet Diary — личный ежедневник",
  description: "Личный ежедневник HiMeet: заметки, планы и 12 сфер жизни.",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://himeet.online/diary/" },
};

export default function DiaryPage() {
  if (process.env.NEXT_PUBLIC_FEATURE_DIARY !== "true") notFound();
  return <><Header /><SiteNav /><DiaryClient /></>;
}
