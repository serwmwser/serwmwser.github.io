"use client";
import LoginPrompt from "@/components/LoginPrompt";
import SectionsGrid from "@/components/SectionsGrid";
import { Suspense, useCallback, useEffect, useRef, useState, Fragment } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import PageShell from "@/components/PageShell";
import Avatar, { mediaUrl } from "@/components/Avatar";
import OnlineDot from "@/components/OnlineDot";
import PostCard from "@/components/PostCard";
import TranslatableText from "@/components/TranslatableText";
import MailPanel from "@/components/MailPanel";
import TchPanel from "@/components/TchPanel";
import PeopleSearch from "@/components/PeopleSearch";
import ReportButton from "@/components/ReportButton";
import CallButton from "@/components/CallButton";
import ContactButton from "@/components/ContactButton";
import DailyQuests, { PlayerBadges } from "@/components/DailyQuests";
import { useMailUnread } from "@/lib/mail";
import ShareMenu from "@/components/ShareMenu";
import InviteFriend from "@/components/InviteFriend";
import PushToggle from "@/components/PushToggle";
import AdminPanel from "@/components/AdminPanel";
import PostComposer, { uploadImage } from "@/components/PostComposer";
import { useApp } from "@/lib/ctx";
import { shortAddr, API_URL } from "@/lib/config";
import { absoluteUrl, profileUrl, ROUTES } from "@/lib/urls";
import LinkLogin from "@/components/LinkLogin";
import { ShareLink, SocialLinks } from "@/components/SocialLinks";
import { SOCIAL_PLATFORMS } from "@/lib/socialPlatforms";
import QrButton from "@/components/QrCode";
import { modMe } from "@/lib/mod";
import { myBook, bookDownloadUrl, type BookOrder } from "@/lib/book";
import { errText, follow, getFeed, getPosts, getUser, INTERESTS, LANGS, saveProfile, useSocial, type SPost, type SUser } from "@/lib/social";

type Tab = "posts" | "media" | "feed" | "mail" | "tch" | "people" | "purchases" | "services";
type ProfileService = {id:number;kind:"service"|"task";category:string;title:string;body:string;price:number|null;currency:string;created:number;photos?:string[];owner:{address:string;name:string;avatar:string}};

