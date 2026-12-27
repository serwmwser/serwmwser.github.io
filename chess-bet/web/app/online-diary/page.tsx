import type { Metadata } from "next";
import OnlineDiary from "@/components/OnlineDiary";
import { SITE, landingJsonLd } from "@/lib/seoLandings";
import { EN } from "./content";

const PATH = "/online-diary/";
const RU_PATH = "/ru/online-diary/";

export const metadata: Metadata = {
  title: { absolute: EN.seoTitle },
  description: EN.seoDesc,
  keywords: ["online diary", "day planner", "to do list online", "habit tracker", "notes app", "ежедневник онлайн", "планировщик дня", "трекер привычек", "заметки онлайн", "список дел"],
  alternates: { canonical: PATH, languages: { en: PATH, ru: RU_PATH, "x-default": PATH } },
  openGraph: { type: "website", url: SITE + PATH, locale: "en_US", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = landingJsonLd({
  path: PATH,
  title: EN.seoTitle,
  description: EN.seoDesc,
  crumbs: [["HiMeet", "/"], [EN.crumb, PATH]],
  faq: EN.faq,
  lang: "en",
});

export default function OnlineDiaryPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <OnlineDiary locale="en" />
    </>
  );
}
