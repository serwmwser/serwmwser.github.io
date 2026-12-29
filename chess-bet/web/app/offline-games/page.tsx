import type { Metadata } from "next";
import OfflineGamesClient from "./OfflineGamesClient";

export const metadata: Metadata = {
  title: "Офлайн-игры — HiMeet",
  description: "Бесплатные офлайн-игры HiMeet: классика, головоломки, настольные, карты и аркады. Играйте без интернета и без ставок.",
  alternates: { canonical: "https://himeet.online/offline-games/" },
};

export default function OfflineGamesPage() {
  return <OfflineGamesClient />;
}
