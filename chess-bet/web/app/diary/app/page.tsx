import type { Metadata } from "next";
import DiaryWorkspace from "@/components/diary/DiaryWorkspace";

export const metadata: Metadata = {
  title: "Мой ежедневник — HiMeet Diary",
  robots: { index: false, follow: false },
};

export default function DiaryAppPage() {
  return <DiaryWorkspace />;
}
