"use client";
// Панель «Куда публиковать» из Блогер-студии: лента HiMeet, сообщество, Услуги, личное сообщение или ссылка на файл.
// Только интерфейс: сборку, загрузку и запросы к серверу делает PublishPanel.
import { useState } from "react";
import { useApp } from "@/lib/ctx";
import { MAIN_SLUG, communityUrl } from "@/lib/communities";
import { ROUTES } from "@/lib/urls";
import { SERVICE_CATEGORIES, SERVICE_DEADLINES, type ServiceForm } from "@/lib/services";

export type TargetKind = "feed" | "community" | "service" | "dm" | "link";
export type TargetCommunity = { slug: string; name: string; role: string; state: string; ok: boolean };
export type TargetDone = { kind: TargetKind; title: string; url: string; community?: string; note?: string };

type Props = {
  signedIn: boolean;
  audioOnly: boolean;
  target: TargetKind;
  onTarget: (t: TargetKind) => void;
  communities: TargetCommunity[];
  communitiesLoading: boolean;
  communitiesError: boolean;
  slug: string;
  onSlug: (s: string) => void;
  service: ServiceForm;
  onService: (patch: Partial<ServiceForm>) => void;
  dmTo: string;
  onDmTo: (v: string) => void;
  dmText: string;
  onDmText: (v: string) => void;
  /** проект можно собрать: есть исходное видео или звуковые дорожки */
  canPublish: boolean;
  busy: "" | "build" | "publish";
  published: boolean;
  done: TargetDone | null;
  err: string;
  onPublish: () => void;
};

const TABS: { id: TargetKind; icon: string; ru: string; en: string }[] = [
  { id: "feed", icon: "🏠", ru: "Лента HiMeet", en: "HiMeet feed" },
  { id: "community", icon: "👥", ru: "Сообщество", en: "Community" },
  { id: "service", icon: "🛠", ru: "Услуги", en: "Services" },
  { id: "dm", icon: "✉️", ru: "Сообщение", en: "Direct message" },
  { id: "link", icon: "🔗", ru: "Ссылкой", en: "As a link" },
];

const LABEL: Record<TargetKind, [string, string]> = {
  feed: ["Опубликовать в ленту HiMeet", "Publish to the HiMeet feed"],
  community: ["Опубликовать в сообщество", "Publish to the community"],
  service: ["Опубликовать в Услуги", "Publish to Services"],
  dm: ["Отправить сообщение", "Send the message"],
  link: ["Загрузить и получить ссылку", "Upload and get the link"],
};

const SUB = "block text-sm font-semibold";
const FIELD = "mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal";

const roleText = (c: TargetCommunity, ru: boolean) =>
  c.role === "owner" ? (ru ? "вы владелец" : "you own it")
    : c.role && c.role !== "member" ? (ru ? "вы модератор" : "you moderate it")
      : (ru ? "вы участник" : "you are a member");

