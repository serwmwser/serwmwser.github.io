"use client";
import { useApp } from "@/lib/ctx";

type Stage = { when: string; title: string; items: string[]; done?: boolean };

const RU: Stage[] = [
  { when: "Основа · 2026", title: "Международная экосистема HiMeet", done: true, items: [
    "Единая платформа HiMeet: профили, лента, поиск и международные коммуникации",
    "Мессенджер и голосовые/видеозвонки между профилями",
    "Многоязычная основа интерфейса и инструменты перевода общения",
    "Сообщества: каталог, страницы сообществ, создание и платные планы",
    "Объявления, знакомства и социальные функции",
    "Сервисы и marketplace: предложения, заказы, общение и поддерживаемые USDC-платежи через Polygon escrow",
    "Шахматы, игры и турниры как одно из направлений экосистемы",
    "NFT Studio, Crypto Community и токен TCH с отдельными правилами и документацией"
  ] },
  { when: "HiMeet World · 2026", title: "Мировой портал и локальная информация", items: [
    "Главная страница HiMeet World с единым доступом к сервисам экосистемы",
    "Мировые и локальные новости с ограничением ленты максимум десятью материалами",
    "Погода по сохранённому местоположению",
    "Определение местоположения через разрешение GPS или приблизительно по IP; управление местоположением в настройках",
    "Подготовленные рекламные места на главной странице",
    "Локальный навигатор: базовая карта, поиск категорий мест и переход к построению маршрута — отдельная страница интегрирована; проверка доступности публикации продолжается"
  ] },
  { when: "I кв. 2027", title: "Завершение и связность сервисов", items: [
    "Довести страницу навигатора: проверить возврат в HiMeet, мобильную и настольную версии и сценарии разрешения геолокации",
    "Связать новости, локальные места и страницы HiMeet с социальными обсуждениями и сообществами",
    "Улучшить поиск людей, публикаций, объявлений, услуг и информации из HiMeet World",
    "Завершить мобильную адаптацию ключевых страниц и единые переходы между разделами",
    "Добавить административное управление рекламными кампаниями, размещениями и сроками показов",
    "Улучшить инструменты жалоб, модерации и защиты пользователей"
  ] },
  { when: "II кв. 2027", title: "Коммерция и инструменты создателей", items: [
    "Развивать marketplace услуг: статусы заказов, архив, вложения, споры и надёжная синхронизация платежей",
    "Развивать сообщества: аналитика владельцев, партнёрские тарифы и управление подписками",
    "Расширять рекламные форматы и инструменты для рекламодателей",
    "Развивать цифровые товары, NFT Studio и витрины авторов",
    "Улучшать международные платежные сценарии RUB и USDC там, где они поддерживаются",
    "Расширять языки интерфейса и качество перевода"
  ] },
  { when: "III кв. 2027", title: "Масштабирование и Web3", items: [
    "Расширять Crypto Community и инструменты взаимодействия участников",
    "Развивать полезные сценарии TCH строго в рамках опубликованной токеномики и отдельной белой книги",
    "Проводить независимые проверки безопасности критичных смарт-контрактов по мере готовности и финансирования",
    "Улучшать международную инфраструктуру, производительность, мониторинг и устойчивость сервисов",
    "Развивать партнёрства и интеграции с внешними сервисами"
  ] },
  { when: "Далее · по готовности", title: "Открытая международная платформа", items: [
    "Новые локальные информационные сервисы и полезные городские данные",
    "Расширение географии навигации и локальных предложений",
    "Новые инструменты для сообществ, авторов, продавцов и рекламодателей",
    "Новые интеграции Web3 и цифровых активов после технической, юридической и безопасностной оценки",
    "Масштабирование по фактическому спросу и результатам тестирования"
  ] }
];

