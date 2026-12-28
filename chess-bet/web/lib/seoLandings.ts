// SEO-лендинги разделов «Объявления» и «Услуги»: один поисковый запрос — одна страница с полезным текстом,
// реальными объявлениями и переходом в приложение. Тексты RU/EN хранятся здесь же, рядом со slug страницы.
export type AdKind = "sale" | "buy" | "rent" | "job" | "service";

export type SeoFaq = [string, string];

export type SeoLocaleText = {
  name: string;
  title: string;
  desc: string;
  h1: string;
  intro: string;
  body: string[];
  bullets: string[];
  keywords: string[];
  faq: SeoFaq[];
};

export type SeoLanding = {
  slug: string;
  /** для /ads/<slug>/ — вид объявления */
  kind?: AdKind;
  /** для /services/<slug>/ — категория биржи услуг (русское название из БД) */
  category?: string;
  ru: SeoLocaleText;
  en: SeoLocaleText;
};

export const SITE = "https://himeet.online";

export function landingJsonLd(opts: {
  path: string;
  title: string;
  description: string;
  /** пары [название, путь] от корня сайта; последняя — текущая страница */
  crumbs: [string, string][];
  faq: SeoFaq[];
  /** язык страницы: ru для /ru/..., en для основной версии */
  lang?: "ru" | "en";
}): string {
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": SITE + opts.path + "#page",
        url: SITE + opts.path,
        name: opts.title,
        description: opts.description,
        inLanguage: opts.lang ? [opts.lang] : ["ru", "en"],
        isPartOf: { "@id": SITE + "/#site" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: opts.crumbs.map(([name, path], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: SITE + path,
        })),
      },
      {
        "@type": "FAQPage",
        mainEntity: opts.faq.map(([q, a]) => ({
          "@type": "Question",
          name: q,
          acceptedAnswer: { "@type": "Answer", text: a },
        })),
      },
    ],
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
