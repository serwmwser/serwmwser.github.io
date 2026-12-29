import type { Metadata } from "next";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";

export const metadata: Metadata = {
  title: "Спина — Офлайн-сервисы HiMeet",
  description: "Упражнения для спины с анимацией, собственным режимом тренировки и своими аудио и видео. Работает без интернета.",
  alternates: { canonical: "https://himeet.online/offline-services/back/" },
};

export default function Page() {
  return <OfflineServicesClient mode="back" />;
}
