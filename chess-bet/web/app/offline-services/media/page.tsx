import type { Metadata } from "next";
import MediaViewerClient from "@/app/offline-services/media/MediaViewerClient";

export const metadata: Metadata = {
  title: "Свои аудио, видео и фото — Офлайн-сервисы HiMeet",
  description: "Аудио, видео и фото из профиля HiMeet по ссылке: слушайте, смотрите и открывайте материалы, которыми поделились через himeet.online.",
  alternates: { canonical: "https://himeet.online/offline-services/media/" },
};

export default function Page() {
  return <MediaViewerClient />;
}
