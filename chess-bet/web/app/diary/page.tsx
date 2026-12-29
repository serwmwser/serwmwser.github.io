import type { Metadata } from "next";
import DiaryClient from "./DiaryClient";
import SiteNav from "@/components/SiteNav";

export const metadata: Metadata = {
  title: "HiMeet Diary — личный ежедневник",
  description: "Личный ежедневник HiMeet: заметки, планы и 12 сфер жизни.",
  robots: { index: false, follow: false },
  alternates: { canonical: "https://himeet.online/diary/" },
};

export default function DiaryPage() {
  return <><SiteNav /><DiaryClient /></>;
}
