// Тексты страницы /creator-guide/ (RU/EN); английский идёт в мета-теги и JSON-LD.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "creator-guide",
  crumb: "Как создать сообщество",
  ctaHref: "/communities/new/",
  cta: "Создать сообщество",
  title: "Как создать сообщество на HiMeet и зарабатывать на подписках и товарах",
  intro: "Короткая инструкция для владельцев каналов и авторов: от создания сообщества до первых платных участников и продаж. Доход не гарантируется и зависит от вашей аудитории.",
  seoTitle: "Как создать платное сообщество и зарабатывать: инструкция для авторов | HiMeet",
  seoDesc: "Пошаговая инструкция: создайте сообщество на HiMeet, задайте подписку в рублях или USDC, добавьте товары и услуги, пригласите аудиторию. Тарифы Start и Pro.",
  blocks: [
    ["Шаг 1. Создайте сообщество", [
      "Войдите на сайт и откройте «Создать сообщество». Укажите название, описание и тему, чтобы людям было понятно, о чём ваш клуб.",
      "Выберите формат доступа: бесплатный, платный по подписке или с пробным периодом.",
    ]],
    ["Шаг 2. Назначьте цену", [
      "Подписка в рублях (от 50 до 100 000) или в USDC (от 1 до 1000 за период). Часть материалов можно оставить открытой, чтобы новые люди видели, что внутри.",
      "Тариф создателя: Start (комиссия 10%) или Pro (комиссия 3%). Первые 50 создателей получают 3 месяца бесплатно, остальные 14 дней.",
    ]],
    ["Шаг 3. Добавьте товары и услуги", [
      "В сообществе можно продавать PDF-файлы и услуги. Покупатель оплачивает заказ без регистрации и получает ссылку на файл. С продаж комиссия платформы 20%, доля продавца 80%, выплаты сейчас делаются вручную.",
    ]],
    ["Шаг 4. Пригласите аудиторию", [
      "Отправьте ссылку на сообщество подписчикам вашего канала и в ваших чатах. Чат переводит сообщения, поэтому участники из других стран тоже смогут общаться.",
      "Публикуйте регулярно: посты, вопросы и разборы удерживают людей в клубе лучше, чем разовая акция.",
    ]],
  ],
  featuresH: "Что получает создатель",
  features: [
    ["Подписки в рублях или USDC", "Вы сами задаёте цену и пробный период."],
    ["Магазин внутри сообщества", "PDF-файлы и услуги рядом с вашей аудиторией."],
    ["Чат с переводом", "Участники общаются на своих языках."],
    ["Низкая комиссия на Pro", "3% с подписок на тарифе Pro."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Сколько можно заработать?", "Это зависит от вашей аудитории, темы и материалов. Дохода мы не гарантируем."],
    ["Сколько стоит начать?", "Создать сообщество бесплатно. При приёме платежей действуют тарифы Start (10%) и Pro (3%), первые 50 создателей получают 3 месяца бесплатно, остальные 14 дней."],
    ["Нужен ли кошелёк?", "Для подписок в рублях нет. Для USDC и подачи объявлений нужен подключённый кошелёк."],
    ["Могу ли я перенести аудиторию с другого канала?", "Да. Отправьте ссылку на сообщество подписчикам вашего канала."],
  ],
};

export const EN: SeoText = {
  slug: "creator-guide",
  crumb: "How to create a community",
  ctaHref: "/communities/new/",
  cta: "Create a community",
  title: "How to create a community on HiMeet and earn from subscriptions and products",
  intro: "A short guide for channel owners and authors: from creating a community to your first paying members and sales. Income is not guaranteed and depends on your audience.",
  seoTitle: "How to Create a Paid Community and Earn: A Guide for Creators | HiMeet",
  seoDesc: "Step by step: create a community on HiMeet, set a subscription in rubles or USDC, add products and services, invite your audience. Plans Start and Pro.",
  blocks: [
    ["Step 1. Create the community", [
      "Sign in and open Create a community. Add a name, description and topic so people understand what your club is about.",
      "Choose the access type: free, paid by subscription or with a free trial.",
    ]],
    ["Step 2. Set the price", [
      "A subscription in rubles (50 to 100,000) or USDC (1 to 1000 per period). You can keep part of the content open so new people see what is inside.",
      "Creator plan: Start (10% fee) or Pro (3% fee). The first 50 creators get 3 months free, everyone else 14 days.",
    ]],
    ["Step 3. Add products and services", [
      "You can sell PDF files and services in your community. Buyers pay without registering and get a link to the file. The platform fee on sales is 20%, the seller gets 80%, and payouts are currently made manually.",
    ]],
    ["Step 4. Invite your audience", [
      "Send the community link to your channel subscribers and your chats. The chat translates messages, so members from other countries can talk too.",
      "Post regularly: posts, questions and reviews keep people in the club better than a one-off promotion.",
    ]],
  ],
  featuresH: "What creators get",
  features: [
    ["Subscriptions in rubles or USDC", "You set the price and the free trial."],
    ["A shop inside the community", "PDF files and services next to your audience."],
    ["Translated chat", "Members talk in their own languages."],
    ["Low fee on Pro", "3% on subscriptions with the Pro plan."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["How much can I earn?", "It depends on your audience, topic and materials. We do not guarantee income."],
    ["How much does it cost to start?", "Creating a community is free. To accept payments, plans Start (10%) and Pro (3%) apply; the first 50 creators get 3 months free, others 14 days."],
    ["Do I need a wallet?", "Not for subscriptions in rubles. A connected wallet is needed for USDC and for posting classified ads."],
    ["Can I move my audience from another channel?", "Yes. Send the community link to your channel subscribers."],
  ],
};
