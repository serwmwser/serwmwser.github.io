// Тексты страницы /paid-communities/ (RU/EN); английский идёт в мета-теги и JSON-LD.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "paid-communities",
  crumb: "Платные сообщества",
  ctaHref: "/communities/new/",
  cta: "Создать сообщество",
  title: "Платные сообщества и закрытые клубы: создайте своё и принимайте оплату участников",
  intro: "Соберите аудиторию в сообществе с подпиской: назначьте цену в рублях или в USDC, дайте пробный период и общайтесь с участниками в чате с автопереводом.",
  seoTitle: "Платные сообщества и закрытые клубы по подписке: создать на HiMeet",
  seoDesc: "Создайте платное сообщество: подписка в рублях или USDC, пробный период, чат с переводом для участников из разных стран. Тарифы создателя Start и Pro.",
  blocks: [
    ["Как работает платное сообщество", [
      "Вы создаёте сообщество, пишете описание и выбираете формат доступа: бесплатный, платный по подписке или с пробным периодом.",
      "Цена подписки задаётся вами: от 50 до 100 000 рублей или от 1 до 1000 USDC за период. Участники оплачивают доступ и попадают в закрытые разделы.",
    ]],
    ["Для кого это подходит", [
      "Для авторов, преподавателей, тренеров, языковых клубов и владельцев тематических каналов, которые хотят собрать аудиторию в одном месте и сами решать, что оставить открытым, а что закрыть подпиской.",
      "Результат зависит от вашей аудитории и контента: доход не гарантируется.",
    ]],
    ["Общение без языкового барьера", [
      "Участники из разных стран пишут на своём языке: чат переводит сообщения, поэтому сообщество не ограничено одним языком.",
    ]],
  ],
  featuresH: "Что есть у создателя сообщества",
  features: [
    ["Подписка в рублях или USDC", "Выберите валюту и цену. Можно оставить часть сообщества бесплатной."],
    ["Пробный период", "Дайте новым участникам попробовать закрытые разделы до первой оплаты."],
    ["Тарифы создателя", "Start с комиссией 10% и Pro с комиссией 3%. Первые 50 создателей получают 3 месяца бесплатно, остальные 14 дней."],
    ["Чат с переводом", "Сообщения участников переводятся на язык читателя прямо в диалоге."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Сколько стоит создать сообщество?", "Создать сообщество можно бесплатно. Для приёма платежей действуют тарифы создателя Start (комиссия 10%) и Pro (комиссия 3%), у первых 50 создателей первые 3 месяца бесплатны, у остальных 14 дней."],
    ["В какой валюте принимать оплату?", "В рублях (от 50 до 100 000) или в USDC (от 1 до 1000 за период)."],
    ["Можно ли дать пробный период?", "Да. Для платного сообщества можно включить пробный период."],
    ["Нужен ли крипто-кошелёк?", "Для оплаты в рублях нет. Войти можно по почте или через Google."],
    ["Гарантируете ли вы доход?", "Нет. Доход зависит от вашей аудитории, темы и качества материалов."],
  ],
};

export const EN: SeoText = {
  slug: "paid-communities",
  crumb: "Paid communities",
  ctaHref: "/communities/new/",
  cta: "Create a community",
  title: "Paid communities and private clubs: build your own and accept member payments",
  intro: "Gather your audience in a subscription community: set a price in rubles or USDC, offer a free trial and talk to members in a chat with built-in translation.",
  seoTitle: "Paid Communities and Private Membership Clubs: Create One on HiMeet",
  seoDesc: "Create a paid community: subscriptions in rubles or USDC, free trial, translated chat for members from different countries. Creator plans Start and Pro.",
  blocks: [
    ["How a paid community works", [
      "You create a community, write a description and choose the access type: free, paid by subscription or with a free trial.",
      "You set the subscription price yourself: from 50 to 100,000 rubles or from 1 to 1000 USDC per period. Members pay for access and get into the private sections.",
    ]],
    ["Who it is for", [
      "Authors, teachers, coaches, language clubs and owners of niche channels who want to gather an audience in one place and decide what stays open and what goes behind a subscription.",
      "Results depend on your audience and content: income is not guaranteed.",
    ]],
    ["Talk without a language barrier", [
      "Members from different countries write in their own language: the chat translates messages, so your community is not limited to a single language.",
    ]],
  ],
  featuresH: "What community creators get",
  features: [
    ["Subscriptions in rubles or USDC", "Pick the currency and price. You can keep part of the community free."],
    ["Free trial", "Let new members try the private sections before the first payment."],
    ["Creator plans", "Start with a 10% fee and Pro with a 3% fee. The first 50 creators get 3 months free, everyone else 14 days."],
    ["Translated chat", "Members' messages are translated into the reader's language right in the conversation."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["How much does it cost to create a community?", "Creating a community is free. To accept payments, creator plans apply: Start (10% fee) and Pro (3% fee); the first 50 creators get the first 3 months free, others 14 days."],
    ["Which currency can I accept?", "Rubles (50 to 100,000) or USDC (1 to 1000 per period)."],
    ["Can I offer a free trial?", "Yes. You can enable a free trial for a paid community."],
    ["Do I need a crypto wallet?", "Not for payments in rubles. You can sign in with email or Google."],
    ["Do you guarantee income?", "No. Income depends on your audience, topic and the quality of your materials."],
  ],
};
