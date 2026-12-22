"use client";
import { useApp } from "@/lib/ctx";

type Stage = { when: string; title: string; items: string[]; done?: boolean };

const RU: Stage[] = [
  { when: "Уже готово", title: "Основа", done: true, items: [
    "Шахматы онлайн со ставками в USDC в сети Polygon. Деньги хранит смарт-контракт, комиссия 10%",
    "Игра с ботом и мульт-арена со ставками 25.5–500 USDC",
    "Повтор и анализ партий, паузы, установка на телефон",
    "NFT любого хода партии: 1 USDC, роялти 5%, продажа на OpenSea",
    "Бесплатная партия с другом по ссылке, без кошелька и ставок",
    "Реферальная программа «Вечный гамбит»",
    "Наборы мультяшных фигур: «Рыцари» и яркие доски",
    "Звонки и видеозвонки между профилями, в том числе из мессенджера; если собеседника нет на сайте, ему приходит уведомление",
    "Сообщества: каталог клубов с фильтрами, страницы сообществ, создание своего сообщества с пробным периодом, партнёрские тарифы",
    "Студия NFT: NFT из любой своей картинки или GIF, 1 USDC за создание, роялти 5%",
    "Токен TCH выпущен в Polygon (8 ноября 2026). Баллы TCH за звонки, бесплатные партии и посты, реферальный бонус 10/20/30%; вывод на кошелёк от 1 TCH включается поэтапно",
  ] },
  { when: "IV кв. 2026", title: "Запуск NFT и укрепление основы", items: [
    "Страница «Мои NFT» и подсказки по продаже на OpenSea",
    "Собственный домен и пересборка Android-приложения без строки браузера",
    "Новая иконка и оформление приложения",
    "Проверка исходников NFT-контракта на Polygonscan",
    "Сохранение партий с ботом, раздел «Мои партии»",
    "Чат сообщества, вопросы и ответы",
    "Вывод токенов TCH на кошелёк: первая проверка в реальной сети",
    "Модерация студии NFT: жалобы и скрытие NFT на сайте",\n    "Развитие HiMeet World: мировой и местный информационный портал с новостями и погодой",\n    "Автоматическое определение местоположения и локальный навигатор с картой, маршрутами и полезными местами",\n    "Рекламные блоки на главной странице для будущих размещений",
  ] },
  { when: "I кв. 2027", title: "Рост и соревнования", items: [
    "Рейтинг игроков (Эло) и таблица лидеров по сезонам",
    "Турниры с призовым фондом в USDC",
    "Друзья и вызов по ссылке",
    "Уведомления о ходе соперника и начале турнира",
    "Больше языков интерфейса",
    "Витрина NFT: лучшие картинки партий",
    "Награды TCH за головоломки",
  ] },
  { when: "II кв. 2027", title: "Безопасность и право", items: [
    "Групповые чаты в мессенджере",
    "Платный независимый аудит смарт-контрактов",
    "Юридическая консультация по токену",
    "Голосование сообщества по главным параметрам токеномики TCH",
  ] },
  { when: "III кв. 2027", title: "Торговля и платежи TCH (по условиям)", items: [
    "Условия: пройденный аудит, юридическая проверка и сообщество не менее 50 000 человек. Пул TCH/USDC на DEX возможен не раньше чем через 3 месяца после выпуска токена",
    "Планируется: оплата платных опций и взносов в турниры в TCH с частичным сжиганием, стейкинг",
    "Листинг на бирже только после запуска и только там, где это допустимо по закону",
    "Если условие не выполнено, этап переносится: он наступает не по дате, а по готовности",
  ] },
];

