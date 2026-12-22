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
  title: "Международные знакомства в Web3-супераппе HiMeet",
  intro: "Международные знакомства 18+ в HiMeet — Web3 social super app, объединяющий знакомства, мессенджер с переводом, сообщества, криптоэкосистему, игры и NFT Studio. Находите людей из разных стран, создавайте анкету, ставьте лайки и общайтесь. В экосистеме действует токен TCH: награды начисляются за звонки между профилями и другие предусмотренные активности, а не за лайки или сами знакомства.",
  seoTitle: "Международные знакомства 18+ и Web3 Social Super App | HiMeet",
  seoDesc: "HiMeet — международные знакомства 18+ внутри Web3 social super app: анкеты, лайки, совпадения, чат с переводом, криптоэкосистема и токен TCH. Узнайте о наградах за звонки и активности платформы. Знакомства бесплатны.",
  why: {
    h: "Почему знакомства в Rook Club",
    p: [
      "HiMeet — международная Web3-платформа и суперапп: знакомства, мессенджер с переводом, сообщества, криптоэкосистема, NFT Studio и игры объединены в одном приложении. Раздел знакомств работает самостоятельно: криптовалюта и шахматы не обязательны для создания анкеты или общения.",
      "В экосистеме HiMeet используется токен TCH. Пользователи получают TCH за звонки между профилями; также предусмотрены небольшие награды за некоторые другие активности платформы. Лайки и создание анкеты сами по себе не начисляют TCH. Условия, лимиты и статус вывода описаны на странице токена и в белой книге.",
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
    ["Что такое HiMeet?", "HiMeet — международный Web3 social super app: социальная сеть, мессенджер с переводом, сообщества, знакомства 18+, криптораздел, NFT Studio и онлайн-игры в одном приложении."],
    ["Как получать токены TCH?", "TCH начисляются за звонки между профилями. Также предусмотрены награды за некоторые другие активности платформы. Лайки и совпадения в знакомствах сами по себе токены не приносят. Подробности и ограничения смотрите на странице токена и в белой книге."],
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
  title: "International Dating in the HiMeet Web3 Super App",
  intro: "International 18+ dating inside HiMeet, a Web3 social super app combining dating, a translated messenger, communities, crypto features, games and an NFT Studio. Discover people worldwide, create a profile, send likes and chat. The HiMeet ecosystem has the TCH token, with rewards for calls between profiles and other eligible platform activities — not for likes or dating matches.",
  seoTitle: "International Dating 18+ & Web3 Social Super App | HiMeet",
  seoDesc: "Meet people worldwide with HiMeet, a Web3 social super app. Free 18+ dating, profiles, likes, matches, translated chat, crypto ecosystem and TCH token. Explore rewards for calls and eligible platform activities.",
  why: {
    h: "Why dating in Rook Club",
    p: [
      "HiMeet is an international Web3 social platform and super app combining dating, a translated messenger, communities, crypto features, NFT Studio and games. Dating works independently: cryptocurrency and chess are not required to create a profile or meet people.",
      "The HiMeet ecosystem uses the TCH token. Users receive TCH for calls between profiles, with additional small rewards for selected platform activities. Likes and dating profiles do not earn TCH. Reward rules, limits and withdrawal status are explained on the token page and in the whitepaper.",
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
    ["What is HiMeet?", "HiMeet is an international Web3 social super app combining a social network, translated messenger, communities, 18+ dating, crypto features, NFT Studio and online games."],
    ["How can I earn TCH tokens?", "TCH is credited for calls between profiles. Rewards are also provided for selected other platform activities. Dating likes and matches do not earn tokens. See the TCH token page and whitepaper for details and limits."],
    ["Can I meet people from other countries?", "Yes. Use the country filter to discover members in a specific region or meet people worldwide."],
    ["Do I have to play chess?", "No. Chess is optional. The dating section works on its own, and games are simply an additional way to spend time together."],
    ["Who can see my profile?", "Other signed-in users who match their filters. Your age is shown as a number; your birth year and wallet address are not revealed."],
    ["How many photos can I upload?", "Up to three. You can change or remove them at any time in the My profile tab."],
    ["Can I add Telegram or a phone number?", "No. Links and contacts in profiles are blocked to protect members from scammers. Use the site's private messages."],
    ["How do I hide or delete my profile?", "In the My profile tab untick the feed option or press Delete profile: your profile and likes are removed."],
    ["What if someone tries to scam me?", "Stop talking, press Report and block the user. Never send money or wallet details."],
  ],
};
