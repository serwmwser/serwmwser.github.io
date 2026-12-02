// Тексты и цифры страницы /token/ (EN/RU). TCH выпущен в Polygon, но награды и платежи внутри приложения пока не запущены.
// Распределение: сумма всех долей = TOTAL. Остаток от округления отдан резерву наград.
export const TOTAL = 888_888_888;
export const POLYGONSCAN = "https://polygonscan.com/address/";
export const CONTRACTS: { id: string; en: string; ru: string; addr: string }[] = [
  { id: "token", en: "TCH token", ru: "Токен TCH", addr: "0x14818b99E86fD4654Cb55BE57367d1BfaA2b0F82" },
  { id: "pool", en: "Rewards reserve (RewardPool)", ru: "Резерв наград (RewardPool)", addr: "0xE0A3309E1e36fEfEadF87c25767Ff5380afe35f5" },
  { id: "owner", en: "Owner lock (vesting)", ru: "Заморозка доли владельца", addr: "0xd4C725c183E25d27D8Aa38e0e7423Ab2b0B08e1C" },
  { id: "team", en: "Team lock (vesting)", ru: "Заморозка доли команды", addr: "0xF37D4f0E3674F206cf0C716c9a871ee95732F1Fa" },
  { id: "cex", en: "Exchange reserve lock", ru: "Заморозка резерва для биржи", addr: "0x6F3987a2fe5045cF8BE561Dd02De5210bcA78b48" },
];

export type Slice = { id: string; pct: number; amount: number; en: string; ru: string; noteEn: string; noteRu: string };

export const SLICES: Slice[] = [
  { id: "reserve", pct: 58, amount: 515_555_559, en: "Rewards reserve", ru: "Резерв наград",
    noteEn: "Locked in a contract; intended for gradual rewards after the activity-reward system launches.", noteRu: "Заблокирован в контракте; предназначен для постепенной выдачи наград после запуска системы начислений." },
  { id: "dex", pct: 1, amount: 8_888_888, en: "DEX liquidity", ru: "Ликвидность на DEX",
    noteEn: "Pool with 1 000 USDC, opens no earlier than 3 months after issue; LP locked 12 months.", noteRu: "Пул с 1 000 USDC, открывается не раньше чем через 3 месяца после выпуска; LP заблокирован на 12 месяцев." },
  { id: "cex", pct: 4, amount: 35_555_555, en: "Exchange reserve", ru: "Резерв для биржи",
    noteEn: "Locked 12 months; for a centralized exchange listing and a market maker.", noteRu: "Заблокирован на 12 месяцев; для листинга на централизованной бирже и маркет-мейкера." },
  { id: "owner", pct: 5, amount: 44_444_444, en: "App owner", ru: "Владелец приложения",
    noteEn: "6-month lock, then linear release over 24 months.", noteRu: "Заморозка 6 месяцев, затем линейное открытие 24 месяца." },
  { id: "team", pct: 10, amount: 88_888_888, en: "Team and development", ru: "Команда и разработка",
    noteEn: "Vesting under a contract.", noteRu: "Открывается по графику в контракте." },
  { id: "treasury", pct: 12, amount: 106_666_666, en: "Treasury", ru: "Казна",
    noteEn: "Marketing, development, listings.", noteRu: "Маркетинг, разработка, листинги." },
  { id: "early", pct: 5, amount: 44_444_444, en: "Early users", ru: "Ранние пользователи",
    noteEn: "Rewards for the first members.", noteRu: "Награды первым участникам." },
  { id: "partners", pct: 5, amount: 44_444_444, en: "Partners", ru: "Партнёры",
    noteEn: "Support for partners and listings.", noteRu: "Поддержка партнёров и листингов." },
];

export type Content = {
  title: string; intro: string; crumb: string; status: string;
  factsH: string; facts: [string, string][];
  distH: string; distNote: string;
  earnH: string; earn: string[];
  spendH: string; spend: string[];
  valueH: string; value: string[];
  roadH: string; road: [string, string][];
  risksH: string; risks: string[];
  wp: string; back: string;
};

