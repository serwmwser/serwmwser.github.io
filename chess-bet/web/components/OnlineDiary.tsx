"use client";
// Публичный SEO-лендинг ежедневника: /online-diary/ (EN) и /ru/online-diary/ (RU).
import SeoPage from "./SeoPage";
import { EN, RU } from "@/app/online-diary/content";

export default function OnlineDiary({ locale }: { locale: "ru" | "en" }) {
  const ru = locale === "ru";
  return (
    <div lang={locale}>
      <SeoPage
        c={ru ? RU : EN}
        altHref={ru ? "/online-diary/" : "/ru/online-diary/"}
        altLabel={ru ? "Read in English" : "Читать по-русски"}
      />
    </div>
  );
}
