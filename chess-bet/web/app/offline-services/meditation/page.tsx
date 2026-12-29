import type { Metadata } from "next";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";

export const metadata: Metadata = {
  title: "Медитация — Офлайн-сервисы HiMeet",
  description: "Медитации и релаксация с таймером и подсказками. Работают без интернета, история сессий хранится на телефоне.",
  alternates: { canonical: "https://himeet.online/offline-services/meditation/" },
};

export default function Page() {
  return <OfflineServicesClient mode="meditation" />;
}
