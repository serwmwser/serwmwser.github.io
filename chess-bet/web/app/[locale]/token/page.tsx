import type { Metadata } from "next";
import TokenPage from "../../token/page";

const SITE = "https://himeet.online";
const locales = ["en", "ru", "de", "fr", "es", "pt"] as const;
type Locale = (typeof locales)[number];

const localized: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "TCH Token on Polygon: Tokenomics, Utility & Risks",
    description: "Explore the HiMeet TCH token on Polygon: fixed supply, tokenomics, allocation, smart contracts, planned rewards, roadmap and risks."
  },
  ru: {
    title: "Токен TCH HiMeet в Polygon: токеномика, применение и риски",
    description: "Токен TCH платформы HiMeet в Polygon: эмиссия 888 888 888, распределение, контракты, планируемые награды, дорожная карта и риски."
  },
  de: {
    title: "HiMeet TCH Token auf Polygon: Tokenomics, Nutzen und Risiken",
    description: "Erfahre mehr über den HiMeet TCH Token auf Polygon: Gesamtmenge, Tokenomics, Verteilung, geplante Prämien, Roadmap und Risiken."
  },
  fr: {
    title: "Jeton TCH de HiMeet sur Polygon : tokenomie, utilité et risques",
    description: "Découvrez le jeton TCH de HiMeet sur Polygon : offre fixe, tokenomie, répartition, récompenses prévues, feuille de route et risques."
  },
  es: {
    title: "Token TCH de HiMeet en Polygon: tokenómica, utilidad y riesgos",
    description: "Conoce el token TCH de HiMeet en Polygon: suministro fijo, tokenómica, distribución, recompensas previstas, hoja de ruta y riesgos."
  },
  pt: {
    title: "Token TCH do HiMeet na Polygon: tokenomics, utilidade e riscos",
    description: "Conheça o token TCH do HiMeet na Polygon: oferta fixa, tokenomics, distribuição, recompensas planejadas, roteiro e riscos."
  }
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: { locale: string } }): Promise<Metadata> {
  const locale = locales.includes(params.locale as Locale) ? params.locale as Locale : "en";
  const c = localized[locale];
  const languages = Object.fromEntries(locales.map((l) => [l, `/${l}/token/`]));
  return {
    title: c.title,
    description: c.description,
    alternates: { canonical: locale === "en" ? "/token/" : `/${locale}/token/`, languages: { ...languages, en: "/token/", "x-default": "/token/" } },
    openGraph: {
      type: "website",
      url: SITE + `/${locale}/token/`,
      siteName: "HiMeet",
      locale: locale === "en" ? "en_US" : locale,
      title: c.title,
      description: c.description,
      images: ["/og.png"]
    },
    twitter: { card: "summary_large_image", title: c.title, description: c.description, images: ["/og.png"] },
    robots: { index: true, follow: true }
  };
}

export default function LocalizedTokenPage({ params }: { params: { locale: string } }) {
  const locale = locales.includes(params.locale as Locale) ? params.locale as Locale : "en";
  return <div lang={locale}><TokenPage forcedLang={locale === "ru" ? "ru" : "en"} /></div>;
}
