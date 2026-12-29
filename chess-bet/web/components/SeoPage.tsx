"use client";
import Link from "next/link";
import PageShell from "./PageShell";
import ApkDownloadLink from "./ApkDownloadLink";
import SectionDescription from "./SectionDescription";
import { ROUTES } from "@/lib/urls";

export type SeoText = {
  slug: string; crumb: string; title: string; intro: string; seoTitle: string; seoDesc: string; cta: string; ctaHref: string;
  blocks: [string, string[]][]; featuresH: string; features: [string, string][]; faqH: string; faq: [string, string][];
};

const relatedLinks: [string, string, string][] = [
  ["/online-diary/", "Online diary and day planner", "Ежедневник онлайн и планировщик дня"],
  ["/chat-with-translation/", "Chat with message translation", "Чат с переводом сообщений"],
  ["/creator-guide/", "How to create a community", "Как создать сообщество"],
  ["/paid-communities/", "Paid communities and clubs", "Платные сообщества и клубы"],
  ["/sell-digital-goods/", "Sell digital goods and services", "Продажа цифровых товаров и услуг"],
  ["/free-classifieds/", "Free classifieds with translation", "Бесплатные объявления с переводом"],
  ["/find-friends/", "Find friends worldwide", "Поиск друзей по всему миру"],
  ["/language-exchange/", "Language exchange", "Языковой обмен"],
  ["/communities/", "Discover communities", "Найти сообщества"],
  ["/ads/", "International classifieds", "Международные объявления"],
  ["/android/", "HiMeet for Android", "HiMeet для Android"],
  ["/dating/", "Online dating", "Знакомства онлайн"],
  ["/profiles/", "Social profiles", "Профили участников"],
  ["/social-feed/", "Social feed", "Социальная лента"],
  ["/crypto/", "Crypto community", "Криптосообщество"],
  ["/nft/", "NFT Studio", "Студия NFT"],
  ["/token/", "TCH token", "Токен TCH"],
  ["/earn-crypto-without-trading/", "Earn crypto without trading", "Как заработать криптовалюту без торговли"],
  ["/chess/", "Online chess", "Шахматы онлайн"],
  ["/puzzles/", "Chess puzzles", "Шахматные задачи"],
  ["/tournaments/", "Online tournaments", "Онлайн-турниры"],
];
const isRussian = (value: string) => /[А-Яа-яЁё]/.test(value);
// у этих страниц есть русская версия /ru/... — русский текст ссылается на неё
const RU_READY = new Set(["/online-diary/", "/sell-digital-goods/"]);

/** HiMeet SEO page: общий вид посадочных страниц (заголовок, блоки, возможности, вопросы-ответы, кнопка) */
export default function SeoPage({ c, altHref, altLabel }: { c: SeoText; altHref?: string; altLabel?: string }) {
  const internalCta = c.ctaHref.startsWith("/") && !/\.[a-z0-9]+$/i.test(c.ctaHref.split(/[?#]/)[0]);
  const isApk = /\.apk(?:$|[?#])/i.test(c.ctaHref);
  const cta = isApk
    ? <ApkDownloadLink href={c.ctaHref} className="btn btn-primary w-full justify-center text-center">{c.cta}</ApkDownloadLink>
    : internalCta
    ? <Link href={c.ctaHref} prefetch={false} className="btn btn-primary w-full justify-center text-center">{c.cta}</Link>
    : <a href={c.ctaHref} className="btn btn-primary w-full justify-center text-center">{c.cta}</a>;
  return (
    <PageShell title={c.title} intro={c.intro}>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-2 text-xs opacity-70">
        <span><Link href={ROUTES.home} className="underline">HiMeet</Link> › <span>{c.crumb}</span></span>
        {altHref && altLabel && <Link href={altHref} className="underline">{altLabel}</Link>}
      </nav>
      {cta}
      {c.blocks.map(([h, ps]) => (
        <section key={h} className="card space-y-2">
          <h2 className="text-lg font-bold">{h}</h2>
          {ps.map((p) => <SectionDescription key={p} text={p} textClassName="text-sm opacity-90" />)}
        </section>
      ))}
      <section className="space-y-3" aria-label={c.featuresH}>
        <h2 className="text-lg font-bold text-center">{c.featuresH}</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {c.features.map(([h, p]) => (
            <li key={h} className="card space-y-1"><h3 className="font-semibold">{h}</h3><p className="text-sm opacity-85">{p}</p></li>
          ))}
        </ul>
      </section>
      <section className="space-y-2" aria-label={c.faqH}>
        <h2 className="text-lg font-bold text-center">{c.faqH}</h2>
        {c.faq.map(([q, a]) => (
          <details key={q} className="card">
            <summary className="font-semibold cursor-pointer">{q}</summary>
            <SectionDescription text={a} textClassName="text-sm opacity-85 mt-2" />
          </details>
        ))}
      </section>
      <nav aria-label={isRussian(c.crumb) ? "Другие возможности HiMeet" : "Explore more HiMeet features"} className="card space-y-3">
        <h2 className="text-lg font-bold">{isRussian(c.crumb) ? "Другие возможности HiMeet" : "Explore more on HiMeet"}</h2>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
          {relatedLinks.map(([href, en, ru]) => (
            <li key={href}><Link href={isRussian(c.crumb) && RU_READY.has(href) ? `/ru${href}` : href} className="underline underline-offset-2">{isRussian(c.crumb) ? ru : en}</Link></li>
          ))}
        </ul>
      </nav>
      {cta}
    </PageShell>
  );
}
