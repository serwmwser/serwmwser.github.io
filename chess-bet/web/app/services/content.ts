// Тексты хаба биржи услуг /services/ (RU/EN): H1, интро, FAQ для страницы и JSON-LD.
// Категорийные лендинги /services/<slug>/ берут свои тексты из lib/seoLandingsServices.ts.
export type ServicesHubText = {
  crumb: string;
  seoTitle: string;
  seoDesc: string;
  h1: string;
  intro: string;
  whyH: string;
  why: string[];
  faqH: string;
  faq: [string, string][];
};

export const RU: ServicesHubText = {
  crumb: "Биржа услуг",
  seoTitle: "Биржа онлайн-услуг и фриланса с оплатой USDC — найти исполнителя | HiMeet",
  seoDesc: "Найдите исполнителя или опубликуйте услугу на международной бирже HiMeet: дизайн, разработка, тексты и переводы, маркетинг, видео, консультации и обучение. Заказы и задания, оплата USDC в сети Polygon, защита оплаты смарт-контрактом escrow.",
  h1: "Биржа онлайн-услуг: найти исполнителя или разместить услугу",
  intro: "Международная биржа услуг и заданий HiMeet. Найдите фрилансера по категории или опубликуйте своё предложение: заказчик и исполнитель работают напрямую, а оплата USDC в сети Polygon защищена смарт-контрактом escrow. Комиссия платформы — 10% от суммы заказа и взимается с покупателя.",
  whyH: "Как работает биржа услуг",
  why: [
    "Для заказчика: выберите категорию, найдите подходящее предложение или опубликуйте задание с бюджетом и сроком. Исполнители присылают отклики, вы выбираете лучшего и оплачиваете заказ через escrow.",
    "Для исполнителя: разместите услугу с описанием, ценой, сроком и портфолио. Публикация бесплатная; деньги поступают после сдачи работы и подтверждения заказчиком.",
    "Поиск работает по заголовку и описанию, поэтому найти можно любой запрос — от логотипа и сайта до перевода, монтажа видео или консультации юриста. Если подходящего предложения ещё нет, опубликуйте задание: его увидят исполнители HiMeet.",
    "Спорные ситуации разбираются через арбитраж escrow: если работа не сдана в срок или результат не соответствует описанию, заказчик может открыть спор. Переписка, файлы и ссылки на результат хранятся внутри заказа.",
  ],
  faqH: "Частые вопросы о бирже услуг",
  faq: [
    ["Сколько стоит разместить услугу или задание?", "Публикация услуг и заданий на бирже бесплатная. Комиссия платформы — 10% от суммы заказа, она взимается с покупателя при оплате в escrow и не уменьшает выплату исполнителю."],
    ["Какие категории услуг есть?", "Дизайн, разработка, тексты и переводы, маркетинг, видео и аудио, консультации, обучение, администрирование и другое. Можно разместить услугу или задание в любой подходящей категории."],
    ["Как оплатить заказ?", "Заказчик переводит сумму заказа плюс комиссию в USDC в сети Polygon на смарт-контракт escrow. До подтверждения работы средства заблокированы в контракте; при согласии заказчика исполнитель получает оплату."],
    ["Когда исполнитель получает деньги?", "После сдачи работы и подтверждения заказчиком либо по решению арбитража escrow. Если исполнитель не сдал работу в срок, заказчик может запросить возврат."],
    ["Можно ли заказать услугу из другой страны?", "Да. Биржа международная: категории и описания доступны на разных языках, а встроенный переводчик помогает общаться с заказчиком и исполнителем."],
    ["Что если работа не соответствует описанию?", "Откройте заказ, проверьте присланные материалы и, если результат не соответствует условиям, нажмите «Открыть спор». Арбитраж изучит переписку и сдачу работы и примет решение по escrow."],
    ["Нужно ли подключать кошелёк?", "Для размещения услуг и заданий, откликов и общения достаточно войти в HiMeet. Кошелёк в сети Polygon нужен, чтобы оплатить заказ или получить выплату через escrow."],
    ["Можно ли найти исполнителя под любой запрос?", "Введите запрос в поиск по бирже. Если подходящей услуги пока нет, опубликуйте задание — оно появится в каталоге, и исполнители смогут откликнуться."],
  ],
};

