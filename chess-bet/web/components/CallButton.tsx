"use client";
// Кнопка «Позвонить» на странице профиля. Гостям показывает «Войдите, чтобы позвонить» (открывает подключение кошелька). Скрыта в своём профиле.
import { useEffect, useState } from "react";
import { useConnectModal } from "thirdweb/react";
import { chain, client } from "@/lib/config";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { callOnline, callUser, useCallState } from "@/lib/calls";
import { wallets } from "./Header";

export default function CallButton({ name, className = "", compact = false }: { name: string; className?: string; compact?: boolean }) {
  const { lang, dark, toast } = useApp();
  const { addr, token, me, signIn } = useSocial();
  const { connect } = useConnectModal();
  const ru = lang === "ru";
  const call = useCallState();
  const [st, setSt] = useState<{ online: boolean; busy: boolean; site: boolean } | null>(null);

  const mine = !!me?.name && me.name.toLowerCase() === name.toLowerCase();

  // узнаём, в сети ли человек (обновляем раз в 20 секунд, пока вкладка открыта)
  useEffect(() => {
    if (!token || mine || !name) return;
    let on = true;
    const load = () => { if (!document.hidden) callOnline(token, name).then((r) => { if (on) setSt(r); }); };
    load();
    const t = setInterval(load, 20000);
    return () => { on = false; clearInterval(t); };
  }, [token, name, mine]);

  if (!name || mine) return null;

  // гость: кошелёк не подключён — открываем подключение; подключён, но нет входа — просим подпись
  if (!token) {
    const login = () => {
      if (!addr) { void connect({ client, chain, wallets, theme: dark ? "dark" : "light", size: "compact", title: "HiMeet" }); return; }
      void signIn().catch(() => toast(ru ? "Не удалось войти. Подпишите сообщение в кошельке" : "Could not sign in. Sign the message in your wallet", "err"));
    };
    return (
      <button type="button" className={"btn btn-ghost " + className} onClick={login} title={ru ? "Звонки доступны после входа на сайт" : "Calls are available after signing in"}>
        📞 {compact ? (ru ? "Войти" : "Sign in") : ru ? "Войдите, чтобы позвонить" : "Sign in to call"}
      </button>
    );
  }

  // звонить можно всегда: кнопки блокируются, только пока идёт ваш собственный звонок
  const inCall = call.status !== "idle" && call.status !== "off";
  const presence = !st ? null
    : st.busy ? { c: "#ef4444", t: ru ? "разговаривает" : "on a call" }
    : st.site ? { c: "#22c55e", t: ru ? "на сайте" : "on the site" }
    : st.online ? { c: "#f59e0b", t: ru ? "в сети" : "online" }
    : { c: "#9ca3af", t: ru ? "вне сети" : "offline" };

  const start = (video: boolean) => { void callUser(name, video); };

  return (
    <span className={"hm-call-actions " + (compact ? "hm-call-compact " : "") + className}>
      {presence && (
        <span className="hm-call-presence" title={ru ? "Статус собеседника" : "Contact status"}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: presence.c, display: "inline-block", flex: "0 0 auto" }} />
          {presence.t}
        </span>
      )}
      <button type="button" className="btn btn-ghost hm-call-button hm-call-audio" disabled={inCall} title={ru ? "Голосовой звонок" : "Voice call"} aria-label={ru ? "Голосовой звонок" : "Voice call"} onClick={() => start(false)}>
        {compact ? "📞" : `📞 ${ru ? "Позвонить" : "Call"}`}
      </button>
      <button type="button" className="btn btn-primary hm-call-button hm-call-video" disabled={inCall} title={ru ? "Видеозвонок" : "Video call"} aria-label={ru ? "Видеозвонок" : "Video call"} onClick={() => start(true)}>
        {compact ? "📹" : `📹 ${ru ? "Видеозвонок" : "Video call"}`}
      </button>
    </span>
  );
}
