import type { Metadata } from "next";
import ServicesPage from "@/app/services/page";
import { RU, servicesHubJsonLd } from "@/app/services/content";

const SITE = "https://himeet.online";

export const metadata: Metadata = {
  title: { absolute: RU.seoTitle },
  description: RU.seoDesc,
  keywords: ["биржа фриланса", "международная биржа услуг", "оплата услуг USDC", "маркетплейс услуг Web3", "найти исполнителя", "разместить услугу", "заработок на услугах онлайн", "фриланс с оплатой криптой", "безопасная сделка USDC", "услуги дизайн разработка тексты маркетинг", "USDC freelance marketplace", "hire freelancers online", "crypto escrow services"],
  alternates: { canonical: "/ru/services/", languages: { ru: "/ru/services/", en: "/services/", "x-default": "/services/" } },
  openGraph: { type: "website", url: SITE + "/ru/services/", locale: "ru_RU", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: RU.seoTitle, description: RU.seoDesc, images: ["/og.png"] },
};

const JSON_LD = servicesHubJsonLd("ru");

export default function RuServicesHub() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <ServicesPage locale="ru" />
    </>
  );
}
