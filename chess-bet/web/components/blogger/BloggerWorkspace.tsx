"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";
import Studio from "./studio/Studio";

type Section = "dashboard" | "content" | "publish" | "analytics" | "accounts" | "settings";
type Platform = "HiMeet" | "YouTube" | "TikTok" | "Instagram" | "ВКонтакте";
type Item = { id: string; title: string; platform: Platform; format: string; publishAt: string; status: "idea" | "draft" | "planned" | "published" };
type Account = { platform: Platform; url: string };

const sections: { id: Section; ru: string; en: string; icon: string }[] = [
  { id: "dashboard", ru: "Панель", en: "Dashboard", icon: "▦" },
  { id: "content", ru: "Контент", en: "Content", icon: "✎" },
  { id: "publish", ru: "Публикации", en: "Publishing", icon: "◷" },
  { id: "analytics", ru: "Аналитика", en: "Analytics", icon: "↗" },
  { id: "accounts", ru: "Аккаунты", en: "Accounts", icon: "◎" },
  { id: "settings", ru: "Настройки", en: "Settings", icon: "⚙" },
];
const platforms: Platform[] = ["HiMeet", "YouTube", "TikTok", "Instagram", "ВКонтакте"];

export default function BloggerWorkspace({ section }: { section: Section }) {
  const { lang } = useApp();
  const { signedIn } = useSocial();
  const ru = lang === "ru";
  const [items, setItems] = useState<Item[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [workspaceReady, setWorkspaceReady] = useState(false);

  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<Platform>("HiMeet");
  const [format, setFormat] = useState(ru ? "Пост" : "Post");
  const [publishAt, setPublishAt] = useState("");
  const [accountPlatform, setAccountPlatform] = useState<Platform>("YouTube");
  const [accountUrl, setAccountUrl] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem("hm-blogger-workspace-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as { items?: Item[]; accounts?: Account[] };
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.accounts)) setAccounts(parsed.accounts);
      }
    } catch { /* ignore invalid or unavailable tab storage */ }
    setWorkspaceReady(true);
  }, []);

  useEffect(() => {
    if (!workspaceReady) return;
    try { window.sessionStorage.setItem("hm-blogger-workspace-v1", JSON.stringify({ items, accounts })); }
    catch { setNotice(ru ? "Не удалось сохранить рабочие данные в текущей вкладке." : "Could not save workspace data in this browser tab."); }
  }, [accounts, items, ru, workspaceReady]);

  useEffect(() => {
    const hasUnsavedInput = () => Boolean(title.trim() || accountUrl.trim());
    const beforeSwitch = (event: Event) => {
      if (hasUnsavedInput() && !window.confirm(ru ? "Есть незавершённый ввод. Переключить оболочку?" : "There is unfinished input. Switch app shell?")) event.preventDefault();
    };
    const beforeNavigation = (event: MouseEvent) => {
      if (!hasUnsavedInput() || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || !anchor.getAttribute("href")?.startsWith("/")) return;
      if (!window.confirm(ru ? "Есть незавершённый ввод. Перейти и потерять его?" : "There is unfinished input. Leave and discard it?")) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("hm:before-shell-switch", beforeSwitch);
    window.addEventListener("click", beforeNavigation, true);
    return () => {
      window.removeEventListener("hm:before-shell-switch", beforeSwitch);
      window.removeEventListener("click", beforeNavigation, true);
    };
  }, [title, accountUrl, ru]);

  const planned = useMemo(() => items.filter(item => item.status === "planned").sort((a,b) => a.publishAt.localeCompare(b.publishAt)), [items]);
  const published = items.filter(item => item.status === "published").length;
  const drafts = items.filter(item => item.status === "draft").length;
  const ideas = items.filter(item => item.status === "idea").length;

  const addItem = () => {
    if (!title.trim()) { setNotice(ru ? "Укажите название материала." : "Enter a content title."); return; }
    setItems(current => [{ id: String(Date.now()), title: title.trim(), platform, format, publishAt, status: publishAt ? "planned" : "idea" }, ...current]);
    setTitle("");
    setPublishAt("");
    setNotice(ru ? "Материал добавлен в рабочий список текущей вкладки." : "Added to the workspace in this browser tab.");
  };

  const addAccount = () => {
    let parsed: URL;
    try { parsed = new URL(accountUrl.trim()); } catch { setNotice(ru ? "Введите корректную ссылку HTTPS." : "Enter a valid HTTPS link."); return; }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const allowed: Record<Platform, string[]> = {
      HiMeet: ["himeet.online"], YouTube: ["youtube.com", "youtu.be"], TikTok: ["tiktok.com"],
      Instagram: ["instagram.com"], "ВКонтакте": ["vk.com", "vkontakte.ru"],
    };
    if (parsed.protocol !== "https:" || !allowed[accountPlatform].some(domain => host === domain || host.endsWith("." + domain))) {
      setNotice(ru ? "Ссылка не соответствует выбранной платформе." : "The link does not match the selected platform.");
      return;
    }
    setAccounts(current => [...current.filter(item => item.platform !== accountPlatform), { platform: accountPlatform, url: parsed.toString() }]);
    setAccountUrl("");
    setNotice(ru ? "Ссылка добавлена в текущую сессию. OAuth не подключается." : "Link added to this session. No OAuth connection is made.");
  };

  if (!signedIn) return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10">
      <section className="rounded-3xl border border-violet-500/20 bg-white p-8 text-center shadow-sm dark:bg-slate-950">
        <div className="text-4xl">✍️</div>
        <h1 className="mt-3 text-2xl font-bold">{ru ? "Для блогеров" : "Blogger workspace"}</h1>
        <p className="mt-2 text-sm opacity-70">{ru ? "Войдите через HiMeet, чтобы открыть личное рабочее пространство." : "Sign in with HiMeet to open your private workspace."}</p>
        <Link href={hrefForAppRoute("diary")} className="mt-5 inline-flex rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white">{ru ? "Открыть Ежедневник и войти" : "Open Diary and sign in"}</Link>
      </section>
    </main>
  );

  return (
    <main className="mx-auto w-full max-w-7xl px-3 pb-24 pt-6 sm:px-6 md:pb-10">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-violet-600">HiMeet · Diary</p>
          <h1 className="mt-1 text-3xl font-extrabold">{ru ? "Для блогеров" : "Blogger workspace"}</h1>
          <p className="mt-1 text-sm opacity-70">{ru ? "Идеи, контент-план и развитие ваших площадок в одном месте." : "Ideas, content planning and creator workflow in one place."}</p>
        </div>
        <Link href={hrefForAppRoute("diary")} className="rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-violet-500/10">← {ru ? "В Ежедневник" : "Back to Diary"}</Link>
      </header>

      <nav aria-label={ru ? "Навигация блогера" : "Blogger navigation"} className="mb-5 grid grid-cols-3 gap-2 rounded-2xl border p-2 sm:grid-cols-6">
        {sections.map(item => <Link key={item.id} href={hrefForAppRoute("blogger-" + item.id)} aria-current={section === item.id ? "page" : undefined}
          className={"flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-2 py-3 text-center text-xs font-semibold sm:text-sm " + (section === item.id ? "bg-violet-700 text-white" : "opacity-75 hover:bg-violet-500/10")}>
          <span aria-hidden="true" className="text-lg">{item.icon}</span><span>{ru ? item.ru : item.en}</span>
        </Link>)}
      </nav>

      {notice && <p role="status" className="mb-4 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3 text-sm">{notice}</p>}

      {section === "dashboard" && <>
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[{label:ru?"Идеи":"Ideas",value:ideas},{label:ru?"Черновики":"Drafts",value:drafts},{label:ru?"Запланировано":"Planned",value:planned.length},{label:ru?"Опубликовано":"Published",value:published}].map(card => <article key={card.label} className="rounded-2xl border bg-white p-5 dark:bg-slate-950"><p className="text-sm opacity-65">{card.label}</p><p className="mt-2 text-3xl font-extrabold tabular-nums">{card.value}</p></article>)}
        </section>
        <section className="mt-5 grid gap-4 lg:grid-cols-[1.3fr_1fr]">
          <div className="rounded-2xl border p-5">
            <h2 className="text-lg font-bold">{ru ? "Ближайшие публикации" : "Upcoming publications"}</h2>
            {planned.length ? <ul className="mt-3 space-y-2">{planned.slice(0,5).map(item => <li key={item.id} className="flex flex-wrap justify-between gap-2 rounded-xl bg-violet-500/5 p-3 text-sm"><span className="font-semibold">{item.title}</span><span className="opacity-70">{item.platform} · {new Date(item.publishAt).toLocaleString()}</span></li>)}</ul> : <p className="mt-3 text-sm opacity-65">{ru ? "Пока нет запланированных публикаций. Добавьте материал в разделе «Контент»." : "No scheduled posts yet. Add content in the Content section."}</p>}
          </div>
          <div className="rounded-2xl border p-5">
            <h2 className="text-lg font-bold">{ru ? "Быстрый старт" : "Quick start"}</h2>
            <p className="mt-2 text-sm opacity-70">{ru ? "Соберите идеи, назначьте площадку и дату, затем перенесите готовый материал в план публикаций." : "Capture an idea, choose a platform and date, then move the finished material into your publishing plan."}</p>
            <Link href={hrefForAppRoute("blogger-content")} className="mt-4 inline-flex rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white">{ru ? "Добавить материал" : "Add content"}</Link>
          </div>
        </section>
      </>}

      {section === "content" && <section className="rounded-2xl border p-5">
        <h2 className="text-lg font-bold">{ru ? "Блогер-студия: ролик до 1 минуты" : "Blogger Studio: a video of up to 1 minute"}</h2>
        <p className="mt-1 text-sm opacity-65">{ru ? "Запишите ролик с камеры или загрузите готовое видео, добавьте титры, картинки и озвучку, соберите его на устройстве и опубликуйте в сообщество HiMeet. Черновики хранятся только в этом браузере." : "Record with the camera or upload a ready video, add text, stickers and voiceover, render it on your device and publish it to a HiMeet community. Drafts are stored in this browser only."}</p>
        <div className="mt-4"><Studio /></div>
      </section>}

      {section === "content" && <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]">
        <div className="rounded-2xl border p-5">
          <h2 className="text-lg font-bold">{ru ? "Новый материал" : "New content"}</h2>
          <label className="mt-4 block text-sm font-semibold">{ru ? "Название или идея" : "Title or idea"}<input value={title} onChange={e=>setTitle(e.target.value)} placeholder={ru?"Например: знакомство с проектом":"For example: introduce your project"} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal" /></label>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold">{ru?"Площадка":"Platform"}<select value={platform} onChange={e=>setPlatform(e.target.value as Platform)} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal">{platforms.map(p=><option key={p}>{p}</option>)}</select></label>
            <label className="text-sm font-semibold">{ru?"Формат":"Format"}<select value={format} onChange={e=>setFormat(e.target.value)} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal">{(ru?["Пост","Видео","Короткое видео","История","Статья","Прямой эфир"]:["Post","Video","Short video","Story","Article","Live"]).map(v=><option key={v}>{v}</option>)}</select></label>
          </div>
          <label className="mt-3 block text-sm font-semibold">{ru?"Дата и время публикации (необязательно)":"Publish date and time (optional)"}<input type="datetime-local" value={publishAt} onChange={e=>setPublishAt(e.target.value)} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal" /></label>
          <button type="button" onClick={addItem} className="mt-4 rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white">{ru?"Добавить в план":"Add to plan"}</button>
        </div>
        <div className="rounded-2xl border p-5">
          <h2 className="text-lg font-bold">{ru?"Ваши материалы":"Your content"}</h2>
          {items.length ? <ul className="mt-3 space-y-2">{items.map(item=><li key={item.id} className="rounded-xl bg-violet-500/5 p-3"><p className="font-semibold">{item.title}</p><p className="mt-1 text-xs opacity-65">{item.platform} · {item.format} · {item.status}</p><div className="mt-2 flex flex-wrap gap-2"><button onClick={()=>setItems(current=>current.map(x=>x.id===item.id?{...x,status:"draft"}:x))} className="rounded-lg border px-2 py-1 text-xs">{ru?"В черновики":"Mark draft"}</button><button onClick={()=>setItems(current=>current.filter(x=>x.id!==item.id))} className="rounded-lg border px-2 py-1 text-xs">{ru?"Удалить":"Delete"}</button></div></li>)}</ul> : <p className="mt-3 text-sm opacity-65">{ru?"Здесь появятся ваши идеи и черновики.":"Your ideas and drafts will appear here."}</p>}
        </div>
      </section>}

      {section === "publish" && <section className="rounded-2xl border p-5">
        <h2 className="text-lg font-bold">{ru?"Календарь публикаций":"Publishing calendar"}</h2>
        <p className="mt-1 text-sm opacity-65">{ru?"Материалы с назначенной датой. Напоминания и синхронизация с календарём Ежедневника будут подключены после согласования общей модели хранения.":"Items with a scheduled date. Reminders and Diary calendar sync will follow after the shared storage model is approved."}</p>
        {planned.length ? <div className="mt-4 space-y-2">{planned.map(item=><article key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-violet-500/5 p-3"><div><p className="font-semibold">{item.title}</p><p className="text-xs opacity-65">{item.platform} · {item.format}</p></div><div className="text-sm tabular-nums">{new Date(item.publishAt).toLocaleString()}</div><button onClick={()=>setItems(current=>current.map(x=>x.id===item.id?{...x,status:"published"}:x))} className="rounded-lg border px-3 py-2 text-xs font-semibold">{ru?"Отметить опубликованным":"Mark published"}</button></article>)}</div> : <p className="mt-4 rounded-xl bg-violet-500/5 p-4 text-sm opacity-70">{ru?"План пока пуст. Добавьте дату материалу в разделе «Контент».":"Your plan is empty. Set a date for an item in Content."}</p>}
      </section>}

      {section === "analytics" && <section className="rounded-2xl border p-5">
        <h2 className="text-lg font-bold">{ru?"Аналитика":"Analytics"}</h2>
        <div className="mt-4 rounded-xl bg-violet-500/5 p-5"><p className="font-semibold">{ru?"Достоверная статистика появится после подключения официальных источников.":"Verified analytics will appear after official data sources are connected."}</p><p className="mt-2 text-sm opacity-70">{ru?"Сейчас раздел не показывает вымышленные просмотры, подписчиков или охваты.":"This section does not fabricate views, followers or reach."}</p></div>
      </section>}

      {section === "accounts" && <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(260px,.8fr)]">
        <div className="rounded-2xl border p-5">
          <h2 className="text-lg font-bold">{ru?"Ссылки на площадки":"Platform links"}</h2>
          <p className="mt-1 text-sm opacity-65">{ru?"Добавляйте публичные ссылки на свои каналы. Это не OAuth-подключение.":"Add public links to your channels. This is not an OAuth connection."}</p>
          <label className="mt-4 block text-sm font-semibold">{ru?"Площадка":"Platform"}<select value={accountPlatform} onChange={e=>setAccountPlatform(e.target.value as Platform)} className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal">{platforms.map(p=><option key={p}>{p}</option>)}</select></label>
          <label className="mt-3 block text-sm font-semibold">{ru?"Публичная ссылка HTTPS":"Public HTTPS link"}<input value={accountUrl} onChange={e=>setAccountUrl(e.target.value)} placeholder="https://" className="mt-1 w-full rounded-xl border bg-transparent px-3 py-3 font-normal" /></label>
          <button onClick={addAccount} className="mt-4 rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white">{ru?"Добавить ссылку":"Add link"}</button>
        </div>
        <div className="rounded-2xl border p-5">
          <h2 className="text-lg font-bold">{ru?"Ваши ссылки":"Your links"}</h2>
          {accounts.length ? <ul className="mt-3 space-y-2">{accounts.map(account=><li key={account.platform} className="flex items-center justify-between gap-2 rounded-xl bg-violet-500/5 p-3 text-sm"><div className="min-w-0"><p className="font-semibold">{account.platform}</p><a href={account.url} target="_blank" rel="noopener noreferrer" className="block truncate text-violet-700 underline dark:text-violet-300">{account.url}</a></div><button onClick={()=>setAccounts(current=>current.filter(x=>x.platform!==account.platform))} className="rounded-lg border px-2 py-1 text-xs">{ru?"Удалить":"Remove"}</button></li>)}</ul> : <p className="mt-3 text-sm opacity-65">{ru?"Пока нет добавленных ссылок.":"No links added yet."}</p>}
        </div>
      </section>}

      {section === "settings" && <section className="max-w-2xl rounded-2xl border p-5">
        <h2 className="text-lg font-bold">{ru?"Настройки рабочего процесса":"Workflow settings"}</h2>
        <p className="mt-2 text-sm opacity-70">{ru?"Здесь будут настройки контент-плана, кампаний, часового пояса и напоминаний. Настройки пока не сохраняются на сервере.":"Content plan, campaign, timezone and reminder settings will live here. Settings are not yet saved to a server."}</p>
        <div className="mt-4 rounded-xl bg-violet-500/5 p-4 text-sm">{ru?"Автопубликация, OAuth, AI-генерация и аналитические API не включены в этот этап.":"Auto-publishing, OAuth, AI generation and analytics APIs are not part of this phase."}</div>
      </section>}
    </main>
  );
}
