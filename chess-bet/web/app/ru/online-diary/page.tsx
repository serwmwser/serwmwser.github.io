import type { Metadata } from "next";
import OnlineDiary from "@/components/OnlineDiary";
import { SITE, landingJsonLd } from "@/lib/seoLandings";
import { RU } from "@/app/online-diary/content";

const PATH = "/ru/online-diary/";
const EN_PATH = "/online-diary/";

export const metadata: Metadata = {
  title: { absolute: RU.seoTitle },
  description: RU.seoDesc,
  keywords: ["ежедневник онлайн", "планировщик дня", "трекер привычек", "заметки онлайн", "список дел", "задачи на день", "онлайн дневник", "online diary", "day planner"],
  alternates: { canonical: PATH, languages: { ru: PATH, en: EN_PATH, "x-default": EN_PATH } },
  openGraph: { type: "website", url: SITE + PATH, locale: "ru_RU", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
};

const JSON_LD = landingJsonLd({
  path: PATH,
  title: RU.seoTitle,
  description: RU.seoDesc,
  crumbs: [["HiMeet", "/"], [RU.crumb, PATH]],
  faq: RU.faq,
  lang: "ru",
});

export default function RuOnlineDiaryPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <OnlineDiary locale="ru" />
    </>
  );
}
