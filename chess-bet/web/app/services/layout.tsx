import type { Metadata } from "next";
import { EN, servicesHubJsonLd } from "./content";

const SITE = "https://himeet.online";

export const metadata: Metadata = {
  title: { absolute: EN.seoTitle },
  description: EN.seoDesc,
  keywords: ["USDC services marketplace", "freelance marketplace with crypto payments", "Web3 services marketplace", "hire freelancers worldwide", "sell services online", "USDC escrow", "online services marketplace", "post a task", "биржа фриланса", "международная биржа услуг", "оплата услуг USDC", "маркетплейс услуг Web3", "найти исполнителя", "разместить услугу", "заработок на услугах онлайн"],
  alternates: { canonical: "/services/", languages: { en: "/services/", ru: "/ru/services/", "x-default": "/services/" } },
  openGraph: { title: EN.seoTitle, description: EN.seoDesc, url: SITE + "/services/", type: "website", locale: "en_US", images: ["/og.png"] },
  twitter: { card: "summary_large_image", title: EN.seoTitle, description: EN.seoDesc, images: ["/og.png"] },
};

const JSON_LD = servicesHubJsonLd("en");

export default function ServicesLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      {children}
    </>
  );
}