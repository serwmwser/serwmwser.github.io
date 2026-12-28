"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import SiteFooter from "./SiteFooter";
import SiteNav from "./SiteNav";
import UnifiedProfileDock from "./UnifiedProfileDock";
import SectionDescription from "./SectionDescription";
import { useApp } from "@/lib/ctx";

const SECTION_SEO: Record<string, { ru: string; en: string; links: [string, string, string][] }> = {
  "/dating": {
    ru: "Знакомства 18+ — только одно из направлений HiMeet. Продолжайте общение в мессенджере с переводом, находите тематические сообщества и изучайте экосистему токена TCH. Лайки и совпадения сами по себе не приносят токены.",
    en: "18+ dating is just one part of HiMeet. Continue conversations in the translated messenger, discover interest-based communities and explore the TCH token ecosystem. Likes and matches do not earn tokens.",
    links: [["/chat-with-translation/", "Мессенджер с переводом", "Translated messenger"], ["/communities/", "Сообщества", "Communities"], ["/token/", "Токен TCH", "TCH token"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"]],
  },
  "/messenger": {
    ru: "HiMeet объединяет личные сообщения, перевод, звонки, ленту, знакомства и сообщества. Встречайте людей в других разделах и продолжайте общение в одном приложении.",
    en: "HiMeet brings together private messages, translation, calls, a social feed, dating and communities. Meet people across the platform and keep the conversation going in one app.",
    links: [["/feed/", "Социальная лента", "Social feed"], ["/communities/", "Сообщества", "Communities"], ["/dating/", "Знакомства 18+", "Dating 18+"], ["/crypto/", "Crypto Community", "Crypto Community"]],
  },
  "/chat-with-translation": {
    ru: "Общайтесь без языковых границ: переводите сообщения, знакомьтесь, участвуйте в сообществах и открывайте другие возможности международной платформы HiMeet.",
    en: "Connect across language barriers: translate messages, meet people, join communities and explore other features of the HiMeet international platform.",
    links: [["/messenger/", "Мессенджер", "Messenger"], ["/dating/", "Знакомства 18+", "Dating 18+"], ["/communities/", "Сообщества", "Communities"], ["/feed/", "Лента", "Feed"]],
  },
  "/feed": {
    ru: "Публикуйте записи, следите за авторами и находите сообщества по интересам. HiMeet также объединяет шахматы, NFT Studio и криптонаправление с токеном TCH.",
    en: "Share posts, follow creators and discover communities around your interests. HiMeet also brings together chess, NFT Studio and crypto features with the TCH token.",
    links: [["/communities/", "Сообщества", "Communities"], ["/chess/", "Шахматы и игры", "Chess and games"], ["/nft/", "NFT Studio", "NFT Studio"], ["/token/", "Токен TCH", "TCH token"]],
  },
  "/communities": {
    ru: "Создавайте тематические группы, находите участников и развивайте платные или бесплатные сообщества. Общайтесь через переводчик, привлекайте аудиторию из ленты и изучайте возможности TCH.",
    en: "Create interest-based groups, meet members and grow free or paid communities. Chat with translation, reach an audience through the feed and explore TCH features.",
    links: [["/chat-with-translation/", "Чат с переводом", "Translated chat"], ["/feed/", "Социальная лента", "Social feed"], ["/token/", "Токен TCH", "TCH token"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"]],
  },
  "/crypto": {
    ru: "Изучайте Web3-возможности HiMeet: токен TCH, смарт-контракты Polygon, цифровые активы и сообщества. Перед участием проверяйте условия, ограничения и доступность каждой функции.",
    en: "Explore HiMeet Web3 features: the TCH token, Polygon smart contracts, digital assets and communities. Review the terms, limits and availability of each feature before participating.",
    links: [["/token/", "Описание токена TCH", "TCH token details"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"], ["/nft/", "NFT Studio", "NFT Studio"], ["/communities/", "Сообщества", "Communities"]],
  },
  "/nft": {
    ru: "Создавайте цифровые коллекционные предметы в NFT Studio, изучайте блокчейн Polygon и знакомьтесь с другими Web3-направлениями HiMeet. Возможности продажи зависят от выбранной площадки и условий.",
    en: "Create digital collectibles in NFT Studio, explore the Polygon blockchain and discover other HiMeet Web3 features. Selling options depend on the marketplace and its terms.",
    links: [["/crypto/", "Crypto Community", "Crypto Community"], ["/token/", "Токен TCH", "TCH token"], ["/chess/", "Шахматы", "Chess"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"]],
  },
  "/chess": {
    ru: "Играйте в шахматы, участвуйте в турнирах и создавайте NFT из игровых партий. HiMeet объединяет игры с сообществами, общением и Web3-функциями; условия возможных наград TCH смотрите отдельно.",
    en: "Play chess, join tournaments and create NFTs from game positions. HiMeet connects games with communities, messaging and Web3 features; check the TCH reward rules separately.",
    links: [["/tournaments/", "Шахматные турниры", "Chess tournaments"], ["/nft/", "Создать NFT", "Create an NFT"], ["/token/", "Токен TCH", "TCH token"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"]],
  },
  "/tournaments": {
    ru: "Участвуйте в бесплатных шахматных турнирах HiMeet, набирайте очки и получайте игровые достижения. Турнирные награды и функции токена TCH описаны отдельно и не означают гарантированный доход.",
    en: "Join free HiMeet chess tournaments, earn points and unlock game achievements. Tournament rewards and TCH token features are described separately and do not represent guaranteed income.",
    links: [["/chess/", "Играть в шахматы", "Play chess"], ["/nft/", "NFT Studio", "NFT Studio"], ["/token/", "Токен TCH", "TCH token"], ["/communities/", "Сообщества", "Communities"]],
  },
  "/ads": {
    ru: "Размещайте объявления, находите товары, услуги и предложения в разных странах. Используйте фильтры по категории и местоположению, а для общения с авторами — личные сообщения HiMeet.",
    en: "Publish classifieds and discover products, services and offers across countries. Filter by category and location, then contact advertisers through HiMeet private messaging.",
    links: [["/services/", "Маркетплейс услуг", "Services marketplace"], ["/communities/", "Сообщества", "Communities"], ["/chat-with-translation/", "Чат с переводом", "Translated chat"], ["/token/", "Токен TCH", "TCH token"]],
  },
  "/services": {
    ru: "Находите исполнителей или предлагайте собственные услуги на маркетплейсе HiMeet. Изучите правила безопасных сделок, а также другие инструменты платформы для авторов и сообществ.",
    en: "Find freelancers or offer your own services in the HiMeet marketplace. Review secure transaction rules and explore other platform tools for creators and communities.",
    links: [["/communities/", "Сообщества", "Communities"], ["/crypto/", "Crypto Community", "Crypto Community"], ["/token/", "Токен TCH", "TCH token"], ["/earn-crypto-without-trading/", "Earn — способы заработка", "Earn — ways to earn"]],
  },
  "/token": {
    ru: "Узнайте о назначении TCH, распределении токенов, смарт-контрактах и доступных функциях экосистемы. Условия наград, ограничения и функции дорожной карты указаны отдельно.",
    en: "Learn about TCH utility, token allocation, smart contracts and available ecosystem features. Reward terms, limits and roadmap items are identified separately.",
    links: [["/earn-crypto-without-trading/", "Earn — 5 способов заработка", "Earn — 5 ways to earn"], ["/crypto/", "Crypto Community", "Crypto Community"], ["/communities/", "Сообщества", "Communities"], ["/nft/", "NFT Studio", "NFT Studio"]],
  },
};

function SectionSeoLinks({ pathname }: { pathname: string }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const section = SECTION_SEO[(pathname.endsWith("/") ? pathname.slice(0, -1) : pathname)];
  if (!section) return null;
  return (
    <section className="card space-y-3" aria-label="Explore related HiMeet sections">
      <h2 className="text-lg font-bold">{ru ? "Другие возможности HiMeet" : "Explore more on HiMeet"}</h2>
      <div className="rounded-xl border border-violet-200/60 dark:border-violet-800/60 p-3 space-y-2">
        <h2 className="text-base font-bold">{ru ? "Международная Web3 Super App" : "International Web3 Super App"}</h2>
        <SectionDescription text={ru
          ? "HiMeet — международная социальная Web3-суперплатформа, объединяющая знакомства 18+, мессенджер с переводом, сообщества, криптовалютные функции, игры и NFT Studio. Экосистема HiMeet включает токен TCH; вознаграждения предусмотрены за звонки между профилями и другие подходящие активности платформы согласно действующим правилам и ограничениям."
          : "HiMeet is an international Web3 social super app combining 18+ dating, a translated messenger, communities, crypto features, games and an NFT Studio. The HiMeet ecosystem has the TCH token, with rewards for calls between profiles and other eligible platform activities, subject to current platform rules and limits."} textClassName="text-sm opacity-85" />
      </div>
      <SectionDescription text={ru ? section.ru : section.en} textClassName="text-sm opacity-85" />
      <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label="Related HiMeet sections">
        {section.links.map(([href, ruLabel, enLabel]) => (
          <Link key={href} href={href} className="underline font-semibold">{ru ? ruLabel : enLabel}</Link>
        ))}
      </nav>
      <SectionDescription text={ru ? "Награды TCH начисляются только за предусмотренную правилами активность с учётом лимитов. Доход не гарантируется." : "TCH rewards depend on eligible activity, applicable limits and platform rules. Earnings are not guaranteed."} textClassName="text-xs opacity-65" />
    </section>
  );
}

/** Общая оболочка разделов HiMeet с единым профилем */
export default function PageShell({ title, intro, children, wide = false, showProfileDock = true }: { title: string; intro?: string; children: ReactNode; wide?: boolean; showProfileDock?: boolean }) {
  const pathname = usePathname();
  return (
    <>
      <SiteNav />
      <main className={`mx-auto ${wide || showProfileDock ? "max-w-7xl" : "max-w-3xl"} px-3 pt-4 pb-12 space-y-4`}>
        <header className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-violet-900 dark:text-violet-200">{title}</h1>
          {intro && <SectionDescription text={intro} textClassName="text-sm sm:text-base opacity-85" />}
        </header>
        <div className={showProfileDock ? "hm-global-section-grid" : "min-w-0"}>
          <div className="hm-global-section-content min-w-0 space-y-4">
            {children}
            <SectionSeoLinks pathname={pathname} />
          </div>
          {showProfileDock && <UnifiedProfileDock />}
        </div>
        <SiteFooter />
      </main>
    </>
  );
}
