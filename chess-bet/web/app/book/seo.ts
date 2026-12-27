import type { Metadata } from "next";

export const SITE = "https://himeet.online";
export type BookLang = "en" | "ru" | "es";
export const PATHS: Record<BookLang, string> = { en: "/book/", ru: "/book/ru/", es: "/book/es/" };

const COPY: Record<BookLang, { name: string; title: string; desc: string; keywords: string[]; locale: string }> = {
  en: {
    name: "30-Day Healthy Eating Plan: 5 Meal Plans and 120 Recipes",
    title: "30-Day Healthy Eating Plan: 5 Meal Plans & 120 Recipes | HiMeet",
    desc: "Digital PDF book: 5 meal plans for 30 days (keto, low-carb, Mediterranean, 16/8), 120 recipes with nutrition facts and weekly shopping lists. Instant download.",
    keywords: ["30-day healthy eating plan", "healthy meal plans", "120 healthy recipes", "keto meal plan", "low carb recipes", "Mediterranean diet recipes", "intermittent fasting 16/8 meal plan", "weekly grocery list", "meal plan PDF", "healthy recipes ebook"],
    locale: "en_US",
  },
  ru: {
    name: "Вкусно и сытно. Похудей за 30 дней",
    title: "Меню питания на 30 дней: 5 планов и 120 рецептов | HiMeet",
    desc: "Книга в PDF: 5 меню питания на 30 дней, 120 рецептов с КБЖУ и недельные списки покупок. Кето, 16/8, средиземноморское, ПП. Скачивание сразу после оплаты.",
    keywords: ["меню на 30 дней", "план питания на 30 дней", "120 рецептов", "рецепты с КБЖУ", "списки покупок на неделю", "кето меню", "меню без голодовок", "ПП меню", "книга рецептов pdf", "интервальное голодание 16/8", "средиземноморская диета"],
    locale: "ru_RU",
  },
  es: {
    name: "Sabroso y saciante. Adelgaza en 30 días",
    title: "Plan de alimentación de 30 días: 5 menús y 120 recetas | HiMeet",
    desc: "Libro digital en PDF: 5 menús saludables de 30 días, 120 recetas con calorías y valores nutricionales y listas de compra semanales. Descarga inmediata.",
    keywords: ["plan de alimentación 30 días", "menú saludable 30 días", "120 recetas saludables", "menú keto", "dieta low carb", "dieta mediterránea", "ayuno intermitente 16/8", "lista de la compra semanal", "libro de recetas PDF", "comer sin pasar hambre", "adelgazar"],
    locale: "es_ES",
  },
};

export function bookMetadata(l: BookLang): Metadata {
  const c = COPY[l];
  const img = `/book/${l}-cover.jpg`;
  return {
    title: { absolute: c.title },
    description: c.desc,
    keywords: c.keywords,
    alternates: { canonical: PATHS[l], languages: { en: PATHS.en, ru: PATHS.ru, es: PATHS.es, "x-default": PATHS.en } },
    openGraph: { type: "website", url: SITE + PATHS[l], title: c.title, description: c.desc, locale: c.locale, images: [{ url: img, width: 620, height: 877, alt: c.name }] },
    twitter: { card: "summary_large_image", title: c.title, description: c.desc, images: [img] },
  };
}

export function bookJsonLd(): string {
  const ed = (l: BookLang, extra: Record<string, unknown> = {}) => ({
    "@type": "Book", "@id": SITE + PATHS[l] + "#book", name: COPY[l].name, inLanguage: l, url: SITE + PATHS[l],
    image: SITE + `/book/${l}-cover.jpg`, description: COPY[l].desc, bookFormat: "https://schema.org/EBook", numberOfPages: 62, isAccessibleForFree: false, ...extra,
  });
  const data = {
    "@context": "https://schema.org", "@type": "Book", "@id": SITE + "/book/#work", name: COPY.en.name,
    alternateName: [COPY.ru.name, COPY.es.name, "The Magic of Healthy Eating"],
    author: { "@type": "Organization", name: "HiMeet" }, publisher: { "@type": "Organization", name: "HiMeet", url: SITE + "/" },
    inLanguage: ["en", "ru", "es"], bookFormat: "https://schema.org/EBook", numberOfPages: 62, image: SITE + "/book/en-cover.jpg",
    workExample: [
      ed("en"),
      ed("ru", { offers: { "@type": "Offer", url: SITE + PATHS.ru, price: "990.00", priceCurrency: "RUB", availability: "https://schema.org/InStock" } }),
      ed("es"),
    ],
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
