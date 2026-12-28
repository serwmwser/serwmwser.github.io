"use client";
// Каталог сообществ: поиск, категории, фильтр как на Skool (цена, тип, сортировка, язык), карточки. «HiMeet» всегда первым.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import UnifiedProfileDock from "@/components/UnifiedProfileDock";
import CommunityCard from "@/components/CommunityCard";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { BASE } from "@/lib/urls";
import { communityUrl, listCommunities, listFilters, MAIN_SLUG, myCommunities, type Category, type Community, type Language } from "@/lib/communities";

type Price = "" | "free" | "paid" | "trial";
type Kind = "" | "closed" | "open";
type Sort = "trending" | "top";
const CHIPS_SHOWN = 12;

/** Кружок-переключатель: повторное нажатие на выбранный вариант снимает выбор */
function Radio({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex items-center gap-2 py-1.5 text-left text-sm">
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${on ? "border-blue-500" : "border-black/30 dark:border-white/40"}`}>
        {on && <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />}
      </span>
      {children}
    </button>
  );
}

export default function CommunitiesPage() {
  const { lang } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";

  const [all, setAll] = useState<Community[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [langs, setLangs] = useState<Language[]>([]);
  const [mine, setMine] = useState<Community[]>([]);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [price, setPrice] = useState<Price>("");
  const [kind, setKind] = useState<Kind>("");
  const [sort, setSort] = useState<Sort>("trending");
  const [lg, setLg] = useState(""); // выбранный язык каталога; пусто = все языки
  const [filterOpen, setFilterOpen] = useState(false);
  const [moreCats, setMoreCats] = useState(false);
  const [failed, setFailed] = useState(false);
  const fRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get("q") || "";
    if (initialQuery) setQ(initialQuery.slice(0, 40));
  }, []);

  useEffect(() => {
    listCommunities(token || "").then(setAll).catch(() => setFailed(true));
    listFilters().then((f) => { setCats(f.categories); setLangs(f.languages); }).catch(() => { /* без категорий каталог тоже работает */ });
  }, [token]);
  useEffect(() => {
    if (!token) { setMine([]); return; }
    myCommunities(token).then(setMine).catch(() => setMine([]));
  }, [token]);
  // панель фильтра закрывается нажатием вне её и клавишей Esc
  useEffect(() => {
    if (!filterOpen) return;
    const down = (e: MouseEvent | TouchEvent) => { if (fRef.current && !fRef.current.contains(e.target as Node)) setFilterOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setFilterOpen(false); };
    document.addEventListener("mousedown", down); document.addEventListener("touchstart", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("touchstart", down); document.removeEventListener("keydown", key); };
  }, [filterOpen]);

  const catMap = useMemo(() => Object.fromEntries(cats.map((c) => [c.slug, c])) as Record<string, Category>, [cats]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = (all || []).filter((c) => {
      if (cat && !c.categories.includes(cat)) return false;
      if (price === "free" && c.paid) return false;
      if (price === "paid" && !c.paid) return false;
      if (price === "trial" && !c.trial) return false;
      if (kind && c.visibility !== kind) return false;
      if (lg && c.language && c.language !== lg) return false; // многоязычные (без языка) видны при любом выборе
      if (s && !(c.name.toLowerCase().includes(s) || c.descr.toLowerCase().includes(s) || c.slug.includes(s))) return false;
      return true;
    });
    return [...list].sort((a, b) => (a.slug === MAIN_SLUG ? -1 : b.slug === MAIN_SLUG ? 1 : sort === "trending" ? b.recent - a.recent || b.members - a.members : b.members - a.members || b.created - a.created));
  }, [all, q, cat, price, kind, lg, sort]);

  const chipCats = moreCats ? cats : cats.slice(0, CHIPS_SHOWN);
  const filtersOn = (price ? 1 : 0) + (kind ? 1 : 0) + (lg ? 1 : 0) + (sort !== "trending" ? 1 : 0);
  const reset = () => { setPrice(""); setKind(""); setLg(""); setSort("trending"); };
  const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" className={`chip ${on ? "chip-on" : ""}`} onClick={onClick}>{children}</button>
  );

  return (
    <>
      <Header />
      <SiteNav />
      <main className="hm-community-catalog mx-auto max-w-7xl px-3 pt-6 pb-12 space-y-6">
        <div className="hm-communities-with-profile"><div className="min-w-0 space-y-6">
        <header className="hm-community-catalog-hero text-center space-y-2">
          <h1 className="hm-community-catalog-title text-3xl sm:text-5xl font-extrabold">{ru ? "Найдите своё сообщество" : "Discover communities"}</h1>
          <p className="text-sm sm:text-base opacity-85">
            {ru ? "или " : "or "}
            <Link href={`${BASE}/communities/new/`} className="underline font-semibold" style={{ color: "#2563eb" }}>{ru ? "создайте своё" : "create your own"}</Link>
          </p>
        </header>

        <div className="mx-auto max-w-2xl">
          <label className="hm-community-search card !p-0 flex items-center gap-2 px-4">
            <span aria-hidden className="opacity-60">🔍</span>
            <input
              value={q} onChange={(e) => setQ(e.target.value)} type="search" maxLength={40}
              placeholder={ru ? "Поиск по сообществам" : "Search for anything"}
              className="w-full bg-transparent py-3.5 outline-none text-base" aria-label={ru ? "Поиск" : "Search"}
            />
          </label>
        </div>

        {mine.length > 0 && (
          <section aria-label={ru ? "Мои сообщества" : "My communities"} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold">{ru ? "Мои:" : "Mine:"}</span>
            {mine.map((c) => <Link key={c.slug} href={communityUrl(c.slug)} className="chip">{catMap[c.category]?.icon || "✨"} {c.name}</Link>)}
          </section>
        )}

        <section aria-label={ru ? "Категории" : "Categories"} className="hm-community-categories flex flex-wrap items-center justify-center gap-2">
          <Chip on={cat === ""} onClick={() => setCat("")}>🔥 {ru ? "Все" : "All"}</Chip>
          {chipCats.map((c) => <Chip key={c.slug} on={cat === c.slug} onClick={() => setCat(cat === c.slug ? "" : c.slug)}>{c.icon} {ru ? c.ru : c.en}</Chip>)}
          {cats.length > CHIPS_SHOWN && <Chip on={false} onClick={() => setMoreCats((v) => !v)}>{moreCats ? (ru ? "Меньше…" : "Less…") : (ru ? "Ещё…" : "More…")}</Chip>}

          <div ref={fRef} className="relative">
            <button type="button" className={`chip ${filtersOn || filterOpen ? "chip-on" : ""}`} aria-expanded={filterOpen} onClick={() => setFilterOpen((v) => !v)}>
              ⚙ {ru ? "Фильтр" : "Filter"}{filtersOn ? ` · ${filtersOn}` : ""}
            </button>
            {filterOpen && (
              <div role="dialog" aria-label={ru ? "Фильтр" : "Filter"} className="card absolute right-0 top-full mt-2 z-30 w-[min(92vw,26rem)] !p-4 shadow-xl text-left space-y-4">
                <div className="grid grid-cols-3 gap-3" role="radiogroup">
                  <div>
                    <div className="font-bold mb-1">{ru ? "Цена" : "Price"}</div>
                    <Radio on={price === "free"} onClick={() => setPrice(price === "free" ? "" : "free")}>{ru ? "Бесплатные" : "Free"}</Radio>
                    <Radio on={price === "paid"} onClick={() => setPrice(price === "paid" ? "" : "paid")}>{ru ? "Платные" : "Paid"}</Radio>
                    <Radio on={price === "trial"} onClick={() => setPrice(price === "trial" ? "" : "trial")}>{ru ? "Пробный период" : "Free trial"}</Radio>
                  </div>
                  <div>
                    <div className="font-bold mb-1">{ru ? "Тип" : "Type"}</div>
                    <Radio on={kind === "closed"} onClick={() => setKind(kind === "closed" ? "" : "closed")}>{ru ? "Закрытые" : "Private"}</Radio>
                    <Radio on={kind === "open"} onClick={() => setKind(kind === "open" ? "" : "open")}>{ru ? "Открытые" : "Public"}</Radio>
                  </div>
                  <div>
                    <div className="font-bold mb-1">{ru ? "Сортировка" : "Sort"}</div>
                    <Radio on={sort === "trending"} onClick={() => setSort("trending")}>{ru ? "Популярные сейчас" : "Trending"}</Radio>
                    <Radio on={sort === "top"} onClick={() => setSort("top")}>{ru ? "Лучшие" : "Top"}</Radio>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-sm font-bold" htmlFor="lg">{ru ? "Язык" : "Language"}</label>
                  <select id="lg" value={lg} onChange={(e) => setLg(e.target.value)} className="rounded-xl border border-black/15 dark:border-white/20 bg-transparent px-3 py-2 text-sm">
                    <option value="">{ru ? "Все языки" : "All languages"}</option>
                    {langs.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                  </select>
                </div>
                {filtersOn > 0 && <button type="button" className="text-sm underline opacity-80" onClick={reset}>{ru ? "Сбросить фильтр" : "Reset filter"}</button>}
              </div>
            )}
          </div>
        </section>

        {failed && <div className="card text-center text-sm">{ru ? "Не удалось загрузить сообщества. Попробуйте обновить страницу." : "Could not load communities. Try refreshing the page."}</div>}
        {!failed && all === null && <div className="text-center text-sm opacity-70">{ru ? "Загрузка…" : "Loading…"}</div>}
        {all !== null && shown.length === 0 && (
          <div className="card text-center text-sm space-y-2">
            <p>{ru ? "Ничего не нашлось. Попробуйте другую категорию или " : "Nothing found. Try another category or "}
              <Link href={`${BASE}/communities/new/`} className="underline">{ru ? "создайте такое сообщество сами" : "create this community yourself"}</Link>.</p>
          </div>
        )}
        <section className="hm-community-results grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={ru ? "Сообщества" : "Communities"}>
          {shown.map((c) => <CommunityCard key={c.slug} c={c} cats={catMap} />)}
        </section>

        <section className="card space-y-3" aria-label={ru ? "Онлайн-сообщества HiMeet" : "HiMeet online communities"}>
          <h2 className="text-xl font-bold">{ru ? "Международные онлайн-сообщества по интересам" : "International online communities by interest"}</h2>
          <p className="text-sm opacity-90">{ru
            ? "Находите тематические сообщества, знакомьтесь с участниками и обсуждайте общие интересы. В каталоге HiMeet можно искать открытые и закрытые группы, выбирать категории, язык и бесплатный или платный формат. Если подходящей группы нет, создайте собственное сообщество."
            : "Discover interest-based online communities, meet members and discuss shared topics. The HiMeet directory lets you explore public and private groups, choose categories and languages, and find free or paid communities. If you cannot find the right group, create your own."}</p>
          <p className="text-sm opacity-90">{ru
            ? "Сообщества — часть международной социальной платформы HiMeet: участники могут общаться, знакомиться, пользоваться личными сообщениями с переводом и находить другие разделы платформы."
            : "Communities are part of the wider HiMeet social platform: members can connect, meet people, use private messaging with translation and explore other areas of the service."}</p>
          <h3 className="font-semibold">{ru ? "Частые вопросы о сообществах" : "Community FAQ"}</h3>
          <div className="space-y-2 text-sm">
            {(ru ? [
              ["Как найти сообщество по интересам?", "Выберите категорию или воспользуйтесь поиском по названию и описанию. Можно дополнительно отфильтровать группы по языку, типу доступа и цене."],
              ["Можно ли создать своё онлайн-сообщество?", "Да. Перейдите в раздел создания сообщества, укажите название, описание и настройки доступа."],
              ["Есть ли бесплатные и закрытые сообщества?", "В каталоге доступны фильтры бесплатных, платных, открытых и закрытых сообществ. Условия участия задаёт создатель группы."],
              ["Можно ли общаться с участниками из других стран?", "Да. HiMeet объединяет участников из разных стран; для личной переписки доступен чат с переводом сообщений."]
            ] : [
              ["How do I find an online community by interest?", "Choose a category or search community names and descriptions. You can also filter groups by language, access type and price."],
              ["Can I create my own online community?", "Yes. Open the community creation page and add a name, description and access settings."],
              ["Are there free and private communities?", "The directory includes filters for free, paid, public and private communities. The creator sets the membership terms."],
              ["Can I connect with members in other countries?", "Yes. HiMeet brings together members internationally, and private chat includes message translation."]
            ]).map(([q,a]) => <details key={q} className="rounded-xl border border-black/10 dark:border-white/10 p-3"><summary className="font-semibold cursor-pointer">{q}</summary><p className="mt-2 opacity-85">{a}</p></details>)}
          </div>
          <p className="text-sm"><Link href="/chat-with-translation/" className="underline">{ru ? "Чат с автоматическим переводом" : "Chat with automatic translation"}</Link> · <Link href="/profiles/" className="underline">{ru ? "Профили участников" : "Member profiles"}</Link></p>
          <div className="mt-3 border-t border-current/10 pt-3 space-y-2">
            <h3 className="font-semibold">{ru ? "Другие возможности HiMeet" : "Explore more on HiMeet"}</h3>
            <p className="text-sm opacity-85">{ru
              ? "HiMeet — международная Web3 social super app: здесь можно общаться в мессенджере с переводом, знакомиться, создавать сообщества, пользоваться криптоэкосистемой и TCH, играть, создавать NFT, размещать объявления и услуги, вести ежедневник."
              : "HiMeet is an international Web3 social super app: chat in a translated messenger, meet new people, create communities, use the crypto ecosystem and TCH, play games, create NFTs, publish classifieds and services, and keep a personal diary."}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
              <Link href="/find-friends/" className="underline">{ru ? "Найти друзей" : "Find friends"}</Link>
              <Link href="/dating/" className="underline">{ru ? "Знакомства 18+" : "Dating 18+"}</Link>
              <Link href="/ads/" className="underline">{ru ? "Объявления" : "Classifieds"}</Link>
              <Link href="/crypto/" className="underline">{ru ? "Криптосообщество" : "Crypto community"}</Link>
              <Link href="/nft/" className="underline">{ru ? "NFT Studio" : "NFT Studio"}</Link>
            </div>
          </div>
        </section>

        <section className="card space-y-3" aria-label={ru ? "Заработок и возможности HiMeet" : "Earning and HiMeet features"}>
          <h2 className="text-lg font-bold">{ru ? "Развивайте сообщество и открывайте возможности HiMeet" : "Grow your community and explore HiMeet"}</h2>
          <p className="text-sm opacity-85">{ru
            ? "Создатели могут развивать бесплатные и платные сообщества в международной Web3-платформе. HiMeet также объединяет мессенджер с переводом, услуги, цифровые товары и токен TCH. Вознаграждения TCH доступны только за предусмотренные правилами активности; доход не гарантируется."
            : "Creators can grow free and paid communities on an international Web3 platform. HiMeet also brings together translated messaging, services, digital products and the TCH token. TCH rewards apply only to activities eligible under platform rules; earnings are not guaranteed."}</p>
          <nav className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label={ru ? "Связанные разделы" : "Related sections"}>
            <Link href="/token/" className="underline font-semibold">{ru ? "Токен TCH" : "TCH token"}</Link>
            <Link href="/earn-crypto-without-trading/" className="underline font-semibold">Earn — {ru ? "5 способов заработка" : "5 ways to earn"}</Link>
            <Link href="/services/" className="underline">{ru ? "Маркетплейс услуг" : "Services marketplace"}</Link>
            <Link href="/crypto/" className="underline">Crypto Community</Link>
            <Link href="/nft/" className="underline">NFT Studio</Link>
          </nav>
        </section>

        </div><UnifiedProfileDock /></div>
        <SiteFooter />
      </main>
    </>
  );
}
