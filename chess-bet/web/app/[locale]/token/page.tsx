import type { Metadata } from "next";
import TokenPage from "../../token/page";

const SITE = "https://himeet.online";
const locales = ["en", "ru", "de", "fr", "es", "pt"] as const;
type Locale = (typeof locales)[number];

const localized: Record<Locale, { title: string; description: string }> = {
  en: {
    title: "TCH Token on Polygon: Tokenomics & Risks",
    description: "Explore HiMeet TCH on Polygon: supply, allocation, planned utility, roadmap and risks."
  },
  ru: {
    title: "Токен TCH HiMeet: токеномика и риски",
    description: "Токен TCH в Polygon: эмиссия, распределение, контракты, планы и риски."
  },
  de: {
    title: "HiMeet TCH: Tokenomics und Risiken",
    description: "Der TCH-Token von HiMeet auf Polygon: Angebot, Verteilung, geplante Nutzung und Risiken."
  },
  fr: {
    title: "TCH HiMeet : tokenomie et risques",
    description: "Le jeton TCH de HiMeet sur Polygon : offre, répartition, usages prévus et risques."
  },
  es: {
    title: "TCH de HiMeet: tokenómica y riesgos",
    description: "El token TCH de HiMeet en Polygon: suministro, distribución, usos previstos y riesgos."
  },
  pt: {
    title: "TCH do HiMeet: tokenomics e riscos",
    description: "O token TCH do HiMeet na Polygon: oferta, distribuição, usos planejados e riscos."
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
  return <div lang={locale}><TokenPage forcedLang={locale} /></div>;
}
