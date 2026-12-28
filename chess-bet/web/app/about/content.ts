// Тексты страницы /about/ (RU/EN): описание всей платформы HiMeet, а не только шахмат.
export const CONTACT_EMAIL = "chessgrokearn@gmail.com";

export type Content = {
  title: string; intro: string; crumb: string;
  missionH: string; mission: string[];
  howH: string; steps: [string, string][];
  whyH: string; why: string[];
  projectH: string; projectP: string; contactLabel: string; contractLabel: string; contractLink: string;
  cta: string; faq: string; terms: string; crypto: string; age: string;
};

export const EN: Content = {
  title: "About HiMeet",
  intro: "HiMeet is an international Web3 social super app where people can meet, communicate and share interests across languages. It brings together profiles, a messenger with automatic message translation and calls, communities, classifieds, services, 18+ dating, online games, a crypto ecosystem and TCH token, NFT Studio and a personal diary.",
  crumb: "About",
  missionH: "One platform for meeting and connecting",
  mission: [
    "HiMeet helps people discover others by language and interests, build a profile, follow members and take part in conversations. The social experience includes posts, photos, comments, communities and private messaging.",
    "The built-in messenger supports automatic message translation, so people can communicate even when they do not speak the same language. Members can also use voice and video calling where available.",
    "HiMeet brings practical and creative features together: an international classifieds area, dating for adults, online games including chess, a crypto community and NFT Studio for creating digital collectibles on Polygon."
  ],
  howH: "Explore HiMeet",
  steps: [
    ["Create your profile", "Add a photo, a short introduction, languages and interests so other members can find and connect with you."],
    ["Meet people worldwide", "Discover members, follow profiles, join communities and take part in the social feed."],
    ["Chat across languages", "Send private messages and use automatic translation to make international conversations easier. Voice and video calls are also available where supported."],
    ["Discover more features", "Browse classifieds, meet adults, play online games and chess, explore the crypto community or create digital collectibles in NFT Studio."]
  ],
  whyH: "What you can do on HiMeet",
  why: [
    "International profiles and people discovery by language and interests.",
    "Messenger with automatic translation for cross-language conversations.",
    "Private messages, voice notes, photos, file sharing and calls.",
    "Social feed with posts, photos, comments and member interactions.",
    "Public and private communities built around shared interests.",
    "Classifieds for discovering offers and publishing listings.",
    "Dating features for adults (18+).",
    "Online games, including free chess games and tournaments.",
    "Crypto community and information about the TCH token on Polygon.",
    "NFT Studio for creating digital collectibles, including Polygon NFTs."
  ],
  projectH: "Project details",
  projectP: "HiMeet is an international social platform with optional gaming and blockchain features. A crypto wallet is not required to use ordinary social profiles and messaging. Blockchain transactions and token-related features are separate and may require a compatible wallet and network fees.",
  contactLabel: "Contact",
  contractLabel: "Smart contract information",
  contractLink: "View on Polygonscan",
  cta: "Explore HiMeet",
  faq: "FAQ",
  terms: "Terms of use",
  crypto: "Crypto community",
  age: "Age 18+ features",
};

export const RU: Content = {
  title: "О HiMeet",
  intro: "HiMeet — международная Web3 social super app для знакомств, общения и обмена интересами без языковых границ. Здесь объединены профили участников, мессенджер с автоматическим переводом сообщений и звонками, сообщества, объявления, услуги, знакомства 18+, онлайн-игры, криптоэкосистема и токен TCH, NFT Studio и личный ежедневник.",
  crumb: "О нас",
  missionH: "Одна платформа для общения и новых знакомств",
  mission: [
    "HiMeet помогает находить людей по языкам и интересам, создавать профиль, подписываться на участников и общаться. Социальная часть платформы включает публикации, фотографии, комментарии, сообщества и личные сообщения.",
    "Встроенный мессенджер поддерживает автоматический перевод сообщений. Благодаря этому люди могут переписываться, даже если не знают язык друг друга. Также доступны голосовые и видеозвонки там, где они поддерживаются.",
    "В HiMeet собраны полезные и творческие разделы: международная доска объявлений, знакомства для совершеннолетних, онлайн-игры и шахматы, криптосообщество и NFT Studio для создания цифровых коллекционных предметов в сети Polygon."
  ],
  howH: "Что можно делать в HiMeet",
  steps: [
    ["Создайте профиль", "Добавьте фотографию, короткое описание, языки и интересы, чтобы другие участники могли найти вас и начать общение."],
    ["Знакомьтесь с людьми из разных стран", "Находите участников, подписывайтесь на профили, вступайте в сообщества и участвуйте в социальной ленте."],
    ["Общайтесь без языкового барьера", "Отправляйте личные сообщения и используйте автоматический перевод. Для общения также доступны голосовые и видеозвонки там, где они поддерживаются."],
    ["Откройте другие возможности", "Публикуйте и находите объявления, знакомьтесь с совершеннолетними, играйте в онлайн-игры и шахматы, изучайте криптосообщество или создавайте цифровые коллекционные предметы в NFT Studio."]
  ],
  whyH: "Возможности HiMeet",
  why: [
    "Международные профили и поиск людей по языкам и интересам.",
    "Мессенджер с автоматическим переводом сообщений.",
    "Личные сообщения, голосовые заметки, фотографии, файлы и звонки.",
    "Социальная лента с публикациями, фотографиями и комментариями.",
    "Открытые и закрытые сообщества по интересам.",
    "Доска объявлений для публикации предложений и поиска нужных товаров и услуг.",
    "Раздел знакомств для совершеннолетних (18+).",
    "Онлайн-игры, включая бесплатные шахматные партии и турниры.",
    "Криптосообщество и информация о токене TCH в сети Polygon.",
    "NFT Studio для создания цифровых коллекционных предметов, включая NFT в Polygon."
  ],
  projectH: "Сведения о проекте",
  projectP: "HiMeet — международная социальная платформа с дополнительными игровыми и блокчейн-функциями. Для обычных профилей и переписки криптокошелёк не нужен. Блокчейн-операции и функции, связанные с токенами, работают отдельно и могут требовать совместимый кошелёк и оплату комиссии сети.",
  contactLabel: "Связь",
  contractLabel: "Информация о смарт-контракте",
  contractLink: "Открыть на Polygonscan",
  cta: "Открыть HiMeet",
  faq: "Вопросы и ответы",
  terms: "Условия использования",
  crypto: "Криптосообщество",
  age: "Функции 18+",
};
