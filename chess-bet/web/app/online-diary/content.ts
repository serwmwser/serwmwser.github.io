// Тексты публичного SEO-лендинга ежедневника /online-diary/ и /ru/online-diary/.
// Английский вариант идёт в мета-теги основной версии, русский — в версию /ru/.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "online-diary",
  crumb: "Ежедневник онлайн",
  title: "Ежедневник онлайн: планы, задачи, заметки и 12 сфер жизни",
  intro: "Ежедневник HiMeet — личное пространство для планов, заметок и управления 12 сферами жизни. Записывайте мысли, ставьте задачи и события на день, неделю или месяц, добавляйте наклейки, голосовые заметки, будильники и таймеры — всё в одном месте и под вашим аккаунтом.",
  seoTitle: "Ежедневник онлайн: планировщик дня, задачи, заметки и 12 сфер жизни | HiMeet",
  seoDesc: "Ведите ежедневник онлайн в HiMeet: заметки, задачи и события по дням, 12 сфер жизни, теги и поиск, наклейки, голосовые заметки, будильники, таймеры и напоминания с выбором мелодии. Личное пространство под вашим аккаунтом.",
  cta: "Открыть ежедневник",
  ctaHref: "/diary/",
  blocks: [
    ["Зачем нужен ежедневник онлайн", [
      "Ежедневник HiMeet заменяет бумажный блокнот, список дел и календарь: записи хранятся в аккаунте, доступны с телефона и компьютера и не теряются среди стикеров на мониторе.",
      "Каждая запись — это заметка, задача или событие. У неё есть сфера жизни, дата, срок выполнения, теги и при желании вложение: файл до 4 МБ или голосовая заметка, записанная прямо в браузере.",
      "Планировщик показывает день, неделю, месяц или общий список: утром видно, что сделать сегодня, вечером — что выполнено, а что перенесено.",
    ]],
    ["12 сфер жизни", [
      "Все записи распределяются по сферам: здоровье, спорт, медицина, путешествия, отдых, финансы, подарки, инвестиции, работа, хобби, праздники и прочее. Для каждой сферы — свои наклейки, поэтому записи легко различать визуально.",
      "Фильтр по сфере и поиск по записям помогают быстро найти нужное: например, все задачи по работе или идеи подарков к праздникам.",
    ]],
    ["Будильники, таймеры и напоминания", [
      "В ежедневнике есть будильники, таймеры и напоминания о событиях. Для сигнала можно выбрать мелодию, а на телефоне разрешить системные уведомления, чтобы не пропустить важное.",
      "Таймер удобно запускать для работы или тренировки, будильник — для подъёма и коротких перерывов, а напоминание о событии привязано к дате записи.",
    ]],
    ["Как начать вести ежедневник", [
      "Нажмите «Открыть ежедневник» и войдите в свой аккаунт HiMeet. Создайте первую запись: выберите тип, сферу, напишите название и текст, при желании добавьте срок, наклейку, теги или файл.",
      "Ежедневник — личное пространство: записи и вложения видит только их владелец.",
    ]],
  ],
  featuresH: "Что есть в ежедневнике HiMeet",
  features: [
    ["Заметки, задачи и события", "Три типа записей: мысль, дело со сроком и событие с датой и временем."],
    ["12 сфер жизни", "Здоровье, спорт, работа, финансы, путешествия и другие сферы со своими наклейками."],
    ["Планировщик", "Вид на день, неделю, месяц и список — с переходом к предыдущему и следующему периоду."],
    ["Наклейки и голосовые заметки", "Красочные наклейки для записей и сфер, запись голоса и файлы до 4 МБ."],
    ["Будильники и таймеры", "Несколько будильников и таймеров с выбором мелодии и уведомлениями."],
    ["Теги, поиск и активность", "Фильтры по сферам и тегам, поиск по записям и сводка: всего записей, открытых задач, выполненных и событий."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Ежедневник HiMeet бесплатный?", "Да, вести ежедневник можно в своём аккаунте HiMeet."],
    ["Где хранятся записи?", "Записи ежедневника привязаны к вашему аккаунту и доступны после входа. Вложения видит только владелец записи."],
    ["Можно ли пользоваться ежедневником с телефона?", "Да. Ежедневник открывается в мобильном браузере и в приложении HiMeet; на телефоне можно разрешить будильникам и напоминаниям показывать системные уведомления."],
    ["Чем задача отличается от события?", "У задачи есть срок выполнения, её можно отметить выполненной. Событие привязано к конкретной дате и времени, для него можно поставить напоминание."],
    ["Что такое 12 сфер жизни?", "Это категории записей: здоровье, спорт, медицина, путешествия, отдых, финансы, подарки, инвестиции, работа, хобби, праздники и прочее. Каждая сфера имеет свои наклейки."],
    ["Можно ли прикрепить файл или голосовую заметку?", "Да, к записи можно прикрепить файлы до 4 МБ и записать голосовую заметку прямо в браузере."],
  ],
};