export default function PublishTargets(p: Props) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [copied, setCopied] = useState("");
  const busy = p.busy !== "";
  const free = p.communities.filter((c) => c.slug !== MAIN_SLUG && c.ok);
  const locked = p.communities.filter((c) => c.slug !== MAIN_SLUG && !c.ok);
  const sel = free.find((c) => c.slug === p.slug) || null;
  const canGo = p.canPublish && !busy && (p.target !== "community" || !!sel);

  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); setCopied(url); toast(ru ? "Ссылка скопирована" : "Link copied", "ok"); }
    catch { toast(ru ? "Браузер не дал скопировать — выделите ссылку и нажмите Ctrl+C" : "The browser blocked copying — select the link and press Ctrl+C", "err"); }
  };

  const done = p.done;
  const tgShare = done ? `https://t.me/share/url?url=${encodeURIComponent(done.url)}&text=${encodeURIComponent(done.title)}` : "";
  const vkShare = done ? `https://vk.com/share.php?url=${encodeURIComponent(done.url)}&title=${encodeURIComponent(done.title)}` : "";
  const goLabel = p.busy === "build"
    ? (ru ? (p.audioOnly ? "Собираем аудио…" : "Собираем ролик…") : p.audioOnly ? "Rendering audio…" : "Rendering video…")
    : p.busy === "publish" ? (ru ? "Публикуем…" : "Publishing…")
      : LABEL[p.target][ru ? 0 : 1];

  return (
    <div className="rounded-2xl border p-4">
      <h3 className="text-base font-bold">{ru ? "Куда публиковать" : "Where to publish"}</h3>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label={ru ? "Назначение публикации" : "Publish destination"}>
        {TABS.map((t) => {
          const on = p.target === t.id;
          return (
            <button key={t.id} type="button" aria-pressed={on} onClick={() => p.onTarget(t.id)} disabled={busy}
              className={`rounded-xl border px-2 py-2.5 text-left text-xs font-semibold transition ${on ? "border-emerald-500 bg-emerald-500/15" : "hover:border-emerald-400/60"}`}>
              <span className="block text-base leading-none" aria-hidden="true">{t.icon}</span>
              <span className="mt-1.5 block">{ru ? t.ru : t.en}</span>
            </button>
          );
        })}
      </div>

      {p.target === "feed" && (
        <p className="mt-3 text-sm opacity-80">
          {p.audioOnly
            ? (ru ? "Аудио появится постом в общей ленте HiMeet с плеером — его увидят все. Публиковать может любой вошедший." : "The audio appears as a post with a player in the main HiMeet feed — everyone sees it. Any signed-in user can post there.")
            : (ru ? "Ролик появится постом в общей ленте HiMeet — его увидят все. Публиковать может любой вошедший." : "The video appears as a post in the main HiMeet feed — everyone sees it. Any signed-in user can post there.")}
          {" "}{ru ? "Нужно в конкретное сообщество? Откройте вкладку «Сообщество»." : "Need a specific community? Open the Community tab."}
        </p>
      )}

      {p.target === "community" && (
        <div className="mt-3">
          {!p.signedIn ? (
            <p className="text-sm opacity-80">{ru ? "Войдите в HiMeet, чтобы увидеть свои сообщества и выбрать, куда публиковать." : "Sign in to HiMeet to see your communities and pick where to post."}</p>
          ) : (
            <>
              {p.communitiesLoading && free.length === 0 && <p className="text-sm opacity-70">{ru ? "Загружаем ваши сообщества…" : "Loading your communities…"}</p>}
              {p.communitiesError && <p className="text-xs text-amber-700 dark:text-amber-300">{ru ? "Не удалось загрузить список сообществ — проверьте связь и откройте вкладку заново." : "Could not load the community list — check your connection and reopen the tab."}</p>}
              {free.length > 0 ? (
                <>
                  <label className={SUB}>
                    {ru ? "Сообщество" : "Community"}
                    <select value={sel ? sel.slug : ""} onChange={(e) => p.onSlug(e.target.value)} disabled={busy} className={FIELD}>
                      {free.map((c) => <option key={c.slug} value={c.slug}>{c.name} · @{c.slug}</option>)}
                      {locked.length > 0 && (
                        <optgroup label={ru ? "Вы не участник — сначала вступите" : "Not a member yet — join first"}>
                          {locked.map((c) => <option key={c.slug} value={c.slug} disabled>{c.name} · @{c.slug}</option>)}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  {sel && (
                    <p className="mt-2 text-xs opacity-75">
                      {ru ? "Адрес сообщества: " : "Community address: "}<span className="font-mono">@{sel.slug}</span> · {roleText(sel, ru)} ·{" "}
                      <a href={communityUrl(sel.slug)} target="_blank" rel="noopener noreferrer" className="underline">{ru ? "открыть сообщество" : "open community"}</a>
                    </p>
                  )}
                  {locked.length > 0 && (
                    <p className="mt-2 text-xs opacity-70">
                      {ru ? "Серым в списке — сообщества, где вы не участник: публиковать там нельзя, пока не вступите. " : "Greyed out are communities you are not a member of: you cannot post there until you join. "}
                      <a href={ROUTES.communities} className="underline">{ru ? "Каталог сообществ" : "Community catalog"}</a>
                    </p>
                  )}
                </>
              ) : (
                !p.communitiesLoading && (
                  <p className="text-sm opacity-80">
                    {ru ? "Вы пока не состоите ни в одном сообществе. " : "You are not a member of any community yet. "}
                    <a href={ROUTES.communities} className="underline">{ru ? "Каталог сообществ →" : "Community catalog →"}</a>{" "}
                    {ru ? "Вступите — и сообщество появится здесь." : "Join one and it will appear here."}
                  </p>
                )
              )}
            </>
          )}
        </div>
      )}

      {p.target === "service" && (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className={`${SUB} sm:col-span-2`}>
              {ru ? "Тип объявления" : "Listing type"}
              <select value={p.service.kind} onChange={(e) => p.onService({ kind: e.target.value as ServiceForm["kind"] })} disabled={busy} className={FIELD}>
                <option value="service">{ru ? "Предлагаю услугу — монтаж, съёмка, продвижение…" : "I offer a service — editing, filming, promotion…"}</option>
                <option value="task">{ru ? "Ищу исполнителя — задание" : "I need someone — a task"}</option>
              </select>
            </label>
            <label className={SUB}>
              {ru ? "Категория" : "Category"}
              <select value={p.service.category} onChange={(e) => p.onService({ category: e.target.value })} disabled={busy} className={FIELD}>
                {SERVICE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label className={SUB}>
              {ru ? "Цена, USDC — необязательно" : "Price, USDC — optional"}
              <input type="number" inputMode="decimal" min="0" step="any" value={p.service.price} onChange={(e) => p.onService({ price: e.target.value })} disabled={busy}
                placeholder={ru ? "по договорённости" : "negotiable"} className={FIELD} />
            </label>
            <label className={`${SUB} sm:col-span-2`}>
              {ru ? "Название (от 5 символов)" : "Title (5+ characters)"}
              <input value={p.service.title} maxLength={100} onChange={(e) => p.onService({ title: e.target.value })} disabled={busy} className={FIELD} />
            </label>
            <label className={`${SUB} sm:col-span-2`}>
              {ru ? "Описание (от 20 символов)" : "Description (20+ characters)"}
              <textarea rows={4} value={p.service.body} maxLength={3000} onChange={(e) => p.onService({ body: e.target.value })} disabled={busy} className={FIELD} />
            </label>
            <label className={SUB}>
              {ru ? "Срок исполнения" : "Delivery time"}
              <select value={String(p.service.deadlineHours)} onChange={(e) => p.onService({ deadlineHours: Number(e.target.value) })} disabled={busy} className={FIELD}>
                {SERVICE_DEADLINES.map(([h, r, en]) => <option key={h} value={h}>{ru ? r : en}</option>)}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs opacity-65">
            {ru ? "Ссылка на собранный файл (и обложка, если она есть) добавятся в объявление автоматически. Ссылки, телефоны и e-mail в названии и описании сервер «Услуг» не принимает: оплата и связь идут через сделку HiMeet в USDC." : "The link to the rendered file (and the cover, if set) is added to the listing automatically. The Services server does not accept links, phone numbers or e-mail in the title and description: payment and contact go through a HiMeet USDC deal."}
          </p>
        </>
      )}

      {p.target === "dm" && (
        <>
          <label className={`${SUB} mt-3`}>
            {ru ? "Кому: ник в HiMeet" : "To: HiMeet nickname"}
            <input value={p.dmTo} onChange={(e) => p.onDmTo(e.target.value.replace(/^@/, "").replace(/\s+/g, ""))} disabled={busy}
              placeholder="bankir" maxLength={40} autoComplete="off" autoCapitalize="off" spellCheck={false} className={FIELD} />
          </label>
          <label className={`${SUB} mt-3`}>
            {ru ? "Текст сообщения" : "Message text"}
            <textarea rows={3} value={p.dmText} maxLength={900} onChange={(e) => p.onDmText(e.target.value)} disabled={busy} className={FIELD} />
          </label>
          <p className="mt-2 text-xs opacity-65">
            {ru ? "Ник — имя из профиля HiMeet (открывается по адресу /u/?name=…), без @. К сообщению добавится ссылка на файл. Если текст пустой, отправим описание ролика." : "The nickname is the name from the HiMeet profile (/u/?name=…), without @. The link to the file is appended to the message. If the text is empty, the video description is sent."}
          </p>
        </>
      )}

      {p.target === "link" && (
        <p className="mt-3 text-sm opacity-80">
          {p.audioOnly
            ? (ru ? "Аудио загрузится в хранилище HiMeet, а вы получите прямую ссылку на файл. В ленте публикации не будет: ссылку можно отправить в мессенджере, вставить в описание или поделиться кнопками Telegram и ВКонтакте." : "The audio is uploaded to HiMeet storage and you get a direct link to the file. Nothing is posted to the feed: send the link in a messenger, paste it into a description or share it with the Telegram and VK buttons.")
            : (ru ? "Ролик загрузится в хранилище HiMeet, а вы получите прямую ссылку на файл. В ленте публикации не будет: ссылку можно отправить в мессенджере, вставить в описание или поделиться кнопками Telegram и ВКонтакте." : "The video is uploaded to HiMeet storage and you get a direct link to the file. Nothing is posted to the feed: send the link in a messenger, paste it into a description or share it with the Telegram and VK buttons.")}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" onClick={p.onPublish} disabled={!canGo} className="btn btn-primary">{goLabel}</button>
        {p.published && (p.target === "feed" || p.target === "community") && (
          <span className="text-xs opacity-70">{ru ? "Повторная публикация создаст новый пост." : "Publishing again creates a new post."}</span>
        )}
      </div>

      {p.target === "community" && !sel && !p.communitiesLoading && p.signedIn && free.length > 0 && (
        <p className="mt-2 text-xs opacity-70">{ru ? "Выберите сообщество, в котором состоите, чтобы кнопка стала активной." : "Pick a community you are a member of to enable the button."}</p>
      )}
      {!p.signedIn && <p className="mt-2 text-xs opacity-70">{ru ? "Войдите в HiMeet — без входа публикация, сообщение и загрузка файла недоступны." : "Sign in to HiMeet — publishing, messaging and file upload need a signed-in account."}</p>}

      {p.err && <p role="alert" className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-sm">{p.err}</p>}

      {done && (
        <div className="mt-4 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm">
          <p className="font-semibold">{done.title}</p>
          {done.note && <p className="mt-1 text-xs opacity-70">{done.note}</p>}
          <div className="mt-3 flex items-center gap-2">
            <input readOnly value={done.url} onFocus={(e) => e.currentTarget.select()} aria-label={ru ? "Ссылка" : "Link"}
              className="min-w-0 flex-1 rounded-xl border bg-transparent px-3 py-2 text-xs" />
            <button type="button" onClick={() => void copy(done.url)} className="btn btn-ghost shrink-0 px-3 py-2 text-xs">
              {copied === done.url ? (ru ? "Скопировано" : "Copied") : (ru ? "Скопировать" : "Copy")}
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={done.url} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Открыть" : "Open"}</a>
            {done.community && (
              <a href={communityUrl(done.community)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">{ru ? "Открыть сообщество" : "Open community"}</a>
            )}
            <a href={tgShare} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">Telegram</a>
            <a href={vkShare} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-3 py-2 text-xs">ВКонтакте</a>
          </div>
        </div>
      )}
    </div>
  );
}
