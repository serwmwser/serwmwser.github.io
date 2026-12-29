import type { Metadata } from "next";
import OfflineServicesClient from "@/app/offline-services/OfflineServicesClient";

export const metadata: Metadata = {
  title: "Звуки — Офлайн-сервисы HiMeet",
  description: "Белый, розовый и коричневый шум, дождь, океан, лес, ветер и камин. Звук создаётся на устройстве, интернет не нужен.",
  alternates: { canonical: "https://himeet.online/offline-services/sounds/" },
};

export default function Page() {
  return <OfflineServicesClient mode="sounds" />;
}
