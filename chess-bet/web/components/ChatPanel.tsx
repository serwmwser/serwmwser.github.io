"use client";
import LoginPrompt from "./LoginPrompt";
import { useCallback, useEffect, useState } from "react";
import Avatar from "./Avatar";
import DmThread from "./DmThread";
import { useApp } from "@/lib/ctx";
import Link from "next/link";
import CallButton from "./CallButton";
import { profileUrl } from "@/lib/urls";
import { dmList, type DmChat } from "@/lib/dm";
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
  const [draft, setDraft] = useState(() => takeShareDraft()); // ссылка, которой делятся через «В Rook Club»
  const listMode = !peer;

  const refresh = useCallback(() => {
    if (!token || !listMode) return;
    dmList(token).then(setChats).catch(() => setChats((a) => a || []));
  }, [token, listMode]);
  useEffect(() => { setChats(null); refresh(); }, [refresh]);
  useEffect(() => {
    if (!listMode || open || !token) return;
    const i = setInterval(() => { if (document.visibilityState === "visible") refresh(); }, 15_000);
    return () => clearInterval(i);
  }, [listMode, open, token, refresh]);

  const start = () => {
    const v = nick.trim().replace(/^@/, "");
    if (!NICK.test(v)) { toast(ru ? "Введите ник: 3–20 символов, латиница, цифры или _" : "Enter a nickname: 3–20 letters, digits or _", "err"); return; }
    setOpen(v.toLowerCase()); setNick("");
  };

  if (!token) {
    return <LoginPrompt text={ru ? "Чтобы писать сообщения, подключите кошелёк (подпись бесплатна)." : "To send messages, connect your wallet (the signature is free)."} />;
  }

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
            <input value={nick} onChange={(e) => setNick(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") start(); }}
              placeholder={ru ? "Поиск собеседника" : "Find a person"} aria-label={ru ? "Поиск собеседника по нику" : "Find a person by nickname"}
              maxLength={21} />
          </label>
          <button type="button" onClick={start} aria-label={ru ? "Найти собеседника" : "Find person"}>{ru ? "Найти" : "Find"}</button>
        </div>
        <div className="hm-messenger-chat-list">
          {chats?.map((c) => (
            <div key={c.name} className={`hm-messenger-chat-row hm-messenger-chat-row-card ${c.name === open ? "is-active" : ""}`}>
              <Avatar name={c.name} src={c.avatar} size={44} />
              <span className="hm-messenger-chat-copy">
                <Link href={profileUrl(c.name)} className="hm-messenger-chat-name hm-messenger-peer-nick">@{c.name}</Link>
                <button type="button" className="hm-messenger-chat-open" onClick={() => setOpen(c.name)}>{c.last.mine ? (ru ? "Вы: " : "You: ") : ""}{parseVoice(c.last.text) ? (ru ? "🎤 Голосовое сообщение" : "🎤 Voice message") : parseFile(c.last.text) ? (ru ? "📎 Вложение" : "📎 Attachment") : c.last.text}</button>
                <span className="hm-messenger-peer-actions">
                  <Link href={profileUrl(c.name)}>{ru ? "Профиль" : "Profile"}</Link>
                  <button type="button" onClick={() => setOpen(c.name)}>{ru ? "Сообщение" : "Message"}</button>
                  <CallButton name={c.name} className="!px-2 !py-1 !text-[11px]" />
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
          <input value={nick} onChange={(e) => setNick(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") start(); }}
            placeholder={ru ? "Найти собеседника" : "Find a person"} aria-label={ru ? "Поиск собеседника по нику" : "Find a person by nickname"}
            maxLength={21} />
        </label>
        <button type="button" className="hm-messenger-find" onClick={start}>{ru ? "Найти" : "Find"}</button>
      </section>
      <div className="space-y-2">
        {chats === null && <p className="text-center opacity-60">…</p>}
        {chats && chats.length === 0 && (
          <p className="card text-center opacity-70">
            {ru ? "Переписок пока нет. Найдите собеседника по нику выше или откройте его профиль." : "No conversations yet. Find someone by nickname above or open their profile."}
          </p>
        )}
        {chats?.map((c) => (
          <div key={c.name} className="card w-full flex items-start gap-3 !py-3">
            <Avatar name={c.name} src={c.avatar} size={48} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={profileUrl(c.name)} className="hm-messenger-peer-nick truncate">@{c.name}</Link>
                <span className="ms-auto text-[11px] opacity-60 shrink-0">{new Date(c.last.created).toLocaleDateString(ru ? "ru-RU" : "en-US", { day: "numeric", month: "short" })}</span>
              </div>
              <button type="button" onClick={() => setOpen(c.name)} className={`hm-messenger-chat-open block w-full text-start truncate text-sm ${c.unread ? "font-semibold" : "opacity-70"}`}>{c.last.mine ? (ru ? "Вы: " : "You: ") : ""}{parseVoice(c.last.text) ? (ru ? "🎤 Голосовое сообщение" : "🎤 Voice message") : parseFile(c.last.text) ? (ru ? "📎 Вложение" : "📎 Attachment") : c.last.text}</button>
              <div className="hm-messenger-peer-actions mt-2">
                <Link href={profileUrl(c.name)}>{ru ? "Профиль" : "Profile"}</Link>
                <button type="button" onClick={() => setOpen(c.name)}>{ru ? "Сообщение" : "Message"}</button>
                <CallButton name={c.name} className="!px-2 !py-1 !text-[11px]" />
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