export const EN: Content = {
  title: "TCH token (ChessTalk Token)",
  intro: "TCH is HiMeet’s in-app token on Polygon. It has been issued. Tokens for calls, free games and posts are already credited in your profile; withdrawal to a wallet and in-app payments are being rolled out step by step.",
  crumb: "Token",
  status: "Status: the token was issued on Polygon on 8 November 2026. Activity tokens are credited in profiles now, with daily limits; withdrawal to a wallet is being enabled step by step. TCH is not listed on any exchange or DEX. Nothing here is investment advice or a promise of price growth.",
  factsH: "Key facts",
  facts: [
    ["Name / ticker", "ChessTalk Token / TCH"],
    ["Network", "Polygon (ERC-20), 18 decimals"],
    ["Total supply", "888 888 888 TCH, fixed"],
    ["Mint", "One time at issue; no mint function afterwards"],
    ["Burn", "Planned: a portion of future TCH payments will be burned"],
  ],
  distH: "Distribution",
  distNote: "TCH is not listed on an exchange or DEX yet. Reserve, exchange reserve, owner, team and liquidity allocations are locked by contracts and follow their release schedules.",
  earnH: "Ways to earn TCH (live and planned)",
  earn: [
    "Live: tokens for call time between profiles, split 50/50. Starting rate: 1 TCH per call hour per pair (0.5 TCH each); it may be raised later. Tokens are credited in your profile.",
    "Live: small rewards for free games against real opponents (0.02 TCH each) and for feed posts (0.01 TCH), with daily limits. Planned: rewards for puzzles.",
    "Anti-abuse: a minimum call length, daily limits, wallet confirmation and checks for suspicious pairs.",
    "Release speed: the reserve opens linearly over 10 years, up to about 51.5 million TCH per year, with a daily limit enforced by the contract.",
    "Planned referral program (Eternal Gambit): a 10% bonus on friends’ TCH rewards, rising to 20% with 21 friends and 30% with 101 friends. This feature is not live yet.",
  ],
  spendH: "Planned uses for TCH (not live yet)",
  spend: [
    "Planned paid options: ad boosts, VIP profiles, dating extras and more photos. TCH payments are not available yet.",
    "Planned: tournament entry fees, with a portion of the fee burned after TCH payments launch.",
    "Planned: staking TCH for a profile badge, lower fees and higher limits.",
  ],
  valueH: "Planned token utility and economic model",
  value: [
    "Planned demand: TCH is intended for payments for selected services inside the app after this feature launches.",
    "Planned: 50% of future TCH payments may be burned, with the remainder returned to the rewards reserve.",
    "Planned: a defined share of platform fees may be used for TCH buybacks, with half of purchased tokens burned.",
    "Limited supply and slow release from the reserve.",
    "The price is set by the market. We do not promise growth.",
  ],
  roadH: "Roadmap",
  road: [
    ["Stage 1", "Done: calls between profiles without tokens (voice and video)."],
    ["Stage 2", "Done: TCH tokens on the site: balance, history, limits, anti-abuse, referral bonus."],
    ["Stage 3", "Done on 8 November 2026: TCH, RewardPool and lock contracts issued on Polygon. Withdrawal of tokens to a wallet (from 1 TCH) is being enabled step by step."],
    ["Stage 4", "Payments in TCH with burning, staking, tournament fees."],
    ["Stage 5", "TCH/USDC pool on a DEX (not earlier than 3 months after issue). A centralized exchange is considered about a year later, with a community of 50 000 people."],
  ],
  risksH: "Risks",
  risks: [
    "Crypto assets can lose all their value. Play and trade only with money you can afford to lose.",
    "Rules for tokens differ between countries. Check the rules of your country before buying or trading.",
    "The token contracts have not been audited by a security firm and may contain errors. They had an AI-assisted review on 8 November 2026 (see the whitepaper), which is not a guarantee.",
  ],
  wp: "Read the whitepaper",
  back: "Home",
};

