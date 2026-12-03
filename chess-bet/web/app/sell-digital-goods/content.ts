// Тексты страницы /sell-digital-goods/ (RU/EN); английский идёт в мета-теги и JSON-LD.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "sell-digital-goods",
  crumb: "Продажа цифровых товаров",
  ctaHref: "/communities/new/",
  cta: "Открыть магазин в сообществе",
  title: "Продажа цифровых товаров и услуг онлайн: PDF-книги, курсы, консультации",
  intro: "Разместите товар или услугу в своём сообществе: покупатель оплачивает заказ без регистрации и сразу получает файл. Платформа берёт 20%, 80% остаётся продавцу.",
  seoTitle: "Продажа цифровых товаров и услуг онлайн: PDF, консультации | HiMeet",
  seoDesc: "Продавайте PDF-книги, гайды и услуги в своём сообществе на HiMeet. Покупка без регистрации, скачивание файла после оплаты, комиссия платформы 20%.",
  blocks: [
    ["Что можно продавать", [
      "Цифровой товар: PDF-файл, например книгу, гайд, чек-лист или шаблон. После оплаты покупатель скачивает файл по ссылке на заказ.",
      "Услугу: консультацию, занятие, разбор работы или другую работу, которую вы выполняете для покупателя.",
    ]],
    ["Как проходит покупка", [
      "Покупателю не нужна регистрация: он указывает почту, выбирает способ оплаты, оплачивает заказ и получает ссылку на заказ, которая открывает файл.",
      "Если файл повреждён или не соответствует описанию, покупатель может написать в течение 7 дней, и товар заменят или вернут деньги. Условия описаны в публичной оферте.",
    ]],
    ["Комиссия и выплаты", [
      "С продаж товаров и услуг комиссия платформы составляет 20%, доля продавца 80%. Выплаты продавцам сейчас делаются вручную.",
      "Доход зависит от вашей аудитории и товара: гарантий нет.",
    ]],
  ],
  featuresH: "Что получает продавец",
  features: [
    ["Магазин внутри сообщества", "Товары лежат рядом с вашей аудиторией: участниками, постами и чатом."],
    ["Файлы и услуги", "Продавайте PDF-файлы или услуги в одном месте."],
    ["Покупка без регистрации", "Покупателю достаточно почты и оплаты, ссылка на заказ открывает файл."],
    ["Чат с переводом", "Покупатели из других стран могут задать вопрос на своём языке."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Какую комиссию берёт платформа?", "20% с продаж товаров и услуг, 80% получает продавец."],
    ["Что можно продавать?", "Цифровые товары (PDF-файлы) и услуги."],
    ["Нужна ли регистрация покупателю?", "Нет. Достаточно указать почту и оплатить заказ."],
    ["Как продавец получает деньги?", "Выплаты продавцам сейчас делаются вручную."],
    ["Гарантируете ли вы доход?", "Нет. Продажи зависят от вашей аудитории и товара."],
  ],
};

export const EN: SeoText = {
  slug: "sell-digital-goods",
  crumb: "Sell digital goods",
  ctaHref: "/communities/new/",
  cta: "Open a shop in your community",
  title: "Sell digital goods and services online: PDF books, guides, consultations",
  intro: "List a product or service in your community: buyers pay without registering and get the file right away. The platform keeps 20%, you keep 80%.",
  seoTitle: "Sell Digital Goods and Services Online: PDFs, Consultations | HiMeet",
  seoDesc: "Sell PDF books, guides and services in your own community on HiMeet. Buy without registration, download the file after payment, 20% platform fee.",
  blocks: [
    ["What you can sell", [
      "A digital product: a PDF file such as a book, guide, checklist or template. After payment the buyer downloads the file from the order link.",
      "A service: a consultation, a lesson, a review of someone's work or any other work you do for the buyer.",
    ]],
    ["How buying works", [
      "Buyers do not need to register: they enter an email, choose a payment method, pay for the order and receive an order link that opens the file.",
      "If the file is broken or does not match its description, the buyer can write within 7 days and the product will be replaced or refunded. The terms are in the public offer.",
    ]],
    ["Fees and payouts", [
      "On sales of products and services the platform fee is 20% and the seller's share is 80%. Seller payouts are currently made manually.",
      "Income depends on your audience and product: nothing is guaranteed.",
    ]],
  ],
  featuresH: "What sellers get",
  features: [
    ["A shop inside your community", "Products sit next to your audience: members, posts and chat."],
    ["Files and services", "Sell PDF files or services in one place."],
    ["Buying without registration", "Buyers only need an email and a payment; the order link opens the file."],
    ["Translated chat", "Buyers from other countries can ask a question in their own language."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["What fee does the platform take?", "20% on sales of products and services; the seller gets 80%."],
    ["What can I sell?", "Digital products (PDF files) and services."],
    ["Does the buyer need to register?", "No. An email and payment for the order are enough."],
    ["How does the seller get paid?", "Seller payouts are currently made manually."],
    ["Do you guarantee income?", "No. Sales depend on your audience and product."],
  ],
};