export const EN: SeoText = {
  slug: "online-diary",
  crumb: "Online diary",
  title: "Online diary: plans, tasks, notes and 12 life spheres",
  intro: "HiMeet Diary is a personal space for plans, notes and 12 life spheres. Write down thoughts, set tasks and events for a day, week or month, add stickers, voice notes, alarms and timers — all in one place under your account.",
  seoTitle: "Online Diary and Day Planner: Tasks, Notes, 12 Life Spheres | HiMeet",
  seoDesc: "Keep an online diary in HiMeet: notes, tasks and events by day, 12 life spheres, tags and search, stickers, voice notes, alarms, timers and reminders with a melody of your choice. A private space under your account.",
  cta: "Open the diary",
  ctaHref: "/diary/",
  blocks: [
    ["Why keep an online diary", [
      "HiMeet Diary replaces a paper notebook, a to-do list and a calendar: entries live in your account, open on a phone and a computer, and never get lost among sticky notes.",
      "Every entry is a note, a task or an event. It has a life sphere, a date, a due date, tags and, optionally, an attachment: a file up to 4 MB or a voice note recorded right in the browser.",
      "The planner shows a day, week, month or the whole list: in the morning you see what to do today, in the evening — what is done and what was moved.",
    ]],
    ["12 life spheres", [
      "Entries are grouped by sphere: health, sport, medicine, travel, leisure, finance, gifts, investments, work, hobby, holidays and other. Each sphere has its own stickers, so entries are easy to tell apart visually.",
      "Filtering by sphere and searching entries help find things fast: all work tasks or gift ideas for the holidays.",
    ]],
    ["Alarms, timers and reminders", [
      "The diary includes alarms, timers and event reminders. Pick a melody for the signal and allow system notifications on your phone so you never miss what matters.",
      "Use a timer for work or a workout, an alarm to wake up or take a short break, and an event reminder tied to the entry date.",
    ]],
    ["How to start", [
      "Press “Open the diary” and sign in to your HiMeet account. Create your first entry: choose the type and sphere, add a title and text, and optionally a due date, a sticker, tags or a file.",
      "The diary is a private space: entries and attachments are visible only to their owner.",
    ]],
  ],
  featuresH: "What HiMeet Diary includes",
  features: [
    ["Notes, tasks and events", "Three entry types: a thought, a task with a due date and an event with date and time."],
    ["12 life spheres", "Health, sport, work, finance, travel and more, each with its own stickers."],
    ["Planner", "Day, week, month and list views with previous and next period navigation."],
    ["Stickers and voice notes", "Colourful stickers for entries and spheres, voice recording and files up to 4 MB."],
    ["Alarms and timers", "Multiple alarms and timers with a melody of your choice and notifications."],
    ["Tags, search and activity", "Filters by sphere and tag, search across entries and a summary: total entries, open tasks, completed tasks and events."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["Is HiMeet Diary free?", "Yes, you can keep your diary in your HiMeet account."],
    ["Where are entries stored?", "Diary entries are tied to your account and available after sign-in. Attachments are visible only to the owner of the entry."],
    ["Can I use the diary on my phone?", "Yes. The diary opens in a mobile browser and in the HiMeet app; on a phone you can let alarms and reminders show system notifications."],
    ["What is the difference between a task and an event?", "A task has a due date and can be marked as done. An event is tied to a specific date and time and can have a reminder."],
    ["What are the 12 life spheres?", "Entry categories: health, sport, medicine, travel, leisure, finance, gifts, investments, work, hobby, holidays and other. Each sphere has its own stickers."],
    ["Can I attach a file or a voice note?", "Yes, an entry can have files up to 4 MB and a voice note recorded right in the browser."],
  ],
};