function Profile() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const router = useRouter();
  const sp = useSearchParams();

  // Static export cannot generate server metadata from query parameters.
  // Set public-profile SEO metadata after hydration; all account/private tabs stay noindex.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = (params.get("name") || "").trim();
    const publicProfile =
      /^[a-z0-9_-]{2,40}$/i.test(name) &&
      Array.from(params.keys()).every((key) => key === "name");

    document.title = publicProfile ? `@${name} — Public Profile | HiMeet` : "HiMeet Profile";

    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = publicProfile ? "index,follow" : "noindex,follow";

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = publicProfile
      ? `https://himeet.online/u/?name=${encodeURIComponent(name)}`
      : "https://himeet.online/u/";
  }, []);
  const s = useSocial();
  const mailUnread = useMailUnread(s.token);
  const asked = (sp.get("name") || "").toLowerCase();
  const target = asked || s.me?.name || "";

  const [u, setU] = useState<SUser | null>(null);
  const [isMod, setIsMod] = useState(false); // кнопка «Модерация» видна только модератору (проверка на сервере)
  useEffect(() => {
    if (!s.token) { setIsMod(false); return; }
    let alive = true;
    modMe(s.token).then((a) => { if (alive) setIsMod(a); }).catch(() => { if (alive) setIsMod(false); });
    return () => { alive = false; };
  }, [s.token]);
  const [missing, setMissing] = useState(false);
  const [tab, setTab] = useState<Tab>(sp.get("tab") === "mail" ? "mail" : sp.get("tab") === "tch" ? "tch" : sp.get("tab") === "people" ? "people" : sp.get("tab") === "purchases" ? "purchases" : "posts");
  const [posts, setPosts] = useState<SPost[]>([]);
  const [serviceListings, setServiceListings] = useState<ProfileService[]>([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [bookOrders, setBookOrders] = useState<BookOrder[]>([]);
  const [bookLoading, setBookLoading] = useState(false);
  const [bookError, setBookError] = useState("");
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [composer, setComposer] = useState(false);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ name: "", bio: "", country: "", link: "", avatar: "", banner: "", langs: [] as string[], interests: [] as string[], socials: {} as Record<string, string> }); // HiMeet langs

  useEffect(() => {
    setMissing(false);
    if (!target) { setU(null); return; }
    let alive = true; // смена кошелька могла уже сменить цель, пока грузился старый профиль
    getUser(target, s.token).then((x) => { if (alive) setU(x); }).catch(() => { if (alive) { setU(null); setMissing(true); } });
    return () => { alive = false; };
  }, [target, s.token]);

  // Обновляем присутствие открытого чужого профиля, чтобы зелёный статус не оставался после выхода пользователя.
  useEffect(() => {
    if (!target || u?.me) return;
    let alive = true;
    const refreshPresence = () => {
      if (document.visibilityState === "hidden") return;
      getUser(target, s.token).then((fresh) => {
        if (alive) setU((current) => current ? { ...current, presence: fresh.presence } : current);
      }).catch(() => {});
    };
    const timer = setInterval(refreshPresence, 15000);
    document.addEventListener("visibilitychange", refreshPresence);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshPresence);
    };
  }, [target, s.token, u?.me]);

  const load = useCallback(async (reset: boolean) => {
    if (!target) return;
    setLoading(true);
    try {
      const before = reset || !posts.length ? 0 : posts[posts.length - 1].id;
      const page = tab === "feed" ? await getFeed(s.token, before) : await getPosts(target, before, s.token);
      setPosts((a) => (reset ? page : [...a, ...page]));
      setMore(page.length >= 20);
    } catch { if (reset) setPosts([]); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, tab, s.token, posts]);
  useEffect(() => { setPosts([]); setMore(false); if (target && tab !== "mail" && tab !== "tch" && tab !== "people" && (tab !== "feed" || s.token)) load(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [target, tab, s.token]);

  useEffect(() => {
    if (tab !== "services" || !u?.addr) { if (tab !== "services") setServiceListings([]); return; }
    let alive = true;
    setServicesLoading(true);
    fetch(`${API_URL}/api/services/list?owner=${encodeURIComponent(u.addr)}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => { if (alive) setServiceListings((j.items || []).filter((x: ProfileService) => x.kind === "service")); })
      .catch(() => { if (alive) setServiceListings([]); })
      .finally(() => { if (alive) setServicesLoading(false); });
    return () => { alive = false; };
  }, [tab, u?.addr]);
  useEffect(() => {
    if (!u?.me || tab !== "purchases" || !s.token) return;
    let alive = true;
    setBookLoading(true); setBookError("");
    myBook(s.token).then((data) => { if (alive) setBookOrders(data.orders); })
      .catch(() => { if (alive) setBookError(ru ? "Не удалось загрузить покупки. Попробуйте обновить раздел." : "Could not load purchases. Please retry."); })
      .finally(() => { if (alive) setBookLoading(false); });
    return () => { alive = false; };
  }, [u?.me, tab, s.token, ru]);

  const doFollow = async () => {
    if (!u) return;
    try { const t = s.token || (await s.signIn()); setU(await follow(t, u.name, !u.follows)); } catch (e) { toast(errText(e, ru), "err"); }
  };
  const startEdit = () => { if (!u) return; setF({ name: u.name, bio: u.bio, country: u.country, link: u.link, avatar: u.avatar, banner: u.banner, langs: u.langs ?? [], interests: u.interests ?? [], socials: { ...(u.socials ?? {}) } }); setEdit(true); };
  const autoEdit = useRef(false); // ссылка /u/?edit=1 из кабинета сразу открывает редактор
  useEffect(() => { if (u?.me && sp.get("edit") === "1" && !autoEdit.current) { autoEdit.current = true; startEdit(); } }, [u]); // eslint-disable-line react-hooks/exhaustive-deps
  const upImg = async (k: "avatar" | "banner", file?: File) => {
    if (!file) return;
    try { const t = s.token || (await s.signIn()); const p = await uploadImage(t, file); setF((x) => ({ ...x, [k]: p })); }
    catch (e) { toast((e as Error).message === "bad_image" ? (ru ? "Нужна картинка JPG, PNG или WebP" : "Use a JPG, PNG or WebP image") : errText(e, ru), "err"); }
  };
  const save = async () => {
    setBusy(true);
    try {
      const t = s.token || (await s.signIn());
      const nu = await saveProfile(t, { ...f, name: f.name.trim().toLowerCase() });
      s.setMe(nu); setU(nu); setEdit(false);
      toast(ru ? "Профиль сохранён" : "Profile saved", "ok");
      if (nu.name !== target) router.replace(profileUrl(nu.name));
    } catch (e) { toast(errText(e, ru), "err"); }
    finally { setBusy(false); }
  };

  // нет ника в адресе и не вошли
  if (!target) {
    return <><LoginPrompt text={ru ? "Войдите, чтобы открыть свой профиль: подключите кошелёк, вход выполнится автоматически." : "Connect your wallet to open your profile: sign-in happens automatically."} /><SectionsGrid /></>;
  }
  if (missing) return <section className="card text-center">{ru ? "Такого профиля нет." : "This profile does not exist."}</section>;
  if (!u) return <section className="card text-center opacity-70">…</section>;

  const shown = tab === "media" ? posts.filter((p) => p.media.length) : posts;
  const tabs: [Tab, string][] = [["posts", ru ? "Посты" : "Posts"], ["media", ru ? "Медиа" : "Media"], ["services", ru ? "🛠 Услуги" : "🛠 Services"], ...(u.me ? ([["feed", ru ? "Лента" : "Feed"]] as [Tab, string][]) : []), ...(u.me ? ([["mail", ru ? "📧 Почта" : "📧 Mail"], ["tch", "🪙 TCH"], ["people", ru ? "🌍 Люди" : "🌍 People"], ["purchases", ru ? "📚 Мои покупки" : "📚 My purchases"]] as [Tab, string][]) : [])];
  const banner = u.banner ? mediaUrl(u.banner) : "";

  return (
    <>
      <section className="hm-profile-hero card !p-0 overflow-hidden">
        <div className="hm-profile-banner h-32 sm:h-44" style={{ background: banner ? `center/cover url(${banner})` : "linear-gradient(120deg,#3b2a05,#c8962e 60%,#f5d36b)" }} />
        <div className="hm-profile-hero-body px-4 pb-4">
          <div className="hm-profile-actions-row flex items-end justify-between -mt-10">
            <div className="rounded-full p-1" style={{ background: "var(--bg, #fff)" }}><Avatar name={u.name} src={u.avatar} size={80} /></div>
            <div className="hm-profile-actions flex flex-wrap justify-end gap-2 pb-1">
              <ShareMenu url={absoluteUrl(profileUrl(u.name))} text={ru ? `@${u.name} на HiMeet: общаемся на любых языках, чат переводит сам` : `@${u.name} on HiMeet: chat in any language, translation built in`} label={ru ? "Поделиться профилем" : "Share profile"} className="btn btn-ghost !py-2" />
              {u.me ? (
                <>
                  <button type="button" className="btn btn-ghost !py-2" onClick={startEdit}>{ru ? "Редактировать" : "Edit profile"}</button>
                  <button type="button" className="btn btn-primary !py-2" onClick={() => setComposer((v) => !v)}>Post</button>
                  <button type="button" className="btn btn-ghost !py-2" onClick={s.signOut}>{ru ? "Выйти" : "Sign out"}</button>
                </>
              ) : (
                <>
                  <button type="button" className={u.follows ? "btn btn-ghost !py-2" : "btn btn-primary !py-2"} onClick={doFollow}>
                    {u.follows && u.followsMe ? (ru ? "👫 Друзья" : "👫 Friends") : u.follows ? (ru ? "Заявка отправлена" : "Request sent") : u.followsMe ? (ru ? "Принять в друзья" : "Accept friend") : ru ? "Добавить в друзья" : "Add friend"}
                  </button>
                  <button type="button" className="btn btn-primary !py-1 !px-2.5 !text-xs" onClick={() => router.push(`/messages?with=${encodeURIComponent(u.name)}`)}>✉ {ru ? "Написать" : "Message"}</button>
                  <CallButton name={u.name} className="!py-2" />
                  <ContactButton name={u.name} token={s.token} withLabel />
                  <ReportButton kind="user" name={u.name} token={s.token} className="btn btn-ghost !py-2 text-sm" />
                </>
              )}
            </div>
          </div>
          <h2 className="hm-profile-name mt-2 text-xl font-extrabold">@{u.name}</h2>
          {!u.me && <div className="mt-0.5"><OnlineDot presence={u.presence} ru={ru} /></div>}
          {u.bio && <TranslatableText text={u.bio} token={s.token || ""} className="mt-1" />}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <ShareLink url={absoluteUrl("/@" + u.name)} title={"@" + u.name + " · HiMeet"} />
            <QrButton url={absoluteUrl("/@" + u.name)} name={u.name} />
          </div>
          <SocialLinks socials={u.socials} />
          {/* HiMeet match: совпадение с вами по языкам и интересам */}
          {!u.me && s.me && (() => {
            const mine = [...(s.me.langs ?? []).map((c) => "l:" + c), ...(s.me.interests ?? []).map((c) => "i:" + c)];
            const theirs = [...(u.langs ?? []).map((c) => "l:" + c), ...(u.interests ?? []).map((c) => "i:" + c)];
            const common = mine.filter((x) => theirs.includes(x));
            if (!common.length) return null;
            const pct = Math.round((common.length / Math.min(mine.length, theirs.length)) * 100);
            const names = common.map((x) => x.startsWith("l:") ? (LANGS.find((l) => l[0] === x.slice(2))?.[ru ? 1 : 2] ?? x.slice(2)) : (INTERESTS.find((i) => i[0] === x.slice(2))?.[ru ? 2 : 3] ?? x.slice(2)));
            return <p className="mt-2 text-sm font-semibold" style={{ color: "#a855f7" }}>💞 {ru ? "Совпадение " : "Match "}{pct}%<span className="font-normal opacity-80"> · {ru ? "общее: " : "in common: "}{names.slice(0, 5).join(", ")}</span></p>;
          })()}
          {/* HiMeet interests */}
          {!!u.interests?.length && (
            <p className="mt-2 flex flex-wrap gap-2">
              {u.interests.map((c) => { const it = INTERESTS.find((x) => x[0] === c); return it ? <span key={c} className="chip">{it[1]} {ru ? it[2] : it[3]}</span> : null; })}
            </p>
          )}
          <p className="mt-2 text-sm opacity-70 flex flex-wrap gap-x-4 gap-y-1">
            {u.country && <span>📍 {u.country}</span>}
            {!!u.langs?.length && <span>🗣 {u.langs.map((c) => LANGS.find((l) => l[0] === c)?.[ru ? 1 : 2] ?? c).join(", ")}</span>}
            {u.link && <a href={u.link} target="_blank" rel="noopener noreferrer nofollow ugc" className="underline break-all">🔗 {u.link.replace(/^https:\/\//, "")}</a>}
            <span>📅 {ru ? "С " : "Joined "}{new Date(u.joined).toLocaleDateString(ru ? "ru-RU" : "en-US", { month: "long", year: "numeric" })}</span>
          </p>
          <p className="mt-2 text-sm"><b>{u.following}</b> {ru ? "Подписки" : "Following"} · <b>{u.followers}</b> {ru ? "Подписчики" : "Followers"} · <b>{u.posts}</b> {ru ? "Постов" : "Posts"}</p>
        </div>
      </section>

      {!edit && (u.me ? <DailyQuests token={s.token} signIn={s.signIn} /> : <PlayerBadges name={u.name} />)}
      {!edit && u.me && <AdminPanel token={s.token} />}
      {!edit && u.me && <PushToggle />}
      {!edit && u.me && <SectionsGrid force />}

      {edit && (
        <section className="hm-profile-editor card space-y-3">
          <h3 className="font-bold">{ru ? "Редактировать профиль" : "Edit profile"}</h3>
          <label className="block text-sm">{ru ? "Ник (латиница, цифры, _)" : "Name (letters, digits, _)"}
            <input className="mt-1 w-full rounded-lg border px-3 py-2 bg-transparent" value={f.name} maxLength={20} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </label>
          <label className="block text-sm">{ru ? "О себе" : "Bio"}
            <textarea className="mt-1 w-full rounded-lg border px-3 py-2 bg-transparent" rows={3} maxLength={160} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm">{ru ? "Страна" : "Country"}
              <input className="mt-1 w-full rounded-lg border px-3 py-2 bg-transparent" value={f.country} maxLength={40} onChange={(e) => setF({ ...f, country: e.target.value })} />
            </label>
            <label className="block text-sm">{ru ? "Ссылка (https://…)" : "Link (https://…)"}
              <input className="mt-1 w-full rounded-lg border px-3 py-2 bg-transparent" value={f.link} maxLength={120} onChange={(e) => setF({ ...f, link: e.target.value })} />
            </label>
          </div>
          <div className="space-y-2 text-sm">
            <div>{ru ? "Соцсети и контакты (визитка)" : "Socials & contacts (business card)"}</div>
            {SOCIAL_PLATFORMS.map((p) => (
              <input key={p.key} className="w-full rounded-lg border px-3 py-2 bg-transparent" placeholder={p.label + ": " + p.example} maxLength={120}
                value={f.socials[p.key] ?? ""} onChange={(e) => setF({ ...f, socials: { ...f.socials, [p.key]: e.target.value } })} />
            ))}
            <p className="text-xs opacity-60">{ru ? "Можно вставить своего Telegram-бота. Instagram (Meta) в России признан экстремистским и запрещён — указывайте на свой риск." : "You can add your Telegram bot. Instagram is banned in Russia (Meta is designated extremist) — add at your own risk."}</p>
          </div>
          <div className="text-sm">
            <div>{ru ? "Языки, на которых вы общаетесь" : "Languages you speak"}</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {LANGS.map(([code, nameRu, nameEn]) => {
                const on = f.langs.includes(code);
                return (
                  <button key={code} type="button" className={"chip " + (on ? "chip-on" : "")} aria-pressed={on}
                    onClick={() => setF({ ...f, langs: on ? f.langs.filter((x) => x !== code) : f.langs.length >= 8 ? f.langs : [...f.langs, code] })}>
                    {ru ? nameRu : nameEn}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="text-sm">
            <div>{ru ? "Интересы (до 8)" : "Interests (up to 8)"}</div>
            <div className="mt-1 flex flex-wrap gap-2">
              {INTERESTS.map(([code, emoji, nameRu, nameEn]) => {
                const on = f.interests.includes(code);
                return (
                  <button key={code} type="button" className={"chip " + (on ? "chip-on" : "")} aria-pressed={on}
                    onClick={() => setF({ ...f, interests: on ? f.interests.filter((x) => x !== code) : f.interests.length >= 8 ? f.interests : [...f.interests, code] })}>
                    {emoji} {ru ? nameRu : nameEn}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label className="block">{ru ? "Аватар" : "Avatar"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-xs" onChange={(e) => upImg("avatar", e.target.files?.[0])} />
              {f.avatar && <span className="text-xs text-emerald-500">✔ {ru ? "загружено" : "uploaded"}</span>}
            </label>
            <label className="block">{ru ? "Баннер" : "Banner"}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-xs" onChange={(e) => upImg("banner", e.target.files?.[0])} />
              {f.banner && <span className="text-xs text-emerald-500">✔ {ru ? "загружено" : "uploaded"}</span>}
            </label>
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" className="btn btn-ghost !py-2" onClick={() => setEdit(false)}>{ru ? "Отмена" : "Cancel"}</button>
            <button type="button" className="btn btn-primary !py-2" disabled={busy} onClick={save}>{busy ? "…" : ru ? "Сохранить" : "Save"}</button>
          </div>
        </section>
      )}

      {u.me && composer && (
        <PostComposer me={s.me} token={s.token} signIn={s.signIn} onClose={() => setComposer(false)}
          onPosted={(p) => { setPosts((a) => (tab === "feed" || tab === "posts" || p.media.length ? [p, ...a] : a)); setU((x) => (x ? { ...x, posts: x.posts + 1 } : x)); }} />
      )}

      <nav id="profile-tabs" className="hm-profile-tabs flex flex-wrap gap-2 scroll-mt-4" aria-label={ru ? "Разделы профиля" : "Profile sections"}>
        {tabs.map(([k, label], i) => (
          <Fragment key={k}>{/* HiMeet tabs */}
          <button type="button" onClick={() => setTab(k)} aria-pressed={tab === k} className={tab === k ? "btn btn-primary !py-2" : "btn btn-ghost !py-2"}>{label}{k === "mail" && mailUnread > 0 ? ` (${mailUnread > 99 ? "99+" : mailUnread})` : ""}</button></Fragment>
        ))}
        <a href={ROUTES.exchange} className="btn btn-ghost !py-2">🌍 {ru ? "Языковой обмен" : "Language exchange"}</a>
        <a href={ROUTES.home + "?tab=earn"} className="btn btn-ghost !py-2">💰 {ru ? "Заработок" : "Earn"}</a>
        {isMod && <a href="/admin/" className="btn btn-ghost !py-2">⚙ {ru ? "Модерация" : "Moderation"}</a>}
      </nav>

      {u.me && <LinkLogin />}

      {tab === "services" ? (
        <section className="hm-profile-panel card space-y-3">
          <h3 className="text-lg font-bold">{ru ? "🛠 Услуги этого профиля" : "🛠 Services by this profile"}</h3>
          {servicesLoading ? <p className="text-center opacity-60">…</p> : serviceListings.length ? serviceListings.map((item) => (
            <article key={item.id} className="rounded-xl border p-3 space-y-2">
              <div className="flex flex-wrap justify-between gap-2"><span className="chip">{item.category}</span><b>{item.price === null ? (ru ? "Цена по запросу" : "Price on request") : `${item.price} USDC`}</b></div>
              <TranslatableText as="h4" text={item.title} showToggle={false} textClassName="font-bold" />
              <TranslatableText text={item.body} textClassName="text-sm" />
              {!!item.photos?.length && <div className="grid grid-cols-3 gap-2">{item.photos.map((src) => <img key={src} src={API_URL + src} alt={item.title} className="w-full aspect-square object-cover rounded-lg" />)}</div>}
              <a className="btn btn-primary !py-2 inline-flex" href={`/services/?owner=${encodeURIComponent(item.owner.address)}`}>{ru ? "Заказать услугу · USDC" : "Order service · USDC"}</a>
            </article>
          )) : <p className="text-sm opacity-70">{ru ? "У этого профиля пока нет опубликованных услуг." : "This profile has no published services yet."}</p>}
        </section>
      ) : tab === "purchases" && u.me ? (
        <section className="hm-profile-panel card space-y-3">
          <h3 className="text-lg font-bold">{ru ? "📚 Мои покупки" : "📚 My purchases"}</h3>
          {bookLoading ? <p className="text-center opacity-60">…</p> : bookError ? <p className="text-sm text-red-500">{bookError}</p> : bookOrders.length === 0 ? (
            <p className="text-sm opacity-70">{ru ? "Оплаченные книги появятся здесь." : "Your paid books will appear here."}</p>
          ) : bookOrders.map((order) => (
            <article key={order.id} className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{ru ? "Вкусно и сытно. Похудей за 30 дней" : "The Magic of Healthy Eating. 30-Day Plan"}</p>
                <p className="text-xs opacity-65">{ru ? "Покупка" : "Purchased"} #{order.id} · {new Date(order.created).toLocaleDateString(ru ? "ru-RU" : "en-US")} · {order.status === "refunded" ? (ru ? "Возвращена" : "Refunded") : (ru ? "Оплачена" : "Paid")}</p>
                {order.status === "paid" && <p className="text-xs opacity-65">{ru ? `Осталось скачиваний: ${order.left}` : `Downloads left: ${order.left}`}</p>}
              </div>
              {order.status === "paid" && order.token && order.left > 0 ? (
                <a className="btn btn-primary !py-2" href={bookDownloadUrl(order.token, order.lang)}>{ru ? "Скачать PDF" : "Download PDF"}</a>
              ) : <span className="text-xs opacity-60">{order.status === "refunded" ? (ru ? "Доступ закрыт" : "Access revoked") : (ru ? "Лимит скачиваний исчерпан" : "Download limit reached")}</span>}
            </article>
          ))}
        </section>
      ) : tab === "people" && u.me ? (
        <PeopleSearch me={s.me?.name} />
      ) : tab === "tch" && u.me ? (
        <div className="hm-profile-panel hm-tch-panel"><TchPanel token={s.token} /></div>
      ) : tab === "mail" && u.me ? (
        <div className="hm-profile-panel hm-mail-panel"><MailPanel token={s.token} myName={s.me?.name} initialTo={sp.get("to") || ""} /></div>
      ) : (
      <div className={tab === "media" ? "hm-profile-media-grid space-y-3" : "hm-profile-post-list space-y-3"}>
        {shown.map((p) => (
          <PostCard key={p.id} post={p} token={s.token} myName={s.me?.name} onGone={(id) => { setPosts((a) => a.filter((x) => x.id !== id)); setU((x) => (x ? { ...x, posts: Math.max(0, x.posts - 1) } : x)); }} />
        ))}
        {!loading && shown.length === 0 && (
          <p className="card text-center opacity-70">
            {tab === "feed" ? (ru ? "Здесь появятся посты тех, на кого вы подписаны." : "Posts from people you follow will show up here.") : ru ? "Пока нет постов." : "No posts yet."}
          </p>
        )}
        {loading && <p className="text-center opacity-60">…</p>}
        {more && !loading && <button type="button" className="btn btn-ghost w-full" onClick={() => load(false)}>{ru ? "Показать ещё" : "Load more"}</button>}
      </div>
      )}
      {/* invite внизу */}
      {!edit && u.me && <InviteFriend />}
    </>
  );
}

export default function ProfilePage() {
  const { lang } = useApp();
  return (
    <PageShell showProfileDock={false} title={lang === "ru" ? "Профиль" : "Profile"} intro={lang === "ru" ? "Профиль HiMeet: посты, фото, подписчики и интересы в международной Web3 social super app — знакомства, мессенджер с переводом, сообщества, криптоэкосистема и TCH, игры, NFT Studio, объявления, услуги и ежедневник." : "HiMeet profile: posts, photos, followers and interests on an international Web3 social super app — dating, translated messenger, communities, crypto ecosystem and TCH, games, NFT Studio, classifieds, services and diary."}>
      <Suspense fallback={<section className="card text-center opacity-70">…</section>}>
        <Profile />
      </Suspense>
    </PageShell>
  );
}
