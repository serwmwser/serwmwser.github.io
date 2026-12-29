"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { API_URL } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { getSavedHiMeetLocation, HIMEET_LOCATION_EVENT } from "@/components/LocationManager";
import HomeAdSlot from "@/components/HomeAdSlot";
import WorldNewsBlock from "@/components/WorldNewsBlock";
import SectionDescription from "@/components/SectionDescription";
import BallSortDaily from "@/components/BallSortDaily";


type PortalLocation = { latitude: number; longitude: number; city?: string; region?: string; country?: string; countryCode?: string; source?: "gps" | "ip" };
type RadioStation = { stationuuid: string; name: string; url_resolved: string; homepage?: string; country?: string; state?: string; countrycode?: string; lastcheckok?: number };

type PortalCard = {
  icon: string;
  title: [string, string];
  description: [string, string];
  href: string;
  label: [string, string];
};

const SERVICES: PortalCard[] = [
  { icon: "💬", title: ["Мессенджер", "Messenger"], description: ["Общайтесь и звоните людям из разных стран с переводом.", "Chat and call people worldwide with translation."], href: "/messages/", label: ["Открыть", "Open"] },
  { icon: "📰", title: ["Лента HiMeet", "HiMeet Feed"], description: ["Публикации, авторы и сообщества платформы.", "Posts, creators and communities across HiMeet."], href: "/feed/", label: ["Читать", "Explore"] },
  { icon: "👥", title: ["Сообщества", "Communities"], description: ["Находите единомышленников и создавайте свои сообщества.", "Find people with shared interests or create a community."], href: "/communities/", label: ["Смотреть", "Explore"] },
  { icon: "🛍️", title: ["Объявления", "Classifieds"], description: ["Покупайте, продавайте и находите предложения.", "Buy, sell and discover listings."], href: "/ads/", label: ["Перейти", "Browse"] },
  { icon: "💼", title: ["Биржа услуг", "Services marketplace"], description: ["Заказывайте услуги или предлагайте свою работу.", "Hire people or offer your services."], href: "/services/", label: ["Открыть", "Open"] },
  { icon: "💞", title: ["Знакомства и друзья", "Dating & friends"], description: ["Знакомьтесь и находите людей по интересам.", "Meet people and make connections."], href: "/dating/", label: ["Познакомиться", "Discover"] },
  { icon: "🌐", title: ["Crypto Community", "Crypto Community"], description: ["Общайтесь о блокчейне и цифровых активах.", "Connect around blockchain and digital assets."], href: "/crypto/", label: ["Открыть", "Open"] },
  { icon: "🎨", title: ["NFT Studio", "NFT Studio"], description: ["Создавайте цифровые коллекционные работы.", "Create digital collectibles."], href: "/nft/", label: ["Создать", "Create"] },
  { icon: "♟️", title: ["Шахматы и турниры", "Chess & tournaments"], description: ["Играйте, тренируйтесь и участвуйте в турнирах.", "Play, practise and join tournaments."], href: "/chess/", label: ["Играть", "Play"] },
  { icon: "🎮", title: ["Игры HiMeet", "HiMeet Games"], description: ["Мультяшные шахматы, партии с друзьями и другие игры — бесплатно, без ставок.", "Cartoon chess, games with friends and other games — free, no stakes."], href: "/play/#games", label: ["Играть", "Play"] },
  { icon: "🪙", title: ["TCH и возможности", "TCH & opportunities"], description: ["Узнайте о токене и действующих способах участия в экосистеме.", "Learn about the token and current ways to participate in the ecosystem."], href: "/token/", label: ["Подробнее", "Learn more"] },
];

const CRYPTO_ASSETS = [
  { symbol: "BTC", name: "Bitcoin" },
  { symbol: "ETH", name: "Ethereum" },
  { symbol: "SOL", name: "Solana" },
  { symbol: "USDC", name: "USD Coin" },
] as const;

const FUTURE: [string, string, string, string][] = [
  ["🔎", "Единый умный поиск", "Unified smart search", "Поиск внутри HiMeet и по открытому интернету."],
  ["🧭", "HiMeet Browser", "HiMeet Browser", "Безопасный просмотр внешних сайтов и перевод доступного содержимого."],
  ["🌍", "Страны мира", "Countries", "Страницы стран с публичной информацией, авторами и сообществами."],
];

