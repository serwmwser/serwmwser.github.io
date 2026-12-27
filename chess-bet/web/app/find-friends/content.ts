// Тексты страницы /find-friends/ (RU/EN); английский идёт в мета-теги и JSON-LD.
import type { SeoText } from "@/components/SeoPage";

export const RU: SeoText = {
  slug: "find-friends",
  crumb: "Найти друзей",
  ctaHref: "/u/?tab=people",
  cta: "Найти друзей",
  title: "Найти друзей онлайн бесплатно: по интересам, языку и странам",
  intro: "Ищете друзей онлайн? Укажите интересы и языки в профиле, выберите язык в разделе «Люди» и начните общаться. Чат переводит сообщения, голосовые звонки бесплатные.",
  seoTitle: "Найти друзей онлайн бесплатно — по интересам и языку | HiMeet",
  seoDesc: "Ищете друзей онлайн? Найдите друга по интересам и языку на HiMeet: выбирайте собеседников из разных стран, общайтесь в чате с переводом и звоните бесплатно.",
  blocks: [
    ["Как найти друзей онлайн: пошагово", [
      "Если вы ищете друзей онлайн или не знаете, как найти онлайн-друзей, начните с понятного профиля: фото, пара слов о себе, интересы и языки. Это помогает людям быстрее понять, о чём с вами говорить.",
      "Откройте раздел «Люди», выберите язык или введите начало ника, посмотрите профиль и нажмите «Написать». Если хотите знать, как найти друзей в интернете без бесконечной прокрутки, поиск собеседников по языку — самый быстрый старт.",
    ]],
    ["Найти друга по интересам", [
      "Дружба начинается с общей темы. Отметьте до восьми интересов — путешествия, музыка, кино, языки, шахматы, спорт — и расскажите о них в профиле.",
      "Так проще найти друзей по интересам: собеседник сразу видит, что у вас общего, и может предложить тему для первого сообщения.",
    ]],
    ["Найти друзей за границей", [
      "Если вы хотите найти друзей за границей, переехали в другую страну или учите язык, используйте фильтр языка в разделе «Люди». В профилях людей указаны языки и страна, поэтому легче выбрать, с кем познакомиться.",
      "Для языковой практики подойдут сообщества и раздел языкового обмена; для общения с носителями языка — чат с автоматическим переводом.",
    ]],
    ["Общение без языкового барьера", [
      "Пишите на своём языке: чат переводит сообщения, поэтому собеседнику не нужно знать ваш язык.",
      "Голосовые звонки внутри приложения бесплатные.",
    ]],
  ],
  featuresH: "Что есть в HiMeet",
  features: [
    ["Интересы в профиле", "Выберите до 8 интересов, чтобы людям было проще найти тему для разговора."],
    ["Поиск по языку и нику", "Отфильтруйте людей по языку или введите начало ника и найдите тех, с кем хотите общаться."],
    ["Чат с переводом", "Сообщения переводятся на язык читателя прямо в диалоге."],
    ["Бесплатные голосовые звонки", "Позвоните собеседнику прямо из приложения, когда удобно обоим."],
    ["Лента и сообщества", "Публикуйте посты и фото, подписывайтесь, комментируйте и находите группы по интересам."],
    ["Языковой обмен", "Найдите людей, которые учат ваш язык и говорят на языке, который учите вы."],
  ],
  faqH: "Вопросы и ответы",
  faq: [
    ["Как найти друзей онлайн?", "Заполните профиль, укажите интересы и языки, откройте раздел «Люди», выберите язык и напишите подходящему человеку. Для начала достаточно короткого приветствия."],
    ["Где найти друзей по интересам?", "Отметьте до восьми интересов в профиле и расскажите о своих увлечениях. В разделе «Люди» и в сообществах проще найти собеседников с общей темой."],
    ["Как найти друзей за границей?", "Выберите язык в разделе «Люди», смотрите языки и страну в профилях, используйте чат с переводом и сообщества по интересам."],
    ["Можно ли найти друзей в интернете без общего языка?", "Да. Пишите на своём языке: чат переводит сообщения, поэтому общий язык не обязателен."],
    ["Можно ли найти друга для языковой практики?", "Да. Выберите нужный язык в разделе «Люди» или загляните в раздел языкового обмена."],
    ["Это бесплатно?", "Да. Регистрация, чат и звонки бесплатны."],
    ["Нужен ли крипто-кошелёк?", "Нет. Войти можно по почте или через Google."],
  ],
};

export const EN: SeoText = {
  slug: "find-friends",
  crumb: "Find friends",
  ctaHref: "/u/?tab=people",
  cta: "Find friends",
  title: "Find Friends Online Free: by Interests, Language and Country",
  intro: "Looking for friends online? Add your interests and languages to your profile, choose a language in People and start talking. The chat translates messages and voice calls are free.",
  seoTitle: "Find Friends Online Free — Meet People by Interests | HiMeet",
  seoDesc: "Looking for friends online? Find a friend by interests and language on HiMeet. Chat with automatic translation and make free voice calls.",
  blocks: [
    ["How to find online friends, step by step", [
      "If you are looking for friends online or wondering how to find online friends, start with a clear profile: a photo, a few words about you, interests and the languages you speak. That gives people an easy way to start a conversation.",
      "Open the People tab, choose a language or type the start of a nickname, view the profile and press Message. If you want to find a friend online without endless scrolling, searching by language is the quickest start.",
    ]],
    ["Find friends by interests", [
      "Friendship starts with a shared topic. Pick up to eight interests, such as travel, music, movies, languages, chess or sport, and mention them in your profile.",
      "This makes it easier to find friends by interests: people see what you have in common and can suggest a first topic.",
    ]],
    ["Find friends abroad", [
      "If you want to find friends abroad, have moved to a new country or are learning a language, use the language filter in People. Profiles show languages and country, so it is easier to choose who to message.",
      "Join communities for language practice and use translated chat to write to people even when you do not share a language.",
    ]],
    ["Talk without a language barrier", [
      "Write in your own language: the chat translates messages, so your friend does not need to know it.",
      "Voice calls inside the app are free.",
    ]],
  ],
  featuresH: "What you get on HiMeet",
  features: [
    ["Interests on your profile", "Choose up to 8 interests so people can find a topic to talk about."],
    ["Search by language and nickname", "Filter people by language or type the start of a nickname and find someone to talk to."],
    ["Translated chat", "Messages are translated into the reader's language right in the conversation."],
    ["Free voice calls", "Call a friend in the app whenever it suits you both."],
    ["Feed and communities", "Share posts and photos, follow people, comment and find groups by interest."],
    ["Language exchange", "Meet people who are learning your language and speak the one you are learning."],
  ],
  faqH: "Questions and answers",
  faq: [
    ["How do I find online friends?", "Complete your profile, add interests and languages, open the People tab, choose a language and message someone who looks interesting. A short hello is enough to start."],
    ["Where can I find friends with similar interests?", "Pick up to eight interests in your profile and write about your hobbies. People and communities make it easier to find people who share a topic."],
    ["How can I find friends abroad?", "Choose a language in People, check the languages and country on profiles, and use translated chat and interest communities."],
    ["Can I find friends online without a shared language?", "Yes. Write in your own language: the chat translates messages, so a shared language is not required."],
    ["Can I find a language exchange partner?", "Yes. Choose the language you want in People or visit the language exchange section."],
    ["Is it free?", "Yes. Sign-up, chat and calls are free."],
    ["Do I need a crypto wallet?", "No. You can sign in with email or Google."],
  ],
};