export const RU: Content = {
  title: "Токен TCH (ChessTalk Token)",
  intro: "TCH — внутренний токен HiMeet в сети Polygon. Токен выпущен. Баллы за звонки, бесплатные партии и посты уже начисляются в профиле; вывод на кошелёк и оплата внутри приложения запускаются поэтапно.",
  crumb: "Токен",
  status: "Статус: токен выпущен в сети Polygon 8 ноября 2026 года. Баллы за активность начисляются в профилях с дневными лимитами; вывод на кошелёк включается поэтапно. TCH не торгуется ни на одной бирже и DEX. Ничего здесь не является инвестиционным советом или обещанием роста цены.",
  factsH: "Главное",
  facts: [
    ["Название / тикер", "ChessTalk Token / TCH"],
    ["Сеть", "Polygon (ERC-20), 18 знаков"],
    ["Общая эмиссия", "888 888 888 TCH, фиксированная"],
    ["Выпуск", "Один раз при создании; функции mint потом нет"],
    ["Сжигание", "Планируется: часть будущих платежей в TCH будет сжигаться"],
  ],
  distH: "Распределение",
  distNote: "TCH пока не торгуется на бирже или DEX. Резерв, резерв биржи, доли владельца, команды и ликвидности заблокированы контрактами и открываются по графику.",
  earnH: "Способы получения TCH (работают и планируются)",
  earn: [
    "Работает: токены за время звонков между профилями, поровну. Стартовая ставка: 1 TCH за час звонка на пару (по 0,5 TCH каждому), позже может быть повышена. Баллы начисляются в профиле.",
    "Работает: небольшие награды за бесплатные партии с живым соперником (по 0,02 TCH) и за посты в ленте (0,01 TCH) с дневными лимитами. Планируется: награды за головоломки.",
    "Защита от накрутки: минимальная длительность звонка, дневные лимиты, подтверждение кошелька, проверка подозрительных пар.",
    "Скорость выдачи: резерв открывается линейно 10 лет, примерно до 51,5 млн TCH в год, плюс дневной лимит в контракте.",
    "Планируемая реферальная программа («Вечный гамбит»): бонус 10% от наград TCH друзей, 20% при 21 друге и 30% при 101 друге. Функция пока не запущена.",
  ],
  spendH: "Планируемое применение TCH (пока не запущено)",
  spend: [
    "Планируемые платные опции: поднятие объявлений, VIP-профиль, дополнительные функции знакомств и больше фото. Оплата TCH пока недоступна.",
    "Планируется: взносы за участие в турнирах с последующим сжиганием части оплаты.",
    "Планируется: стейкинг TCH для значка профиля, снижения комиссий и повышения лимитов.",
  ],
  valueH: "Планируемое применение токена и экономическая модель",
  value: [
    "Планируемый спрос: TCH предполагается использовать для оплаты отдельных услуг в приложении после запуска этой функции.",
    "Планируется: 50% будущих платежей в TCH может сжигаться, остальная часть будет возвращаться в резерв наград.",
    "Планируется: определённая доля комиссий платформы может направляться на выкуп TCH, половина выкупленных токенов будет сжигаться.",
    "Ограниченная эмиссия и медленная выдача из резерва.",
    "Цену определяет рынок. Рост мы не обещаем.",
  ],
  roadH: "Дорожная карта",
  road: [
    ["Этап 1", "Сделано: звонки между профилями без токенов (голос и видео)."],
    ["Этап 2", "Сделано: очки TCH на сайте: баланс, история, лимиты, защита от накрутки, реферальный бонус."],
    ["Этап 3", "Сделано 8 ноября 2026: контракты TCH, RewardPool и заморозок выпущены в Polygon. Вывод токенов на кошелёк (от 1 TCH) включается поэтапно."],
    ["Этап 4", "Оплата в TCH со сжиганием, стейкинг, взносы в турниры."],
    ["Этап 5", "Пул TCH/USDC на DEX (не раньше чем через 3 месяца после выпуска). Централизованная биржа рассматривается примерно через год при сообществе в 50 000 человек."],
  ],
  risksH: "Риски",
  risks: [
    "Криптоактивы могут полностью обесцениться. Играйте и торгуйте только теми деньгами, которые не жалко потерять.",
    "Правила для токенов отличаются в разных странах. Проверьте правила своей страны до покупки и торговли.",
    "Контракты токена не проходили аудит в специализированной компании и могут содержать ошибки. 8 ноября 2026 года их проверил ИИ (см. белую книгу), это не гарантия.",
  ],
  wp: "Читать белую книгу",
  back: "На главную",
};
