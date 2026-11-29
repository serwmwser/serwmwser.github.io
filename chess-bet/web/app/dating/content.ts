// Тексты страницы знакомств /dating/ (RU/EN): заголовки, шаги, правила безопасности, вопросы и ответы (они же идут в JSON-LD).
export type DatingText = {
  crumb: string; title: string; intro: string; seoTitle: string; seoDesc: string;
  why: { h: string; p: string[] };
  stepsH: string; steps: [string, string][];
  safetyH: string; safety: string[];
  faqH: string; faq: [string, string][];
};

export const RU: DatingText = {
  crumb: "Знакомства",
  title: "Знакомства для всех",
  intro: "Знакомьтесь онлайн с людьми из своей страны и со всего мира. Создайте анкету, находите новых знакомых и потенциальных партнёров по возрасту и стране, ставьте лайки и общайтесь при взаимной симпатии. Раздел знакомств HiMeet предназначен только для взрослых 18+.",
  seoTitle: "Знакомства онлайн 18+: международный сайт знакомств | HiMeet",
  seoDesc: "Знакомьтесь онлайн с людьми из разных стран на HiMeet: анкеты, фильтры по возрасту и стране, лайки, совпадения и личные сообщения. Бесплатные знакомства, только для взрослых 18+.",
  why: {
    h: "Почему знакомства в Rook Club",
    p: [
      "Играть в шахматы не обязательно. HiMeet помогает начать знакомство онлайн: просматривайте анкеты, используйте фильтры по возрасту и стране, отмечайте понравившихся людей и находите совпадения. Шахматы — дополнительный способ провести время вместе, играть в них для знакомств необязательно.",
      "Знакомства встроены в сообщество Rook Club: у каждого участника есть профиль, уровень, значки и ежедневные задания, поэтому видно, что это живой человек, а не пустая анкета.",
    ],
  },
  stepsH: "Как это работает",
  steps: [
    ["Заполните анкету", "Загрузите до трёх своих фото, укажите пол, кого ищете, год рождения, страну и пару слов о себе."],
    ["Листайте ленту", "Фильтруйте по полу, возрасту, стране и уровню игрока. Закрытые аккаунты и заблокированные пользователи в ленте не показываются."],
    ["Ставьте лайки", "Если симпатия взаимна, вы увидите совпадение во вкладке «Совпадения» и сможете написать друг другу."],
    ["Общайтесь на сайте", "Пишите в личные сообщения и предлагайте сыграть бесплатную партию. Контакты в анкете публиковать нельзя."],
  ],
  safetyH: "Правила и безопасность",
  safety: [
    "Знакомства только для совершеннолетних: при создании анкеты нужно подтвердить, что вам есть 18 лет.",
    "Никогда не переводите деньги и не сообщайте данные кошелька, seed-фразу или коды малознакомым людям. Администрация никогда не просит их.",
    "Не переходите по ссылкам от собеседников и не уходите общаться в другие мессенджеры, пока не уверены в человеке.",
    "Используйте только свои фото. Чужие снимки, откровенный контент, оскорбления и реклама приводят к бану.",
    "Что-то не так? Нажмите «Пожаловаться» на анкете или заблокируйте пользователя в личных сообщениях. Жалобы рассматривает модерация.",
  ],
  faqH: "Частые вопросы",
  faq: [
    ["Знакомства платные?", "Нет. Создание анкеты, просмотр ленты, лайки и личные сообщения доступны бесплатно."],
    ["Можно ли знакомиться с людьми из других стран?", "Да. Используйте фильтр страны, чтобы находить участников из нужного региона или знакомиться с людьми по всему миру."],
    ["Нужно ли играть в шахматы?", "Нет. Шахматы не обязательны: раздел знакомств работает самостоятельно, а игра — лишь дополнительная возможность."],
    ["Кто видит мою анкету?", "Другие вошедшие пользователи сайта, подходящие под их фильтры. Возраст показывается числом, год рождения и адрес кошелька не раскрываются."],
    ["Сколько фото можно загрузить?", "До трёх. Их можно менять и удалять в любой момент во вкладке «Моя анкета»."],
    ["Можно ли указать Telegram или телефон?", "Нет. Ссылки и контакты в анкете запрещены, чтобы защитить участников от мошенников. Общайтесь в личных сообщениях сайта."],
    ["Как скрыть или удалить анкету?", "Во вкладке «Моя анкета» снимите галочку показа в ленте или нажмите «Удалить анкету»: анкета и ваши лайки будут удалены."],
    ["Что делать, если меня обманывают?", "Прекратите общение, нажмите «Пожаловаться» и заблокируйте пользователя. Не отправляйте деньги и данные кошелька."],
  ],
};

export const EN: DatingText = {
  crumb: "Dating",
  title: "Dating for everyone",
  intro: "Meet people online in your country and around the world. Create a dating profile, discover potential partners by age and country, send likes and chat when interest is mutual. HiMeet dating is for adults aged 18 and over.",
  seoTitle: "Online Dating & Meet People Worldwide 18+ | HiMeet",
  seoDesc: "Meet people worldwide with HiMeet online dating. Create a profile, filter by age and country, send likes and chat after a match. Free dating for adults 18+.",
  why: {
    h: "Why dating in Rook Club",
    p: [
      "You don't have to play chess. HiMeet helps you start online dating: browse profiles, filter by age and country, like people and discover mutual matches. Chess is an optional way to spend time together; you do not need to play to use dating.",
      "Dating is part of the Rook Club community: every member has a profile, a level, badges and daily quests, so you can tell a real person from an empty profile.",
    ],
  },
  stepsH: "How it works",
  steps: [
    ["Create your profile", "Upload up to three of your own photos, choose your gender, who you are looking for, birth year, country and a few words about you."],
    ["Browse the feed", "Filter by gender, age, country and player level. Hidden profiles and blocked users never appear in the feed."],
    ["Send likes", "If the feeling is mutual you will see a match in the Matches tab and can message each other."],
    ["Chat on the site", "Use private messages and invite each other to a free game. Contacts in profiles are not allowed."],
  ],
  safetyH: "Rules and safety",
  safety: [
    "Dating is for adults only: you must confirm you are 18 or older when creating a profile.",
    "Never send money or share wallet details, seed phrases or codes with people you barely know. The team never asks for them.",
    "Do not follow links from people you chat with, and do not move to other messengers until you trust the person.",
    "Use only your own photos. Stolen photos, explicit content, abuse and advertising lead to a ban.",
    "Something wrong? Press Report on a profile or block the user in messages. Reports are reviewed by moderators.",
  ],
  faqH: "FAQ",
  faq: [
    ["Is dating free?", "Yes. Creating a profile, browsing the feed, sending likes and private messaging are free."],
    ["Can I meet people from other countries?", "Yes. Use the country filter to discover members in a specific region or meet people worldwide."],
    ["Do I have to play chess?", "No. Chess is optional. The dating section works on its own, and games are simply an additional way to spend time together."],
    ["Who can see my profile?", "Other signed-in users who match their filters. Your age is shown as a number; your birth year and wallet address are not revealed."],
    ["How many photos can I upload?", "Up to three. You can change or remove them at any time in the My profile tab."],
    ["Can I add Telegram or a phone number?", "No. Links and contacts in profiles are blocked to protect members from scammers. Use the site's private messages."],
    ["How do I hide or delete my profile?", "In the My profile tab untick the feed option or press Delete profile: your profile and likes are removed."],
    ["What if someone tries to scam me?", "Stop talking, press Report and block the user. Never send money or wallet details."],
  ],
};
