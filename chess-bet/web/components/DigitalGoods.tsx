"use client";
// Публичный SEO-лендинг цифровых товаров: /sell-digital-goods/ (EN) и /ru/sell-digital-goods/ (RU).
import SeoPage from "./SeoPage";
import { EN, RU } from "@/app/sell-digital-goods/content";

export default function DigitalGoods({ locale }: { locale: "ru" | "en" }) {
  const ru = locale === "ru";
  return (
    <div lang={locale}>
      <SeoPage
        c={ru ? RU : EN}
        altHref={ru ? "/sell-digital-goods/" : "/ru/sell-digital-goods/"}
        altLabel={ru ? "Read in English" : "Читать по-русски"}
      />
    </div>
  );
}
