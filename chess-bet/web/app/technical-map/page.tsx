"use client";

import Link from "next/link";
import { useApp } from "@/lib/ctx";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

export default function TechnicalMapPage() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const sections = ru ? [
    { title: "Что такое HiMeet", text: "HiMeet — международная цифровая Web3-экосистема с интерактивным мировым порталом HiMeet World, объединяющая социальную сеть, коммуникации, сообщества, коммерцию, цифровые активы и локальные информационные сервисы." },
    { title: "Пользовательские продукты", items: ["Профили, публикации, социальная лента и поиск людей.", "Мессенджер, перевод сообщений и голосовые/видеозвонки.", "Сообщества, подписки и инструменты авторов.", "Объявления, товары, цифровые продукты и биржа услуг.", "Знакомства и поиск друзей.", "Шахматы, игры, турниры и головоломки.", "Crypto Community, NFT Studio и экосистема TCH.", "HiMeet World: новости, погода, валюты, навигатор и локальная информация."] },
    { title: "Архитектура приложения", text: "Веб-клиент построен на Next.js, React и TypeScript. Серверная часть работает на Node.js и TypeScript, предоставляет HTTP API и WebSocket-соединения. Данные приложения хранятся в SQLite; отдельные Web3-сценарии взаимодействуют с блокчейном Polygon." },
    { title: "Авторизация и платежи", text: "Профиль и способы входа отделены от основного финансового кошелька. Для финансовых действий владение кошельком должно подтверждаться криптографической подписью. Платежные сценарии и комиссии зависят от конкретного продукта и отображаются пользователю до подтверждения операции." },
    { title: "Внешние информационные источники", text: "Портал использует внешние источники для новостей, погоды, валютных курсов, картографических и поисковых данных. Доступность внешнего провайдера и корректность отображения в браузере проверяются отдельно; наличие интеграции само по себе не означает гарантию бесперебойной работы." },
    { title: "Качество, безопасность и SEO", items: ["Изменения проверяются на уровне затронутых компонентов, API и зависимых сценариев.", "Перед публикацией выполняются проверки TypeScript и production-сборка.", "Публичные страницы проходят обязательную SEO-проверку: уникальные метаданные, H1, canonical, Open Graph/Twitter, корректные языковые альтернативы, Schema.org по фактическому содержимому, внутренние ссылки и sitemap.", "В sitemap включаются только проверенные канонические публичные страницы; личные и служебные разделы не должны индексироваться.", "Секреты, приватные адреса инфраструктуры, ключи, внутренние настройки и данные пользователей не публикуются в этой карте."] }
  ] : [
    { title: "What is HiMeet", text: "HiMeet is an international digital Web3 ecosystem with the interactive HiMeet World portal, bringing together social networking, communications, communities, commerce, digital assets and local information services." },
    { title: "User-facing products", items: ["Profiles, posts, social feed and people discovery.", "Messenger, message translation, voice and video calls.", "Communities, subscriptions and creator tools.", "Classifieds, goods, digital products and a services marketplace.", "Dating and finding friends.", "Chess, games, tournaments and puzzles.", "Crypto Community, NFT Studio and the TCH ecosystem.", "HiMeet World: news, weather, currency information, navigator and local discovery."] },
    { title: "Application architecture", text: "The web client uses Next.js, React and TypeScript. The server runs on Node.js and TypeScript and provides HTTP APIs and WebSocket connections. Application data is stored in SQLite; selected Web3 flows interact with the Polygon blockchain." },
    { title: "Sign-in and payments", text: "A user profile and its sign-in methods are distinct from its primary financial wallet. Ownership of a wallet used for financial actions must be verified with a cryptographic signature. Payment rules and fees depend on the product and are presented before a user confirms an operation." },
    { title: "External information sources", text: "The portal integrates external sources for news, weather, exchange rates, mapping and search. Provider availability and browser rendering are tested separately; an integration alone is not a guarantee of uninterrupted service." },
    { title: "Quality, security and SEO", items: ["Changes are checked across affected components, APIs and dependent user flows.", "TypeScript checks and a production build are required before release.", "Public pages follow a mandatory SEO checklist: unique metadata, one H1, canonical, Open Graph/Twitter, valid language alternatives, content-accurate Schema.org, internal links and sitemap.", "Only verified canonical public pages belong in the sitemap; private and operational areas must not be indexed.", "Secrets, private infrastructure addresses, keys, internal configuration and user data are intentionally excluded from this public overview."] }
  ];

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8">
      <nav aria-label="Breadcrumb" className="text-sm opacity-75">
        <Link href={BASE + "/"} className="underline">HiMeet</Link>
        <span aria-hidden="true"> / </span>
        <span>{ru ? "Техническая карта" : "Technical overview"}</span>
      </nav>
      <header className="space-y-3">
        <h1 className="text-3xl font-extrabold tracking-tight">{ru ? "Техническая карта HiMeet" : "HiMeet technical overview"}</h1>
        <p className="max-w-3xl text-base leading-7 opacity-85">{ru ? "Публичное описание продуктов, архитектурных принципов и стандартов качества HiMeet. Это обзор для пользователей и партнёров, а не публикация внутренних эксплуатационных данных." : "A public overview of HiMeet products, architectural principles and quality standards. This is intended for users and partners, not a disclosure of internal operational details."}</p>
        <p className="text-xs opacity-60">{ru ? "Обновлено: 23 декабря 2026 года" : "Updated: 23 December 2026"}</p>
      </header>
      <div className="flex flex-wrap gap-3 text-sm">
        <Link className="btn btn-ghost" href={BASE + "/whitepaper/"}>{ru ? "Белая книга" : "Whitepaper"}</Link>
        <Link className="btn btn-ghost" href={BASE + "/roadmap/"}>{ru ? "Дорожная карта" : "Roadmap"}</Link>
        <Link className="btn btn-ghost" href={BASE + "/"}>{ru ? "HiMeet World" : "HiMeet World"}</Link>
      </div>
      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.title} className="rounded-2xl border border-black/10 bg-white/5 p-4 sm:p-6">
            <h2 className="mb-3 text-xl font-bold">{section.title}</h2>
            {"text" in section && <p className="text-sm leading-7 opacity-90">{section.text}</p>}
            {"items" in section && <ul className="list-disc space-y-2 ps-5 text-sm leading-6 opacity-90">{section.items.map((item) => <li key={item}>{item}</li>)}</ul>}
          </section>
        ))}
      </div>
      <footer className="border-t border-black/10 pt-4 text-xs leading-5 opacity-65">
        {ru ? "Статус отдельных функций может меняться по мере разработки. Данная страница описывает общую архитектуру и продуктовые направления, но не обещает доступность каждой функции во всех регионах и сценариях." : "Feature availability may change as development progresses. This page describes the overall architecture and product areas; it does not promise that every feature is available in every region or scenario."}
      </footer>
    </main>
  );
}
