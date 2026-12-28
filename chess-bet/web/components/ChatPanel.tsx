"use client";
import LoginPrompt from "./LoginPrompt";
import { useCallback, useEffect, useState } from "react";
import Avatar from "./Avatar";
import DmThread from "./DmThread";
import { useApp } from "@/lib/ctx";
import Link from "next/link";
import CallButton from "./CallButton";
import { profileUrl } from "@/lib/urls";
import { DM_SYNC_EVENT, dmList, flushDmOutbox, type DmChat, type DmMsg } from "@/lib/dm";
import { getContacts, setContact, type Contact } from "@/lib/contacts";
import OnlineDot from "./OnlineDot";
import { findPeople } from "@/lib/social";
import { errText } from "@/lib/social";
import { parseVoice } from "@/lib/voice";
import { parseFile } from "@/lib/attach";
import { takeShareDraft } from "@/lib/shareNets";

const NICK = /^[a-z0-9_]{3,20}$/i;

/** Раздел «Чат» в профиле. peer = ник хозяина чужого профиля (сразу открывается переписка с ним).
 *  Без peer (свой профиль) показывает список переписок и поле «ник → Написать». initial = ник, который открыть сразу. */
export default function ChatPanel({ token, addr, busy, signIn, peer, initial }: {
  token: string; addr?: string; busy?: boolean; signIn: () => Promise<unknown>; peer?: string; initial?: string;
}) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const [open, setOpen] = useState((initial || "").replace(/^@/, "").toLowerCase());
  const [chats, setChats] = useState<DmChat[] | null>(null);
  const [nick, setNick] = useState("");
  const [matches, setMatches] = useState<{ name: string; avatar: string; bio: string }[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [draft, setDraft] = useState(() => takeShareDraft()); // ссылка, которой делятся через «В HiMeet»
  const listMode = !peer;
  const [contacts, setContacts] = useState<Contact[]>([]);

  const refresh = useCallback(() => {
    if (!token || !listMode) return;
    dmList(token).then(setChats).catch(() => setChats((a) => a || []));
    getContacts(token).then(setContacts).catch(() => { /* сервер без контактов: блок просто не показываем */ });
  }, [token, listMode]);
  useEffect(() => { setChats(null); refresh(); }, [refresh]);
  useEffect(() => {
    if (!listMode || open || !token) return;
    const i = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15_000);
    return () => clearInterval(i);
  }, [listMode, open, token, refresh]);
  useEffect(() => {
    if (!token) return;
    const onSync = () => refresh();
    const onOnline = () => { void flushDmOutbox(); refresh(); };
    const onVisible = () => { if (document.visibilityState === "visible") { void flushDmOutbox(); refresh(); } };
    window.addEventListener(DM_SYNC_EVENT, onSync);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => { window.removeEventListener(DM_SYNC_EVENT, onSync); window.removeEventListener("online", onOnline); document.removeEventListener("visibilitychange", onVisible); };
  }, [token, refresh]);

  const start = async () => {
    const v = nick.trim().replace(/^@/, "");
    if (!NICK.test(v)) { toast(ru ? "Введите ник: 3–20 символов, латиница, цифры или _" : "Enter a nickname: 3–20 letters, digits or _", "err"); return; }
    if (navigator.onLine === false) {
      toast(ru ? "Без интернета поиск людей недоступен. Откройте уже загруженную переписку из списка." : "People search needs the internet. Open a conversation already saved on this device.", "info");
      return;
    }
    setSearching(true);
    setMatches(null);
    try {
      const users = await findPeople(v);
      const normalized = v.toLowerCase();
      const found = users.filter((u) => u.name.toLowerCase().startsWith(normalized))
        .sort((a, b) => Number(b.name.toLowerCase() === normalized) - Number(a.name.toLowerCase() === normalized));
      setMatches(found.slice(0, 8));
      if (!found.length) toast(ru ? "Собеседник не найден. Проверьте ник." : "No person found. Check the nickname.", "info");
    } catch {
      setMatches([]);
      toast(ru ? "Не удалось выполнить поиск. Попробуйте ещё раз." : "Search failed. Please try again.", "err");
    } finally { setSearching(false); }
  };
  const openConversation = (name: string) => {
    setOpen(name.toLowerCase());
    setNick("");
    setMatches(null);
  };
  // кнопка «Написать» в окне звонка: переключаем уже открытый чат на нужного собеседника
  useEffect(() => {
    const onOpenChat = (e: Event) => {
      const n = String((e as CustomEvent<string>).detail || "").trim().replace(/^@/, "").toLowerCase();
      if (n) openConversation(n);
    };
    window.addEventListener("hm:open-chat", onOpenChat);
    return () => window.removeEventListener("hm:open-chat", onOpenChat);
  }, []);

  if (!token) {
    return <LoginPrompt text={ru ? "Чтобы писать сообщения, подключите кошелёк (подпись бесплатна)." : "To send messages, connect your wallet (the signature is free)."} />;
  }

  const isContact = (name: string) => contacts.some((c) => c.name.toLowerCase() === name.toLowerCase());
  const toggleContact = async (name: string, avatar = "") => {
    const on = !isContact(name);
    setContacts((l) => on ? [{ name, avatar, added: Date.now() }, ...l] : l.filter((c) => c.name.toLowerCase() !== name.toLowerCase()));
    try {
      await setContact(token, name, on);
      toast(on ? (ru ? `@${name} добавлен в контакты` : `@${name} added to contacts`) : (ru ? "Убрано из контактов" : "Removed from contacts"), "ok");
      refresh();
    } catch {
      setContacts((l) => on ? l.filter((c) => c.name.toLowerCase() !== name.toLowerCase()) : l);
      toast(ru ? "Не удалось изменить контакты. Попробуйте позже." : "Could not update contacts. Try again later.", "err");
    }
  };
  const star = (name: string, avatar = "") => {
    const on = isContact(name);
    return (
      <button type="button" onClick={() => void toggleContact(name, avatar)} aria-pressed={on}
        title={on ? (ru ? "В контактах: нажмите, чтобы убрать" : "In contacts: click to remove") : (ru ? "Добавить в контакты" : "Add to contacts")}
        aria-label={on ? (ru ? "Убрать из контактов" : "Remove from contacts") : (ru ? "Добавить в контакты" : "Add to contacts")}
        style={{ fontSize: 17, lineHeight: 1, padding: "2px 4px", background: "none", border: 0, cursor: "pointer", color: on ? "#f5b301" : "inherit", opacity: on ? 1 : 0.7 }}>
        {on ? "★" : "☆"}
      </button>
    );
  };
  const preview = (last: DmMsg) => {
    const body = parseVoice(last.text) ? (ru ? "🎤 Голосовое сообщение" : "🎤 Voice message") : parseFile(last.text) ? (ru ? "📎 Вложение" : "📎 Attachment") : last.text;
    const prefix = last.failed ? (ru ? "⚠ Не отправлено: " : "⚠ Not sent: ") : last.pending ? (ru ? "⏳ Ждёт отправки: " : "⏳ Waiting to send: ") : last.mine ? (ru ? "Вы: " : "You: ") : "";
    return prefix + body;
  };
  const contactsBlock = contacts.length > 0 ? (
    <section className="hm-messenger-contacts card space-y-2">
      <b>{ru ? `Контакты: ${contacts.length}` : `Contacts: ${contacts.length}`}</b>
      <div className="space-y-2">
        {contacts.map((c) => (
          <div key={c.name} className="hm-contact-row">
            <div className="hm-contact-main">
              <Avatar name={c.name} src={c.avatar} size={40} />
              <div className="min-w-0">
                <Link href={profileUrl(c.name)} className="hm-messenger-peer-nick hm-contact-nick">@{c.name}</Link>
                <div><OnlineDot presence={c.presence} ru={ru} /></div>
                {(() => {
                  const ch = chats?.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
                  return ch ? (
                    <button type="button" className="hm-contact-last" onClick={() => openConversation(c.name)}>
                      <span>{preview(ch.last)}</span>
                      {ch.unread > 0 && <b className="hm-contact-unread">{ch.unread > 99 ? "99+" : ch.unread}</b>}
                    </button>
                  ) : null;
                })()}
              </div>
            </div>
            <div className="hm-contact-actions">
              <button type="button" className="hm-messenger-search-message" onClick={() => openConversation(c.name)}>{ru ? "Сообщение" : "Message"}</button>
              <CallButton name={c.name} className="hm-search-call" />
              {star(c.name, c.avatar)}
            </div>
          </div>
        ))}
      </div>
    </section>
  ) : null;

  if (peer) return <DmThread name={peer} token={token} draft={draft} />;
  if (open) return (
    <div className="hm-messenger-layout">
      <aside className="hm-messenger-sidebar">
        <div className="hm-messenger-sidebar-head">
          <div><span className="hm-messenger-eyebrow">{ru ? "HIMEET • ОБЩЕНИЕ" : "HIMEET • MESSENGER"}</span><h2>{ru ? "Сообщения" : "Messages"}</h2></div>
          <span className="hm-messenger-count">{chats?.length || 0}</span>
        </div>
        <div className="hm-messenger-new">
          <label className="hm-messenger-searchbox">
            <span aria-hidden="true">⌕</span>
            <input value={nick} onChange={(e) => { setNick(e.target.value); setMatches(null); }} onKeyDown={(e) => { if (e.key === "Enter") void start(); }}
              placeholder={ru ? "Поиск собеседника" : "Find a person"} aria-label={ru ? "Поиск собеседника по нику" : "Find a person by nickname"}
              maxLength={21} />
          </label>
          <button type="button" onClick={() => void start()} disabled={searching} aria-label={ru ? "Найти собеседника" : "Find person"}>{searching ? "…" : ru ? "Найти" : "Find"}</button>
        </div>
      {matches !== null && (
        <section className="hm-messenger-search-results card" aria-live="polite">
          <b>{ru ? `Найдено собеседников: ${matches.length}` : `People found: ${matches.length}`}</b>
          {matches.length === 0 ? <p className="text-sm opacity-70">{ru ? "Ник не найден. Попробуйте проверить написание." : "Nickname not found. Check the spelling."}</p> : (
            <div className="space-y-2">
              {matches.map((person) => (
                <div key={person.name} className="hm-messenger-search-person">
                  <Avatar name={person.name} src={person.avatar} size={44} />
                  <div className="min-w-0 flex-1">
                    <Link href={profileUrl(person.name)} className="hm-messenger-peer-nick">@{person.name}</Link>
                    {person.bio && <p className="truncate text-xs opacity-70">{person.bio}</p>}
                  </div>
                  <div className="hm-messenger-search-actions">
                    <Link href={profileUrl(person.name)} className="hm-messenger-search-profile">{ru ? "Профиль" : "Profile"}</Link>
                    <button type="button" className="hm-messenger-search-message" onClick={() => openConversation(person.name)}>{ru ? "Написать" : "Message"}</button>{star(person.name, person.avatar)}
                    <CallButton name={person.name} className="hm-search-call" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
        {contactsBlock}
        <div className="hm-messenger-chat-list">
          {chats?.filter((c) => !isContact(c.name)).map((c) => (
            <div key={c.name} className={`hm-messenger-chat-row hm-messenger-chat-row-card ${c.name === open ? "is-active" : ""}`}>
              <Avatar name={c.name} src={c.avatar} size={44} />
              <span className="hm-messenger-chat-copy">
                <Link href={profileUrl(c.name)} className="hm-messenger-chat-name hm-messenger-peer-nick">@{c.name}</Link>
                <button type="button" className="hm-messenger-chat-open" onClick={() => setOpen(c.name)}>{preview(c.last)}</button>
                <span className="hm-messenger-peer-actions">
                  <Link href={profileUrl(c.name)}>{ru ? "Профиль" : "Profile"}</Link>
                  <button type="button" onClick={() => setOpen(c.name)}>{ru ? "Сообщение" : "Message"}</button>
                  <CallButton name={c.name} className="!px-2 !py-1 !text-[11px]" />{star(c.name, c.avatar)}
                </span>
              </span>
              <span className="hm-messenger-chat-meta">
                <small>{new Date(c.last.created).toLocaleDateString(ru ? "ru-RU" : "en-US", { day: "numeric", month: "short" })}</small>
                {c.unread > 0 && <b>{c.unread > 99 ? "99+" : c.unread}</b>}
              </span>
            </div>
          ))}
          {chats?.length === 0 && <p className="hm-messenger-empty">{ru ? "Начните общение — найдите человека по нику." : "Start a conversation by nickname."}</p>}
        </div>
      </aside>
      <div className="hm-messenger-active">
        <DmThread name={open} token={token} draft={draft} onBack={() => { setOpen(""); setDraft(""); refresh(); }} onChanged={refresh} />
      </div>
    </div>
  );

  return (
    <div className="hm-messenger-list space-y-3">
      {draft && (
        <section className="card text-sm space-y-1" style={{ borderColor: "#f5b301" }}>
          <b>{ru ? "Кому отправить ссылку?" : "Who should get the link?"}</b>
          <p className="opacity-70 break-all">{draft}</p>
          <p className="opacity-70">{ru ? "Выберите переписку ниже или введите ник. Текст появится в поле сообщения, останется нажать «Отправить»." : "Pick a conversation below or enter a nickname. The text will appear in the message box, then press Send."}</p>
          <button type="button" className="underline opacity-70" onClick={() => setDraft("")}>{ru ? "Отмена" : "Cancel"}</button>
        </section>
      )}
      <section className="hm-messenger-startbar">
        <label className="hm-messenger-searchbox">
          <span aria-hidden="true">⌕</span>
          <input value={nick} onChange={(e) => { setNick(e.target.value); setMatches(null); }} onKeyDown={(e) => { if (e.key === "Enter") void start(); }}
            placeholder={ru ? "Найти собеседника" : "Find a person"} aria-label={ru ? "Поиск собеседника по нику" : "Find a person by nickname"}
            maxLength={21} />
        </label>
        <button type="button" className="hm-messenger-find" onClick={() => void start()} disabled={searching}>{searching ? "…" : ru ? "Найти" : "Find"}</button>
      </section>
      {matches !== null && (
        <section className="hm-messenger-search-results card" aria-live="polite">
          <b>{ru ? `Найдено собеседников: ${matches.length}` : `People found: ${matches.length}`}</b>
          {matches.length === 0 ? <p className="text-sm opacity-70">{ru ? "Ник не найден. Попробуйте проверить написание." : "Nickname not found. Check the spelling."}</p> : (
            <div className="space-y-2">
              {matches.map((person) => (
                <div key={person.name} className="hm-messenger-search-person">
                  <Avatar name={person.name} src={person.avatar} size={44} />
                  <div className="min-w-0 flex-1">
                    <Link href={profileUrl(person.name)} className="hm-messenger-peer-nick">@{person.name}</Link>
                    {person.bio && <p className="truncate text-xs opacity-70">{person.bio}</p>}
                  </div>
                  <div className="hm-messenger-search-actions">
                    <Link href={profileUrl(person.name)} className="hm-messenger-search-profile">{ru ? "Профиль" : "Profile"}</Link>
                    <button type="button" className="hm-messenger-search-message" onClick={() => openConversation(person.name)}>{ru ? "Написать" : "Message"}</button>{star(person.name, person.avatar)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
      {contactsBlock}
      <div className="space-y-2">
        {chats === null && <p className="text-center opacity-60">…</p>}
        {chats && chats.length === 0 && (
          <p className="card text-center opacity-70">
            {ru ? "Переписок пока нет. Найдите собеседника по нику выше или откройте его профиль." : "No conversations yet. Find someone by nickname above or open their profile."}
          </p>
        )}
        {chats?.filter((c) => !isContact(c.name)).map((c) => (
          <div key={c.name} className="card w-full flex items-start gap-3 !py-3">
            <Avatar name={c.name} src={c.avatar} size={48} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={profileUrl(c.name)} className="hm-messenger-peer-nick truncate">@{c.name}</Link>
                <span className="ms-auto text-[11px] opacity-60 shrink-0">{new Date(c.last.created).toLocaleDateString(ru ? "ru-RU" : "en-US", { day: "numeric", month: "short" })}</span>
              </div>
              <button type="button" onClick={() => setOpen(c.name)} className={`hm-messenger-chat-open block w-full text-start truncate text-sm ${c.unread ? "font-semibold" : "opacity-70"}`}>{preview(c.last)}</button>
              <div className="hm-messenger-peer-actions mt-2">
                <Link href={profileUrl(c.name)}>{ru ? "Профиль" : "Profile"}</Link>
                <button type="button" onClick={() => setOpen(c.name)}>{ru ? "Сообщение" : "Message"}</button>
                <CallButton name={c.name} className="!px-2 !py-1 !text-[11px]" />{star(c.name, c.avatar)}
              </div>
            </div>
            {c.unread > 0 && (
              <span className="shrink-0 min-w-[1.4rem] h-[1.4rem] px-1 rounded-full text-[11px] font-bold flex items-center justify-center" style={{ background: "#f5b301", color: "#2b1a00" }}>{c.unread > 99 ? "99+" : c.unread}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
