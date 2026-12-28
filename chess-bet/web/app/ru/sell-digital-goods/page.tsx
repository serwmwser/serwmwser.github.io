import type { Metadata } from "next";
import DigitalGoods from "@/components/DigitalGoods";
import { SITE, landingJsonLd } from "@/lib/seoLandings";
import { RU } from "@/app/sell-digital-goods/content";

const PATH = "/ru/sell-digital-goods/";
const EN_PATH = "/sell-digital-goods/";

export const metadata: Metadata = {
  title: { absolute: RU.seoTitle },
  description: RU.seoDesc,
  keywords: ["продажа цифровых товаров", "продать pdf книгу онлайн", "продать гайд", "продать курс онлайн", "продажа электронных книг", "продажа цифровых продуктов", "продажа услуг онлайн", "заработок на цифровых товарах", "магазин цифровых товаров", "sell digital products online", "sell PDF ebooks", "digital goods marketplace"],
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

export default function RuSellDigitalGoodsPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON_LD }} />
      <DigitalGoods locale="ru" />
    </>
  );
}
