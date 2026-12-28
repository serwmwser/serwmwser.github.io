"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useApp } from "@/lib/ctx";
import { profileUrl, ROUTES } from "@/lib/urls";
import { useSocial } from "@/lib/social";
import { API_URL } from "@/lib/config";

export default function UnifiedProfileDock() {
  const { lang } = useApp();
  const social = useSocial();
  const ru = lang === "ru";
  // свёрнут по умолчанию; выбор запоминаем в браузере (если хранилище недоступно, просто не запоминаем)
  const [open, setOpen] = useState(false);
  useEffect(() => { try { setOpen(localStorage.getItem("hm.dock.open") === "1"); } catch { /* ничего */ } }, []);
  const toggle = () => setOpen((v) => { const n = !v; try { localStorage.setItem("hm.dock.open", n ? "1" : "0"); } catch { /* ничего */ } return n; });
  // баланс TCH в общем профиле: виден во всех разделах, в том числе на телефоне
  const [tch, setTch] = useState<number | null>(null);
  useEffect(() => {
    if (!social.token) { setTch(null); return; }
    const [wallet, tok] = social.token.split("|");
    let alive = true;
    const load = () => fetch(`${API_URL}/api/tch/me`, { cache: "no-store", headers: { authorization: `Bearer ${tok}`, "x-wallet": wallet } })
      .then((r) => r.json()).then((j) => { if (alive && j && j.ok) setTch(Number(j.balance) || 0); }).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    const vis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", vis);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [social.token]);
  return (
    <aside className="hm-global-profile-dock">
      {social.me ? (
        <section className="hm-profile-card">
          <div className="hm-profile-card-top">
            <span className="hm-profile-kicker">{ru ? "ВАШ HIMEET" : "YOUR HIMEET"}</span>
            <span className="hm-profile-online"><i />{ru ? "Аккаунт активен" : "Account active"}</span>
          </div>
          <button type="button" className="hm-profile-identity hm-profile-toggle" onClick={toggle} aria-expanded={open}>
            <Avatar name={social.me.name} src={social.me.avatar} size={open ? 54 : 40} />
            <span className="min-w-0"><b>@{social.me.name}</b><small>{open ? (ru ? "Мой единый профиль" : "My unified profile") : (ru ? "Нажмите, чтобы раскрыть" : "Tap to expand")}</small></span>
            <span className="hm-profile-chevron" aria-hidden="true">▾</span>
          </button>
          {open && (
          <div className="hm-profile-more">
          <Link className="hm-profile-edit" href={profileUrl(social.me.name)} prefetch={false}>{ru ? "Открыть профиль" : "Open profile"}</Link>
          {tch !== null && (
            <Link className="hm-profile-tch" href={profileUrl(social.me.name) + "&tab=tch"} prefetch={false}>
              <span aria-hidden="true">🪙</span>
              <b>{(tch / 1e6).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 })} TCH</b>
              <small>{ru ? "Мои токены" : "My tokens"}</small>
            </Link>
          )}
          {social.me.bio && <p className="hm-profile-bio">{social.me.bio}</p>}
          <div className="hm-profile-stats">
            <span><b>{social.me.followers}</b><small>{ru ? "Подписчики" : "Followers"}</small></span>
            <span><b>{social.me.following}</b><small>{ru ? "Подписки" : "Following"}</small></span>
            <span><b>{social.me.posts}</b><small>{ru ? "Посты" : "Posts"}</small></span>
          </div>
          <Link className="hm-profile-edit" href={profileUrl(social.me.name) + "&edit=1"} prefetch={false}>{ru ? "Редактировать профиль" : "Edit profile"}</Link>
          <div className="hm-profile-links">
            <Link href={ROUTES.communities} prefetch={false}>{ru ? "Сообщества" : "Communities"}</Link>
            <Link href={ROUTES.ads} prefetch={false}>{ru ? "Объявления" : "Classifieds"}</Link>
            <Link href={ROUTES.chess} prefetch={false}>{ru ? "Игры" : "Games"}</Link>
            <Link href={ROUTES.messages} prefetch={false}>{ru ? "Общение" : "Messages"}</Link>
          </div>
          <p className="hm-profile-footnote">{ru ? "Один профиль для всех разделов HiMeet." : "One profile across all HiMeet sections."}</p>
          </div>
          )}
        </section>
      ) : (
        <section className="hm-profile-card hm-profile-guest">
          <span className="hm-profile-kicker">HIMEET</span>
          <b>{ru ? "Ваш единый профиль" : "Your unified profile"}</b>
          <p>{ru ? "Войдите, чтобы управлять профилем во всех разделах." : "Sign in to manage your profile across all sections."}</p>
          <Link className="hm-profile-edit" href={ROUTES.profile} prefetch={false}>{ru ? "Открыть профиль" : "Open profile"}</Link>
        </section>
      )}
    </aside>
  );
}