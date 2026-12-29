import type { Metadata } from "next";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";

export const metadata: Metadata = {
  title: "Глаза — Офлайн-сервисы HiMeet",
  description: "Зарядка для глаз с анимацией, режимами и подсказками. Работает без интернета.",
  alternates: { canonical: "https://himeet.online/offline-services/eyes/" },
};

export default function Page() {
  return <OfflineServicesClient mode="eyes" />;
}