const EN: Stage[] = [
  { when: "Done", title: "Foundation", done: true, items: [
    "Online chess with USDC stakes on Polygon. Funds are held by a smart contract, 10% fee",
    "Bot games and the cartoon arena with 25.5–500 USDC stakes",
    "Game replay and analysis, pauses, install on your phone",
    "NFT of any move of a game: 1 USDC, 5% royalty, sell on OpenSea",
    "Free game with a friend by link, no wallet or stakes",
    "Referral program: Eternal Gambit",
    "Cartoon piece sets: “Knights” and bright boards",
    "Voice and video calls between profiles, including from the messenger; if the other person is not on the site, they get a notification",
    "Communities: a club catalogue with filters, community pages, creating your own community with a trial period, partner tariffs",
    "NFT Studio: an NFT from any picture or GIF of yours, 1 USDC to create, 5% royalty",
    "The TCH token was issued on Polygon (8 November 2026). TCH tokens for calls, free games and posts, a 10/20/30% referral bonus; withdrawal to a wallet from 1 TCH is being enabled step by step",
  ] },
  { when: "Q4 2026", title: "NFT launch and strengthening the base", items: [
    "My NFTs page and tips for selling on OpenSea",
    "Own domain and a rebuilt Android app without the browser bar",
    "New app icon and look",
    "NFT contract source code verified on Polygonscan",
    "Saved bot games, a My games section",
    "Community chat, questions and answers",
    "Withdrawing TCH tokens to a wallet: first test on the real network",
    "NFT Studio moderation: reports and hiding NFTs on the site",\n    "Develop HiMeet World: a global and local information portal with news and weather",\n    "Automatic location detection and a local navigator with maps, routes and useful nearby places",\n    "Homepage advertising placements prepared for future campaigns",
  ] },
  { when: "Q1 2027", title: "Growth and competition", items: [
    "Player rating (Elo) and seasonal leaderboards",
    "Tournaments with a USDC prize pool",
    "Friends and challenge by link",
    "Notifications about your opponent's move and tournament start",
    "More interface languages",
    "NFT showcase: the best pictures of games",
    "TCH rewards for puzzles",
  ] },
  { when: "Q2 2027", title: "Security and legal", items: [
    "Group chats in the messenger",
    "Paid independent audit of the smart contracts",
    "Legal consultation on the token",
    "A community vote on the main TCH tokenomics parameters",
  ] },
  { when: "Q3 2027", title: "TCH trading and payments (conditional)", items: [
    "Conditions: a passed audit, a legal review and a community of at least 50,000 people. A TCH/USDC pool on a DEX is possible no earlier than 3 months after the token was issued",
    "Planned: paying for paid options and tournament fees in TCH with part of it burned, staking",
    "Exchange listing only after launch and only where the law allows",
    "If a condition is not met, the stage is postponed: it comes when it is ready, not by a date",
  ] },
];

/** Дорожная карта приложения до III квартала 2027 для сообщества игроков */
export default function Roadmap({ open }: { open?: boolean } = {}) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const stages = ru ? RU : EN;
  return (
    <details className="card group" open={open}>
      <summary className="cursor-pointer list-none flex items-center justify-between text-lg font-bold">
        <span>🗺 {ru ? "Дорожная карта" : "Roadmap"}</span>
        <span className="opacity-50 transition group-open:rotate-180" aria-hidden>▾</span>
      </summary>
      <figure className="mt-4 overflow-hidden rounded-2xl border border-sky-200/70 bg-sky-50 shadow-sm">\n        <img src={(process.env.NEXT_PUBLIC_BASE_PATH || "") + "/himeet-world-ecosystem.svg"} alt={ru ? "Визуальная концепция экосистемы HiMeet World" : "HiMeet World ecosystem visual overview"} width="1440" height="820" loading="lazy" decoding="async" className="block h-auto w-full" />\n        <figcaption className="px-3 py-2 text-center text-xs font-medium text-sky-950">{ru ? "HiMeet — международная цифровая Web3-экосистема с интерактивным мировым порталом HiMeet World." : "HiMeet — an international digital Web3 ecosystem with the interactive global portal HiMeet World."}</figcaption>\n      </figure>\n      <p className="mt-2 text-xs opacity-70">
        {ru ? "Сроки ориентировочные: этап выходит, когда готов и проверен." : "Dates are approximate: a stage ships when it is ready and tested."}
      </p>
      <ol className="mt-3 space-y-3">
        {stages.map((s) => (
          <li key={s.when} className="rounded-xl border border-black/10 dark:border-white/10 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-sm">{s.done ? "✅ " : ""}{s.title}</span>
              <span className="chip text-xs shrink-0">{s.when}</span>
            </div>
            <ul className="text-sm space-y-1 opacity-90">
              {s.items.map((x) => <li key={x} className="flex gap-2"><span aria-hidden>{s.done ? "✔" : "•"}</span><span>{x}</span></li>)}
            </ul>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs opacity-60">
        {ru
          ? "Это план, а не обещание сроков или дохода. Токены и NFT могут потерять стоимость. Ставки связаны с риском проигрыша: играйте только на те деньги, которые не жалко потерять."
          : "This is a plan, not a promise of dates or income. Tokens and NFTs can lose value. Stakes carry the risk of losing: play only with money you can afford to lose."}
      </p>
    </details>
  );
}
