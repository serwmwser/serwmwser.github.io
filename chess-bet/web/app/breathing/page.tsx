import type { Metadata } from "next";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";

export const metadata: Metadata = {
  title: "Дыхание — Офлайн-сервисы HiMeet",
  description: "Дыхательные практики 4–7–8, квадратное дыхание 4–4–4–4, 5–5, удлинённый выдох и спокойное дыхание. Таймер, анимация и история сессий на телефоне без интернета.",
  alternates: { canonical: "https://himeet.online/breathing/" },
};

export default function BreathingPage() {
  return <OfflineServicesClient mode="breathing" />;
}