export const EN: ServicesHubText = {
  crumb: "Services marketplace",
  seoTitle: "Online Services & Freelance Marketplace with USDC Escrow | HiMeet",
  seoDesc: "Hire a freelancer or offer your services on HiMeet: design, development, writing and translation, marketing, video and audio, consulting and tutoring. Services and tasks with USDC payments on Polygon and smart-contract escrow protection.",
  h1: "Online services marketplace: hire a freelancer or offer your services",
  intro: "HiMeet is an international services and tasks marketplace. Find a freelancer by category or publish your own offer: buyers and providers work directly, and the USDC payment on Polygon is protected by a smart-contract escrow. The platform fee is 10% of the order amount and is paid by the buyer.",
  whyH: "How the services marketplace works",
  why: [
    "For buyers: choose a category, find a suitable offer or post a task with a budget and deadline. Providers send offers, you pick the best one and pay for the order through escrow.",
    "For providers: list a service with a description, price, deadline and portfolio. Publishing is free; you receive the money after delivering the work and getting the buyer's approval.",
    "Search works on titles and descriptions, so any request can be found — from a logo or website to translation, video editing or legal advice. If no suitable offer exists yet, post a task and HiMeet providers will see it.",
    "Disputes are handled by escrow arbitration: if the work is late or does not match the description, the buyer can open a dispute. Messages, files and result links stay inside the order.",
  ],
  faqH: "Services marketplace FAQ",
  faq: [
    ["Does it cost anything to list a service or task?", "Listing services and tasks is free. The platform fee is 10% of the order amount, charged to the buyer at escrow payment, so it does not reduce the provider's payout."],
    ["Which service categories are available?", "Design, development, writing and translation, marketing, video and audio, consulting, tutoring, administration and other. You can list a service or task in any suitable category."],
    ["How do I pay for an order?", "The buyer sends the order amount plus the fee in USDC on Polygon to the escrow smart contract. Funds stay locked in the contract until the work is confirmed; when the buyer approves, the provider is paid."],
    ["When does the provider get paid?", "After delivering the work and getting the buyer's confirmation, or by escrow arbitration decision. If the provider misses the deadline, the buyer can request a refund."],
    ["Can I order a service from another country?", "Yes. The marketplace is international: categories and descriptions are available in multiple languages, and the built-in translator helps buyers and providers communicate."],
    ["What if the work does not match the description?", "Open the order, check the submitted materials and, if the result does not meet the terms, press Open dispute. Arbitration reviews the messages and submission and decides on the escrow."],
    ["Do I need to connect a wallet?", "You can sign in to HiMeet to list services and tasks, send offers and chat. A Polygon wallet is needed to pay for an order or receive a payout through escrow."],
    ["Can I hire someone for any request?", "Enter your request in the marketplace search. If no suitable service exists yet, post a task — it appears in the catalogue and providers can respond."],
  ],
};

const SITE = "https://himeet.online";

/** CollectionPage + BreadcrumbList + FAQPage + SearchAction: любой запрос попадает в поиск биржи. */
export function servicesHubJsonLd(locale: "ru" | "en"): string {
  const t = locale === "ru" ? RU : EN;
  const path = locale === "ru" ? "/ru/services/" : "/services/";
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "CollectionPage", "@id": SITE + path + "#page", url: SITE + path, name: t.seoTitle, description: t.seoDesc, inLanguage: [locale], isPartOf: { "@id": SITE + "/#site" } },
      { "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "HiMeet", item: SITE + "/" },
        { "@type": "ListItem", position: 2, name: t.crumb, item: SITE + path },
      ] },
      { "@type": "FAQPage", mainEntity: t.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "WebSite", url: SITE + path, potentialAction: { "@type": "SearchAction", target: SITE + path + "?q={search_term_string}", "query-input": "required name=search_term_string" } },
    ],
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

