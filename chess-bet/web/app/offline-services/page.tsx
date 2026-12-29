import type { Metadata } from "next";
import OfflineServicesClient from "./OfflineServicesClient";

export const metadata: Metadata = {
  title: "Офлайн-сервисы — HiMeet",
  description: "Дыхательные практики, медитации, белый шум, звуки природы, зарядка для глаз, упражнения для спины и офлайн-игры без интернета. Звук создаётся на устройстве, история сессий хранится на телефоне.",
  alternates: { canonical: "https://himeet.online/offline-services/" },
};

export default function OfflineServicesPage() {
  return <OfflineServicesClient mode="all" />;
}
