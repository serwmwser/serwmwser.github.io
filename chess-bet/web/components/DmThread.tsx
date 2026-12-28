"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useApp } from "@/lib/ctx";
import { profileUrl } from "@/lib/urls";
import { DM_SYNC_EVENT, dmBlock, dmCancelPending, dmDelete, dmErr, dmReport, dmSend, dmThread, flushDmOutbox, type DmMsg, type DmThread as Thread } from "@/lib/dm";
import Avatar from "./Avatar";
import CallButton from "./CallButton";
import { useSocial } from "@/lib/social";
import VoiceBubble from "./VoiceBubble";
import { messageStamp } from "@/lib/msgTime";
import VoiceRecorder from "./VoiceRecorder";
import AttachButton from "./AttachButton";
import FileBubble from "./FileBubble";
import ContactButton from "./ContactButton";
import LinkedText from "./LinkedText";
import { parseFile } from "@/lib/attach";
import { parseVoice } from "@/lib/voice";
import { targetLang, translateError, translateText } from "@/lib/translate";

const MAX = 1000;
const merge = (a: DmMsg[], b: DmMsg[]) => {
  const seen = new Set(a.map((m) => m.id));
  return [...a, ...b.filter((m) => !seen.has(m.id))].sort((x, y) => x.id - y.id);
};

