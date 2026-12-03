// Тексты страницы /free-classifieds/ (RU/EN); английский идёт в мета-теги и JSON-LD.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "free-classifieds",
  crumb: "Бесплатные объявления",
  ctaHref: "/ads/",
  cta: "Подать объявление",
  title: "Бесплатные объявления с автопереводом: продавайте и покупайте в разных странах",
  intro: "Первое объявление бесплатно. Покупатель из другой страны пишет вам на своём языке, а чат переводит сообщения, поэтому сделка не упирается в язык.",
  seoTitle: "Бесплатные объявления с переводом чата: продать и купить за границей | HiMeet",
  seoDesc: "Подайте первое объявление бесплатно. Чат переводит сообщения между продавцом и покупателем из разных стран. До 5 фото, срок 30 дней, продление за 1 USDC.",
  blocks: [
    ["Зачем объявления с переводом", [
      "Обычная доска объявлений ограничена одним языком и одним рынком. На HiMeet продавец и покупатель переписываются каждый на своём языке, а чат переводит сообщения.",
      "Так можно продавать вещи, сдавать жильё, предлагать услуги и подработку людям из других стран и городов.",
    ]],
    ["Сколько стоит размещение", [
      "Первое объявление бесплатно. За каждого приглашённого друга, который зарегистрировался и начал пользоваться сайтом, даётся ещё одно бесплатное.",
      "Дальше размещение платное: 1 USDC за объявление на 30 дней, продление 1 USDC, закрепление вверху списка 3 USDC на неделю. Оплата переводом USDC в сети Polygon из вашего кошелька.",
    ]],
    ["Как подать объявление", [
      "Войдите на сайт, выберите раздел, добавьте заголовок, описание, цену и до 5 фото. Объявление живёт 30 дней, продлить его можно за 7 дней до окончания.",
      "Чтобы подавать объявления и писать продавцам, нужно подключить кошелёк: подпись при входе бесплатна.",
    ]],
  ],
  featuresH: "Что есть в объявлениях HiMeet",
  features: [
    ["Первое объявление бесплатно", "Дополнительные бесплатные объявления даются за приглашённых друзей."],
    ["Чат с переводом", "Продавец и покупатель общаются каждый на своём языке."],
    ["Разделы по странам и городам", "Товары, аренда жилья и транспорта, вакансии, подработка и услуги."],
    ["До 5 фото и срок 30 дней", "Объявление можно продлить, а нужное закрепить вверху списка."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Размещение объявлений платное?", "Первое объявление бесплатно, дополнительные бесплатные даются за приглашённых друзей. Дальше 1 USDC за 30 дней."],
    ["Сколько стоит продление?", "Продление стоит 1 USDC и добавляет ещё 30 дней."],
    ["Как общаться с покупателем из другой страны?", "Пишите на своём языке: чат переводит сообщения."],
    ["Нужен ли кошелёк?", "Да, чтобы подавать объявления и писать продавцам, подключите кошелёк. Подпись при входе бесплатна."],
    ["Сколько фото можно добавить?", "До 5 фото в одно объявление."],
  ],
};

export const EN: SeoText = {
  slug: "free-classifieds",
  crumb: "Free classifieds",
  ctaHref: "/ads/",
  cta: "Post an ad",
  title: "Free classifieds with automatic translation: sell and buy across countries",
  intro: "Your first ad is free. A buyer from another country writes to you in their own language and the chat translates the messages, so the deal does not stall on language.",
  seoTitle: "Free Classifieds with Translated Chat: Sell and Buy Abroad | HiMeet",
  seoDesc: "Post your first ad for free. The chat translates messages between sellers and buyers from different countries. Up to 5 photos, 30 days, renewal for 1 USDC.",
  blocks: [
    ["Why classifieds with translation", [
      "A regular classifieds board is limited to one language and one market. On HiMeet the seller and the buyer each write in their own language and the chat translates the messages.",
      "That lets you sell items, rent out property, offer services and gigs to people in other countries and cities.",
    ]],
    ["How much posting costs", [
      "Your first ad is free. For every invited friend who signs up and starts using the site you get one more free ad.",
      "Beyond that posting is paid: 1 USDC per ad for 30 days, 1 USDC to renew, 3 USDC for a week of top placement. You pay by sending USDC on the Polygon network from your wallet.",
    ]],
    ["How to post an ad", [
      "Sign in, choose a category, add a title, description, price and up to 5 photos. An ad lives 30 days and can be renewed starting 7 days before it expires.",
      "To post ads and message sellers you need to connect a wallet: the signature at sign-in is free.",
    ]],
  ],
  featuresH: "What HiMeet classifieds offer",
  features: [
    ["First ad is free", "Extra free ads are given for invited friends."],
    ["Translated chat", "Seller and buyer talk, each in their own language."],
    ["Sections by country and city", "Items, property and vehicle rentals, jobs, gigs and services."],
    ["Up to 5 photos, 30 days", "Renew an ad, or pin an important one to the top of the list."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["Is posting paid?", "Your first ad is free and extra free ads come for invited friends. After that it is 1 USDC for 30 days."],
    ["How much does renewal cost?", "Renewal costs 1 USDC and adds another 30 days."],
    ["How do I talk to a buyer from another country?", "Write in your own language: the chat translates messages."],
    ["Do I need a wallet?", "Yes, to post ads and message sellers you connect a wallet. The signature at sign-in is free."],
    ["How many photos can I add?", "Up to 5 photos per ad."],
  ],
};