const EN: Stage[] = [
  { when: "Foundation · 2026", title: "The HiMeet international ecosystem", done: true, items: [
    "One HiMeet platform: profiles, feed, search and international communication",
    "Messenger and voice/video calls between profiles",
    "Multilingual interface foundation and translation tools for communication",
    "Communities: directory, community pages, creation and paid plans",
    "Classifieds, dating and social features",
    "Services marketplace: offers, orders, messaging and supported Polygon USDC escrow payments",
    "Chess, games and tournaments as one area of the wider ecosystem",
    "NFT Studio, Crypto Community and TCH token with separate rules and documentation"
  ] },
  { when: "HiMeet World · 2026", title: "Global portal and local information", done: true, items: [
    "HiMeet World home page as a unified entry point to ecosystem services",
    "Global and local news feed limited to a maximum of ten items",
    "Weather based on the saved location",
    "Location through browser GPS permission or approximate IP lookup, with location settings",
    "Prepared advertising placements on the home page",
    "Local Navigator: basic map, nearby category search and route links — the dedicated page is integrated; publication availability is still being verified"
  ] },
  { when: "Q1 2027", title: "Service completion and connected journeys", items: [
    "Complete Navigator verification: return to HiMeet, mobile and desktop layouts, and location-permission flows",
    "Connect news, nearby places and HiMeet pages with social discussions and communities",
    "Improve search across people, posts, classifieds, services and HiMeet World information",
    "Finish mobile adaptation of key pages and consistent navigation between sections",
    "Add admin tools for advertising campaigns, placements and scheduling",
    "Improve reporting, moderation and user-protection tools"
  ] },
  { when: "Q2 2027", title: "Commerce and creator tools", items: [
    "Develop the services marketplace: order states, archive, attachments, disputes and reliable payment synchronization",
    "Develop communities: owner analytics, partner plans and subscription management",
    "Expand advertising formats and advertiser tools",
    "Develop digital goods, NFT Studio and creator showcases",
    "Improve international RUB and USDC payment journeys where supported",
    "Expand interface languages and translation quality"
  ] },
  { when: "Q3 2027", title: "Scaling and Web3", items: [
    "Expand Crypto Community and member interaction tools",
    "Develop useful TCH scenarios strictly within the published tokenomics and separate whitepaper",
    "Commission independent security reviews of critical smart contracts as readiness and funding allow",
    "Improve international infrastructure, performance, monitoring and service resilience",
    "Develop partnerships and integrations with external services"
  ] },
  { when: "Beyond · readiness-based", title: "An open international platform", items: [
    "Additional local information services and useful city data",
    "Expand navigation coverage and local offers",
    "New tools for communities, creators, sellers and advertisers",
    "New Web3 and digital-asset integrations after technical, legal and security review",
    "Scale according to real demand and testing results"
  ] }
];

/** HiMeet World ecosystem roadmap. Dates are indicative and delivery is readiness-based. */
export default function Roadmap({ open }: { open?: boolean } = {}) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const stages = ru ? RU : EN;
  return (
    <details className="card group" open={open}>
      <summary className="cursor-pointer list-none flex items-center justify-between text-lg font-bold">
        <span>🗺 {ru ? "Дорожная карта" : "Roadmap"}</span>
        <span className="opacity-50 transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <figure className="mt-4 overflow-hidden rounded-2xl border border-sky-200/70 bg-sky-50 shadow-sm">
        <img src={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/himeet-world-ecosystem.svg"} alt={ru ? "Визуальная концепция экосистемы HiMeet World" : "HiMeet World ecosystem visual overview"} width="1440" height="820" loading="lazy" decoding="async" className="block h-auto w-full" />
        <figcaption className="px-3 py-2 text-center text-xs font-medium text-sky-950">{ru ? "HiMeet — международная цифровая Web3-экосистема с интерактивным мировым порталом HiMeet World." : "HiMeet — an international digital Web3 ecosystem with the interactive global portal HiMeet World."}</figcaption>
      </figure>
      <p className="mt-2 text-xs opacity-70">
        {ru ? "Сроки ориентировочные: этап выходит, когда готов и проверен." : "Dates are approximate: a stage ships when it is ready and tested."}
      </p>
      <ol className="mt-3 space-y-3">
        {stages.map((s) => (
          <li key={s.when} className="rounded-xl border border-black/10 dark:border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm">{s.done ? "✅ " : ""}{s.title}</span>
              <span className="chip text-xs shrink-0">{s.when}</span>
            </div>
            <ul className="text-sm space-y-1 opacity-90">
              {s.items.map((x) => <li key={x} className="flex gap-2"><span aria-hidden>{s.done ? "✔" : "•"}</span><span>{x}</span></li>)}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs opacity-60">
        {ru
          ? "Это план, а не обещание сроков или дохода. Токены и NFT могут потерять стоимость. Ставки связаны с риском проигрыша: играйте только на те деньги, которые не жалко потерять."
          : "This is a plan, not a promise of dates or income. Tokens and NFTs can lose value. Stakes carry the risk of losing: play only with money you can afford to lose."}
      </p>
    </details>
  );
}