/** Окно переписки с одним игроком: сообщения обновляются каждые 5 секунд, пока вкладка открыта */
export default function DmThread({ name, token, onBack, onChanged, draft }: { name: string; token: string; onBack?: () => void; onChanged?: () => void; draft?: string }) {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { me } = useSocial();
  const [info, setInfo] = useState<Pick<Thread, "peer" | "blockedByMe" | "canSend"> | null>(null);
  const [msgs, setMsgs] = useState<DmMsg[]>([]);
  const [more, setMore] = useState(false);
  const [missing, setMissing] = useState(false);
  const [offlineError, setOfflineError] = useState(false);
  const [text, setText] = useState((draft || "").slice(0, MAX));
  const [tr, setTr] = useState<Record<number, { text: string; show: boolean } | "load">>({}); // переводы сообщений собеседника
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // прокручивать вниз, только если читатель уже внизу

  const apply = useCallback((t: Thread, replace: boolean) => {
    setInfo({ peer: t.peer, blockedByMe: t.blockedByMe, canSend: t.canSend });
    setMsgs((a) => { const m = replace ? t.messages : merge(a, t.messages); last.current = m.reduce((mx, x) => x.id > mx ? x.id : mx, 0); return m; });
  }, []);

  useEffect(() => {
    setInfo(null); setMsgs([]); setMissing(false); setOfflineError(false); last.current = 0; stick.current = true;
    if (!token) return;
    let alive = true;
    const firstLoad = () => dmThread(token, name).then((t) => {
      if (!alive) return;
      setOfflineError(false); setMissing(false); apply(t, true); setMore(t.more); onChanged?.();
    }).catch((e) => {
      if (!alive) return;
      if ((e as Error)?.message === "network") setOfflineError(true); else setMissing(true);
    });
    firstLoad();
    const tick = () => {
      if (document.visibilityState !== "visible" || navigator.onLine === false) return;
      dmThread(token, name, { after: last.current }).then((t) => {
        if (!alive) return;
        setOfflineError(false); setMissing(false); apply(t, false); if (t.messages.length) onChanged?.();
      }).catch(() => {});
    };
    const onSync = () => { if (alive) firstLoad(); };
    const onOnline = () => { void flushDmOutbox(); if (alive) firstLoad(); };
    const i = setInterval(tick, 5000);
    window.addEventListener(DM_SYNC_EVENT, onSync);
    window.addEventListener("online", onOnline);
    return () => { alive = false; clearInterval(i); window.removeEventListener(DM_SYNC_EVENT, onSync); window.removeEventListener("online", onOnline); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, token]);

  useEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs]);

  const older = async () => {
    if (!msgs.length) return;
    try {
      const t = await dmThread(token, name, { before: msgs[0].id });
      stick.current = false;
      setMsgs((a) => merge(t.messages, a)); setMore(t.more);
    } catch (e) { toast(dmErr(e, ru), "err"); }
  };
  const send = async () => {
    const v = text.trim();
    if (!v || busy) return;
    setBusy(true);
    try {
      const m = await dmSend(token, name, v);
      stick.current = true;
      setMsgs((a) => { const x = merge(a, [m]); last.current = Math.max(last.current, m.id); return x; });
      setText(""); onChanged?.();
    } catch (e) { toast(dmErr(e, ru), "err"); }
    finally { setBusy(false); }
  };
  const sendVoice = async (v: string) => {
    try {
      const m = await dmSend(token, name, v);
      stick.current = true;
      setMsgs((a) => { const x = merge(a, [m]); last.current = Math.max(last.current, m.id); return x; });
      onChanged?.();
    } catch (e) { toast(dmErr(e, ru), "err"); }
  };
  const del = async (id: number) => {
    if (id < 0) { dmCancelPending(id); setMsgs((a) => a.filter((m) => m.id !== id)); return; }
    if (!window.confirm(ru ? "Удалить сообщение у обоих?" : "Delete this message for both?")) return;
    try { await dmDelete(token, id); setMsgs((a) => a.filter((m) => m.id !== id)); } catch (e) { toast(dmErr(e, ru), "err"); }
  };
  const report = async (id: number) => {
    if (!window.confirm(ru ? "Пожаловаться на это сообщение?" : "Report this message?")) return;
    try { await dmReport(token, id); toast(ru ? "Жалоба отправлена" : "Report sent", "ok"); } catch (e) { toast(dmErr(e, ru), "err"); }
  };
  const block = async () => {
    if (!info) return;
    const on = !info.blockedByMe;
    if (on && !window.confirm(ru ? "Заблокировать игрока? Вы не сможете писать друг другу." : "Block this player? You will not be able to message each other.")) return;
    try { const b = await dmBlock(token, name, on); setInfo({ ...info, blockedByMe: b, canSend: !b && info.canSend }); } catch (e) { toast(dmErr(e, ru), "err"); }
  };

  // «Перевести» / «Показать оригинал»: перевод идёт на язык сайта
  const doTr = async (m: DmMsg) => {
    const cur = tr[m.id];
    if (cur === "load") return;
    if (cur) { setTr((a) => ({ ...a, [m.id]: { ...cur, show: !cur.show } })); return; }
    setTr((a) => ({ ...a, [m.id]: "load" }));
    try {
      const r = await translateText(token, m.text, targetLang(lang));
      if (r.same) { toast(ru ? "Сообщение уже на вашем языке" : "The message is already in your language", "info"); setTr((a) => { const b = { ...a }; delete b[m.id]; return b; }); return; }
      setTr((a) => ({ ...a, [m.id]: { text: r.text, show: true } }));
    } catch (e) {
      toast(translateError((e as Error).message, ru), "err");
      setTr((a) => { const b = { ...a }; delete b[m.id]; return b; });
    }
  };

  if (!token) return <section className="card text-center opacity-80">{ru ? "Войдите, чтобы писать сообщения." : "Sign in to send messages."}</section>;
  if (missing) return <section className="card text-center">{ru ? "Такого игрока нет." : "This player does not exist."}</section>;
  if (offlineError) return <section className="card text-center space-y-2"><b>{ru ? "Нет интернета" : "No internet"}</b><p className="text-sm opacity-70">{ru ? "Эта переписка ещё не сохранялась на устройстве. Откройте её один раз с интернетом, чтобы читать офлайн." : "This conversation is not saved on this device yet. Open it once online to read it offline."}</p></section>;
  if (!info) return <section className="card text-center opacity-70">…</section>;

  const time = (t: number) => messageStamp(t, ru);
  return (
    <section className="card hm-messenger-thread !p-0 overflow-hidden flex flex-col" style={{ minHeight: "60vh" }}>
      <header className="hm-messenger-thread-head flex items-center gap-2 px-3 py-2 border-b border-black/10 dark:border-white/10">
        {onBack && (
          <button type="button" onClick={onBack} aria-label={ru ? "Назад к списку чатов" : "Back to chats"} className="hm-messenger-back" title={ru ? "К списку чатов" : "Back to chats"}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </button>
        )}
        <Link href={profileUrl(info.peer.name)} className="hm-messenger-peer flex items-center gap-2 min-w-0 me-auto">
          <Avatar name={info.peer.name} src={info.peer.avatar} size={36} />
          <b className="truncate">@{info.peer.name}</b>
        </Link>
        <div className="hm-messenger-thread-actions flex items-center justify-end gap-1.5">
          <Link href={profileUrl(info.peer.name)} className="hm-messenger-profile-link">{ru ? "Профиль" : "Profile"}</Link>
          <CallButton name={info.peer.name} className="!px-2 !py-1 !text-xs" />
          <ContactButton name={info.peer.name} token={token} />
          <button type="button" onClick={block} className="hm-messenger-block" title={info.blockedByMe ? (ru ? "Разблокировать игрока" : "Unblock player") : (ru ? "Заблокировать игрока" : "Block player")}>
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></svg>
            <span>{info.blockedByMe ? (ru ? "Разблокировать" : "Unblock") : (ru ? "Блок" : "Block")}</span>
          </button>
        </div>
      </header>

      <p className="text-[11px] px-3 py-1.5 bg-amber-500/10 text-amber-700 dark:text-amber-300">
        {ru ? "Никому не сообщайте секретную фразу кошелька и не переходите по подозрительным ссылкам. Сообщения хранятся на сервере и не шифруются." : "Never share your wallet's secret phrase and do not open suspicious links. Messages are stored on the server and are not encrypted."}
      </p>

      <div ref={box} className="hm-messenger-message-list flex-1 overflow-y-auto px-3 py-2 space-y-2" style={{ maxHeight: "55vh" }}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
        {more && <button type="button" className="btn btn-ghost w-full !py-1.5 text-xs" onClick={older}>{ru ? "Показать ранее" : "Show earlier"}</button>}
        {msgs.length === 0 && <p className="text-center text-sm opacity-60 py-6">{ru ? "Сообщений пока нет. Напишите первым!" : "No messages yet. Say hello!"}</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`hm-messenger-message flex flex-col gap-0.5 ${m.mine ? "items-end" : "items-start"}`}>
            <div className={`flex items-center gap-1.5 text-[11px] font-semibold opacity-80 ${m.mine ? "flex-row-reverse" : ""}`}>
              <Avatar name={m.mine ? me?.name || "me" : info.peer.name} src={m.mine ? me?.avatar || "" : info.peer.avatar} size={20} />
              <span>{m.mine ? (ru ? "Вы" : "You") + (me?.name ? ` · @${me.name}` : "") : `@${info.peer.name}`}</span>
            </div>
            <div className={`hm-messenger-bubble max-w-[85%] rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap ${m.mine ? "is-mine" : "is-peer"}`}
              style={m.mine ? { background: "linear-gradient(90deg,#fde68a,#f5b301)", color: "#2b1a00" } : { background: "rgba(127,127,127,.16)" }}>
              {(() => { const v = parseVoice(m.text); if (v) return <VoiceBubble path={v.path} sec={v.sec} />; const fl = parseFile(m.text); if (fl) return <FileBubble f={fl} ru={ru} />; const t = tr[m.id]; return <LinkedText text={t && t !== "load" && t.show ? t.text : m.text} ru={ru} />; })()}
              <div className="mt-1 flex items-center gap-2 text-[10px] opacity-60">
                <span>{time(m.created)}{m.mine && m.read && !m.pending && !m.failed ? " ✓✓" : ""}{m.mine && m.pending ? (ru ? " · ждёт отправки" : " · waiting to send") : ""}{m.mine && m.failed ? (ru ? " · не отправлено" : " · not sent") : ""}</span>
                {m.mine ? <button type="button" onClick={() => del(m.id)} className="underline">{m.id < 0 ? (ru ? "отменить" : "cancel") : (ru ? "удалить" : "delete")}</button>
                  : <button type="button" onClick={() => report(m.id)} className="underline">{ru ? "пожаловаться" : "report"}</button>}
                {!m.mine && !parseVoice(m.text) && !parseFile(m.text) && (
                  <button type="button" onClick={() => void doTr(m)} disabled={tr[m.id] === "load"} className="underline">
                    🌐 {tr[m.id] === "load" ? "…" : tr[m.id] && tr[m.id] !== "load" && (tr[m.id] as { show: boolean }).show ? (ru ? "оригинал" : "original") : ru ? "перевести" : "translate"}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {info.canSend ? (
        <>
        <div className="hm-messenger-composer flex items-end gap-2 p-2 border-t border-black/10 dark:border-white/10">
          <textarea value={text} rows={2} maxLength={MAX} onChange={(e) => setText(e.target.value.slice(0, MAX))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={ru ? "Сообщение…" : "Message…"} aria-label={ru ? "Текст сообщения" : "Message text"}
            className="flex-1 min-w-0 rounded-xl border px-3 py-2 bg-transparent outline-none resize-none text-sm" />
          <AttachButton token={token} onFile={sendVoice} />
          <VoiceRecorder token={token} onVoice={sendVoice} />
          <div className="flex flex-col items-center gap-1 shrink-0">
            <span className="text-[10px] opacity-50">{MAX - text.length}</span>
            <button type="button" className="btn btn-primary shrink-0 !rounded-full" style={{ padding: 7, minHeight: 0, lineHeight: 0 }} disabled={busy || !text.trim()} onClick={send} aria-label={ru ? "Отправить" : "Send"} title={ru ? "Отправить" : "Send"}>{busy ? "…" : <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M2 21l21-9L2 3v7l15 2-15 2z" /></svg>}</button>
          </div>
        </div>
        <details className="px-3 pb-2 text-xs opacity-70">
          <summary className="cursor-pointer">{ru ? "🎤 Голосовое не записывается?" : "🎤 Voice message not recording?"}</summary>
          <p className="mt-1 leading-relaxed">{ru
            ? "Разрешите микрофон приложению, в котором открыт сайт (Bitget Wallet, Chrome или другое): Настройки телефона → Приложения → название приложения → Разрешения → Микрофон → Разрешить. Затем закройте приложение полностью и откройте заново. Голосовое можно записать и с компьютера."
            : "Allow the microphone for the app that opens the site (Bitget Wallet, Chrome or another): phone Settings → Apps → the app → Permissions → Microphone → Allow. Then close the app completely and reopen it. You can also record voice messages on a computer."}</p>
        </details>
        </>
      ) : (
        <p className="text-center text-sm opacity-70 p-3 border-t border-black/10 dark:border-white/10">
          {info.blockedByMe ? (ru ? "Вы заблокировали этого игрока. Разблокируйте, чтобы написать." : "You blocked this player. Unblock to write.") : ru ? "Этот игрок не принимает ваши сообщения." : "This player does not accept your messages."}
        </p>
      )}
    </section>
  );
}