export default function WorldPortalHome() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const [newsLocation, setNewsLocation] = useState<PortalLocation | null>(null);
  const [weather, setWeather] = useState<{ temperature: number; code: number; city: string } | null>(null);
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const [ratesDate, setRatesDate] = useState<string | null>(null);
  const [ratesError, setRatesError] = useState(false);
  const [cryptoPrices, setCryptoPrices] = useState<Record<string, number> | null>(null);
  const [cryptoUpdatedAt, setCryptoUpdatedAt] = useState<number | null>(null);
  const [cryptoError, setCryptoError] = useState(false);
  const [radioStations, setRadioStations] = useState<RadioStation[]>([]);
  const [radioLoading, setRadioLoading] = useState(false);
  const [radioError, setRadioError] = useState(false);
  const [weatherError, setWeatherError] = useState(false);
  useEffect(() => {
    let active = true;
    const loadWeather = (latitude: number, longitude: number, city?: string, country?: string) => {
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&timezone=auto`)
        .then((r) => { if (!r.ok) throw new Error("weather unavailable"); return r.json(); })
        .then((data) => {
          if (!active) return;
          const place = [city, country].filter(Boolean).join(", ") || data.timezone?.split("/")?.pop()?.replace(/_/g, " ") || "Local";
          setWeather({ temperature: Math.round(data.current.temperature_2m), code: data.current.weather_code, city: place });
          setWeatherError(false);
        })
        .catch(() => { if (active) setWeatherError(true); });
    };
    const saved = getSavedHiMeetLocation();
    if (saved) loadWeather(saved.latitude, saved.longitude, saved.city, saved.country);
    const onLocation = (event: Event) => {
      const location = (event as CustomEvent<{ latitude: number; longitude: number; city?: string; country?: string }>).detail;
      if (location) loadWeather(location.latitude, location.longitude, location.city, location.country);
    };
    window.addEventListener(HIMEET_LOCATION_EVENT, onLocation);
    const loadRates = () => {
      fetch("https://api.frankfurter.dev/v2/rates?base=EUR&quotes=USD,GBP,CHF,PLN,CNY,JPY", { cache: "no-store" })
        .then((r) => { if (!r.ok) throw new Error("rates unavailable"); return r.json(); })
        .then((data: { quote: string; rate: number; date: string }[]) => {
          if (!active) return;
          if (!Array.isArray(data) || !data.length) throw new Error("rates response is empty");
          const values: Record<string, number> = {};
          for (const row of data) {
            const rate = Number(row.rate);
            if (Number.isFinite(rate)) values[row.quote] = rate;
          }
          if (!Object.keys(values).length) throw new Error("no exchange rates returned");
          setRates(values);
          setRatesDate(data[0]?.date || null);
          setRatesError(false);
        })
        .catch(() => {
          if (active) {
            setRates(null);
            setRatesDate(null);
            setRatesError(true);
          }
        });
    };
    loadRates();
    const ratesTimer = window.setInterval(loadRates, 15 * 60 * 1000);
    return () => { active = false; window.clearInterval(ratesTimer); window.removeEventListener(HIMEET_LOCATION_EVENT, onLocation); };
  }, []);
  useEffect(() => {
    setNewsLocation(getSavedHiMeetLocation());
    const updateLocation = (event: Event) => {
      const value = (event as CustomEvent<PortalLocation>).detail;
      setNewsLocation(value || null);
    };
    window.addEventListener(HIMEET_LOCATION_EVENT, updateLocation);
    return () => window.removeEventListener(HIMEET_LOCATION_EVENT, updateLocation);
  }, []);
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
    }
  }, []);
  useEffect(() => {
    let active = true;
    const countryCode = newsLocation?.countryCode?.toUpperCase();
    const region = newsLocation?.region?.trim();
    setRadioLoading(true);
    setRadioError(false);
    const loadStations = async () => {
      try {
        const fetchStations = async (state?: string) => {
          const params = new URLSearchParams({
            limit: "25",
            hidebroken: "true",
            order: "clickcount",
            reverse: "true",
          });
          if (countryCode) params.set("countrycode", countryCode);
          if (state) params.set("state", state);
          const response = await fetch(`https://de1.api.radio-browser.info/json/stations/search?${params.toString()}`, {
            signal: AbortSignal.timeout(9000),
            cache: "no-store",
          });
          if (!response.ok) throw new Error("radio unavailable");
          return await response.json() as RadioStation[];
        };
        let stations = region ? await fetchStations(region) : [];
        if (!stations.length) stations = await fetchStations();
        const playable = stations
          .filter((station) => station.stationuuid && station.name && /^https?:\/\//i.test(station.url_resolved || "") && Number(station.lastcheckok) === 1)
          .slice(0, 5);
        if (active) {
          setRadioStations(playable);
          setRadioError(playable.length === 0);
          setRadioLoading(false);
        }
      } catch {
        if (active) {
          setRadioStations([]);
          setRadioError(true);
          setRadioLoading(false);
        }
      }
    };
    void loadStations();
    return () => { active = false; };
  }, [newsLocation?.countryCode, newsLocation?.region]);
  useEffect(() => {
    let active = true;
    const loadCrypto = async () => {
      const values: Record<string, number> = {};
      const coinGeckoIds: Record<string, string> = {
        BTC: "bitcoin",
        ETH: "ethereum",
        SOL: "solana",
        USDC: "usd-coin",
      };
      try {
        const ids = Object.values(coinGeckoIds).join(",");
        const response = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
          { cache: "no-store", signal: AbortSignal.timeout(12000) },
        );
        if (!response.ok) throw new Error("CoinGecko prices unavailable");
        const payload = await response.json();
        for (const asset of CRYPTO_ASSETS) {
          const amount = Number(payload?.[coinGeckoIds[asset.symbol]]?.usd);
          if (Number.isFinite(amount) && amount > 0) values[asset.symbol] = amount;
        }
      } catch {
        // Coinbase below is the fallback if CoinGecko is unavailable.
      }
      const missing = CRYPTO_ASSETS.filter((asset) => !values[asset.symbol]);
      await Promise.all(missing.map(async (asset) => {
        try {
          const response = await fetch(`https://api.coinbase.com/v2/prices/${asset.symbol}-USD/spot`, {
            cache: "no-store",
            signal: AbortSignal.timeout(9000),
          });
          if (!response.ok) return;
          const payload = await response.json();
          const amount = Number(payload?.data?.amount);
          if (Number.isFinite(amount) && amount > 0) values[asset.symbol] = amount;
        } catch {
          // Keep prices returned by the primary provider.
        }
      }));
      if (!active) return;
      if (Object.keys(values).length) {
        setCryptoPrices(values);
        setCryptoUpdatedAt(Date.now());
        setCryptoError(false);
      } else {
        setCryptoError(true);
      }
    };
    void loadCrypto();
    const timer = window.setInterval(() => { void loadCrypto(); }, 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return (
    <div className="hm-world mx-auto w-full max-w-6xl space-y-6 px-3 pb-8 pt-5 sm:px-5">
      <section className="hm-world-hero overflow-hidden rounded-[28px] p-5 sm:p-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-white/70 px-3 py-1 text-xs font-bold text-violet-800 dark:bg-white/10 dark:text-violet-200">
            🌐 HiMeet · {ru ? "международная Web3 социальная суперплатформа" : "international Web3 social super app"}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-5xl">
            {ru ? "HiMeet — мир на твоём языке" : "HiMeet — the world, in your language"}
          </h1>
          <SectionDescription className="mx-auto mt-3 max-w-2xl" textClassName="text-sm leading-6 text-slate-700 dark:text-slate-200 sm:text-base" text={ru
              ? "HiMeet — международная Web3 социальная суперплатформа для общения с переводом, звонков, сообществ, знакомств 18+, игр и цифровых возможностей. Авторы могут подключать свои каналы и публиковать контент через инструменты HiMeet."
              : "HiMeet is an international Web3 social super app for translated chat and calls, communities, 18+ dating, games and digital opportunities. Creators can connect their channels and publish content with HiMeet creator tools."} />
          <form action="/search/" method="get" className="mx-auto mt-6 flex min-h-14 max-w-2xl items-center gap-2 rounded-2xl border border-violet-200/80 bg-white p-2 text-left shadow-lg shadow-violet-950/5 transition focus-within:border-violet-400 dark:border-violet-300/20 dark:bg-slate-950/70 sm:px-3">
            <label className="flex min-w-0 flex-1 items-center gap-3 px-2 text-sm text-slate-600 dark:text-slate-200">
              <span aria-hidden="true" className="text-xl">⌕</span>
              <input name="q" type="search" minLength={2} maxLength={80} required autoComplete="off" placeholder={ru ? "Искать людей, публикации, сообщества и сайты" : "Search people, posts, communities and websites"} aria-label={ru ? "Поиск HiMeet" : "Search HiMeet"} className="w-full min-w-0 bg-transparent py-2 text-base text-slate-900 outline-none placeholder:text-slate-500 dark:text-white" />
            </label>
            <button type="submit" className="shrink-0 rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700">{ru ? "Найти" : "Search"}</button>
          </form>
          <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🌍 {ru ? "Международная платформа" : "Global platform"}</span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🌐 {ru ? "Перевод общения" : "Translated communication"}</span>
            <span className="rounded-full bg-white/70 px-3 py-1.5 dark:bg-white/10">🪙 Web3 · TCH</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-himeet" className="rounded-2xl border border-violet-200/60 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/80 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-700 dark:text-violet-300">{ru ? "О приложении" : "About the app"}</p>
        <h2 id="about-himeet" className="mt-1 text-2xl font-black text-slate-950 dark:text-white">
          {ru ? "Что такое HiMeet" : "What HiMeet is"}
        </h2>
        <SectionDescription className="mt-2 max-w-4xl" textClassName="text-sm leading-6 text-slate-700 dark:text-slate-200 sm:text-base" text={ru
            ? "HiMeet — публичная международная социальная платформа, где люди общаются на разных языках, заводят друзей и сообщества, ведут личный ежедневник, играют, пользуются биржей услуг и инструментами для авторов. Вход нужен только для личных действий; описание приложения доступно без регистрации."
            : "HiMeet is a public international social platform where people communicate across languages, make friends and communities, keep a private diary, play games, use a services marketplace and creator tools. Sign-in is only needed for personal actions; this app overview is available without an account."} />
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-white/5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Общение и сообщества" : "Communication and communities"}</h3>
            <SectionDescription className="mt-1" textClassName="text-sm leading-6 text-slate-600 dark:text-slate-300" text={ru
                ? "Переведённые сообщения и звонки, профили, лента, сообщества, знакомства 18+ и игры в одном приложении."
                : "Translated messaging and calls, profiles, a feed, communities, 18+ dating and games in one app."} />
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-white/5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Ежедневник и цифровые сервисы" : "Diary and digital services"}</h3>
            <SectionDescription className="mt-1" textClassName="text-sm leading-6 text-slate-600 dark:text-slate-300" text={ru
                ? "Личные планы, заметки и календарь, объявления, биржа услуг и цифровые возможности внутри аккаунта HiMeet."
                : "Personal plans, notes and a calendar, listings, a services marketplace and digital opportunities inside a HiMeet account."} />
          </div>
          <div className="rounded-xl bg-slate-50 p-4 dark:bg-white/5">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Инструменты авторов и YouTube" : "Creator tools and YouTube"}</h3>
            <SectionDescription className="mt-1" textClassName="text-sm leading-6 text-slate-600 dark:text-slate-300" text={ru
                ? "Автор может добровольно подключить свой YouTube-канал через Google OAuth, чтобы публиковать выбранные видео и читать данные канала. Доступ используется только для этих функций."
                : "Creators may voluntarily connect their own YouTube channel through Google OAuth to publish videos they select and read channel information. This access is used only for those features."} />
          </div>
        </div>
        <p className="mt-4 text-sm font-semibold text-slate-700 dark:text-slate-200">
          <Link href="/privacy/" prefetch={false} className="underline decoration-violet-400 underline-offset-2 hover:text-violet-700">{ru ? "Политика конфиденциальности" : "Privacy Policy"}</Link>
          {" · "}
          <Link href="/terms/" prefetch={false} className="underline decoration-violet-400 underline-offset-2 hover:text-violet-700">{ru ? "Условия использования" : "Terms of Use"}</Link>
        </p>
      </section>

      <section aria-label={ru ? "Новости, баннеры и полезная информация" : "News and live information"} className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(190px,0.82fr)_minmax(0,1.7fr)_minmax(210px,0.9fr)]">
        <aside className="min-w-0 space-y-4" aria-label={ru ? "Интересное" : "Discover"}>
          <a href="https://himeet.online/#hm-world-services" className="group relative block min-h-44 overflow-hidden rounded-2xl border border-violet-200/50 bg-slate-900 shadow-lg">
            <img src="https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=700&auto=format&fit=crop&q=80" alt="" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
            <div className="relative flex min-h-44 flex-col justify-end p-4 text-white">
              <span className="text-[10px] font-bold uppercase tracking-[.18em] text-violet-200">HiMeet World</span>
              <strong className="mt-1 text-lg leading-tight">{ru ? "Откройте мир HiMeet" : "Explore HiMeet World"}</strong>
              <span className="mt-2 text-xs font-semibold">{ru ? "Общение без границ →" : "Connect without borders →"}</span>
            </div>
          </a>
          <div className="rounded-2xl border border-violet-200/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">📻 {ru ? "Слушать радио" : "Listen to radio"}</h3>
            {radioLoading ? <p className="text-xs text-slate-500">{ru ? "Ищем местные радиостанции…" : "Finding local radio stations…"}</p> : radioStations.length ? (
              <div className="space-y-3">
                {radioStations.map((station) => (
                  <div key={station.stationuuid} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                    <a href={station.homepage || station.url_resolved} target="_blank" rel="noreferrer" className="mb-2 flex items-center justify-between gap-2 text-sm font-bold text-slate-800 hover:text-violet-700 dark:text-slate-100">
                      <span className="min-w-0 truncate">{station.name}</span><span aria-hidden="true">↗</span>
                    </a>
                    <audio controls preload="none" src={station.url_resolved} className="h-9 w-full" aria-label={station.name}
                      onPlay={() => { void fetch(`https://de1.api.radio-browser.info/json/url/${encodeURIComponent(station.stationuuid)}`).catch(() => undefined); }} />
                  </div>
                ))}
              </div>
            ) : <p className="text-xs text-slate-500">{radioError
              ? (ru ? "Не удалось загрузить местное радио. Попробуйте позже." : "Local radio is temporarily unavailable.")
              : (ru ? "Разрешите местоположение, чтобы найти радио рядом." : "Allow location access to find nearby radio.")}</p>}
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{ru ? "Станции подобраны по региону и стране." : "Stations are selected by region and country."}</p>
          </div>
          <HomeAdSlot placement="left-top" lang={lang} />
        </aside>

        <div className="min-w-0 space-y-4">
          <WorldNewsBlock lang={lang || "en"} limit={10} />
          <div><HomeAdSlot placement="center-feed" lang={lang} /></div>
        </div>

        <aside className="min-w-0 space-y-4" aria-label={ru ? "Погода и курсы валют" : "Weather and exchange rates"}>
          <BallSortDaily />
          <section className="overflow-hidden rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-500 to-indigo-600 p-4 text-white shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold">{ru ? "Погода рядом" : "Local weather"}</h2>
              <span className="text-xl">🌤️</span>
            </div>
            {weather ? <><div className="mt-3 text-4xl font-black tabular-nums">{weather.temperature}°C</div><p className="mt-1 text-xs text-white/85">{weather.city}</p></> : <p className="mt-4 text-sm text-white/85">{weatherError ? (ru ? "Погода временно недоступна" : "Weather unavailable") : (ru ? "Определяем погоду…" : "Getting local weather…")}</p>}
            <p className="mt-3 text-[10px] text-white/70">{ru ? "Данные Open-Meteo" : "Data by Open-Meteo"}</p>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Курсы валют" : "Exchange rates"}</h2>
              <span className="text-lg">💱</span>
            </div>
            <p className="mb-3 text-[11px] text-slate-500 dark:text-slate-400">{ru ? "За 1 EUR" : "Per 1 EUR"}</p>
            <div className="grid grid-cols-2 gap-x-5 gap-y-3">
              {(["USD", "GBP", "CHF", "PLN", "CNY", "JPY"] as const).map((currency) => <div key={currency} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 dark:border-white/10">
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{currency}</span>
                <span className="mono text-sm font-bold text-slate-900 dark:text-white">{rates?.[currency] ? rates[currency].toFixed(3) : "—"}</span>
              </div>)}
            </div>
            <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">{ratesDate
              ? (ru ? "Данные на " : "Reference date: ") + ratesDate
              : ratesError
                ? (ru ? "Курсы временно недоступны" : "Exchange rates temporarily unavailable")
                : (ru ? "Загрузка курсов…" : "Loading exchange rates…")} · Frankfurter</p>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">{ru ? "Криптовалюты" : "Crypto prices"}</h2>
              <span className="text-lg">₿</span>
            </div>
            <div className="space-y-3">
              {CRYPTO_ASSETS.map((asset) => <div key={asset.symbol} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2 last:border-0 dark:border-white/10">
                <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{asset.name} <span className="text-xs text-slate-500">{asset.symbol}</span></span>
                <span className="mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                  {cryptoPrices?.[asset.symbol] ? cryptoPrices[asset.symbol].toLocaleString(lang || "en", { style: "currency", currency: "USD", maximumFractionDigits: 2 }) : "—"}
                </span>
              </div>)}
            </div>
            <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
              {cryptoUpdatedAt
                ? (ru ? "Обновлено " : "Updated ") + new Date(cryptoUpdatedAt).toLocaleTimeString(lang || "en", { hour: "2-digit", minute: "2-digit" })
                : (cryptoError ? (ru ? "Котировки временно недоступны" : "Crypto quotes unavailable") : (ru ? "Загрузка котировок…" : "Loading crypto quotes…"))}
              {" · CoinGecko / Coinbase · "}{ru ? "автообновление раз в минуту" : "refreshes every minute"}
            </p>
          </section>
          <HomeAdSlot placement="right-sidebar" lang={lang} />
          <a href="https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html" target="_blank" rel="noreferrer" className="block rounded-2xl border border-violet-200/60 bg-violet-50/80 p-4 text-sm font-bold text-violet-900 transition hover:bg-violet-100 dark:border-violet-300/15 dark:bg-violet-400/10 dark:text-violet-100">{ru ? "Другие финансовые новости и курсы →" : "More financial data →"}</a>
        </aside>
      </section>

      <section aria-labelledby="hm-world-services">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">HiMeet ecosystem</p>
            <h2 id="hm-world-services" className="text-xl font-black text-slate-900 dark:text-white">{ru ? "Сервисы HiMeet" : "Explore HiMeet"}</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{ru ? "Действующие разделы платформы" : "Available platform sections"}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((item) => (
            <article key={item.href} className="hm-world-service group flex min-h-36 flex-col rounded-2xl border border-violet-200/70 bg-white/90 p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-lg dark:border-white/10 dark:bg-slate-900/80">
              <div className="flex items-center justify-between">
                <span className="text-2xl" aria-hidden="true">{item.icon}</span>
                <Link href={item.href} className="text-xs font-bold text-violet-700 group-hover:underline dark:text-violet-300">{ru ? item.label[0] : item.label[1]} ↗</Link>
              </div>
              <h3 className="mt-3 font-extrabold text-slate-900 dark:text-white"><Link href={item.href}>{ru ? item.title[0] : item.title[1]}</Link></h3>
              <SectionDescription className="mt-1" textClassName="text-sm leading-5 text-slate-600 dark:text-slate-300" text={ru ? item.description[0] : item.description[1]} />
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="hm-world-next" className="hm-world-next-panel rounded-2xl border border-dashed border-violet-300 bg-violet-50/70 p-4 dark:border-violet-300/20 dark:bg-violet-950/20 sm:p-5">
        <div className="mb-3">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-violet-600 dark:text-violet-300">{ru ? "Следующие модули" : "Coming next"}</p>
          <h2 id="hm-world-next" className="text-lg font-black text-slate-900 dark:text-white">{ru ? "Строим единый портал" : "Building one connected portal"}</h2>
          <SectionDescription className="mt-1" textClassName="text-sm text-slate-600 dark:text-slate-300" text={ru ? "Эти направления предусмотрены архитектурой и будут подключаться поэтапно. Пока они не представлены как работающие функции." : "These modules are planned in the architecture and will be connected step by step. They are not presented as live features yet."} />
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {FUTURE.map(([icon, ruTitle, enTitle, ruDescription]) => (
            <div key={enTitle} className="rounded-xl bg-white/80 p-3 dark:bg-white/5">
              <div className="text-xl" aria-hidden="true">{icon}</div>
              <h3 className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{ru ? ruTitle : enTitle}</h3>
              <SectionDescription className="mt-1" textClassName="text-xs leading-5 text-slate-600 dark:text-slate-300" text={ru ? ruDescription : ({
                "World news": "Country and topic news with original sources and translation.",
                "Unified smart search": "Search inside HiMeet and across the open web.",
                "HiMeet Browser": "Safe browsing of external websites and translation of accessible content.",
                "Countries": "Country pages with public information, creators and communities."
              } as Record<string, string>)[enTitle]} />
              <span className="mt-2 inline-flex rounded-full bg-violet-100 px-2 py-1 text-[10px] font-bold text-violet-800 dark:bg-violet-400/15 dark:text-violet-200">{enTitle === "Unified smart search" ? (ru ? "Открыть" : "Open") : (ru ? "В разработке" : "Planned")}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
