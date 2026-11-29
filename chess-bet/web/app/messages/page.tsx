"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PageShell from "@/components/PageShell";
import ChatPanel from "@/components/ChatPanel";
import GuestInbox from "@/components/GuestInbox";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { ROUTES, profileUrl } from "@/lib/urls";
import Avatar from "@/components/Avatar";

function MessagesContent() {
  const params = useSearchParams();
  const { lang } = useApp();
  const social = useSocial();
  const ru = lang === "ru";

  return (
    <PageShell
      wide
      title={ru ? "Общение и сообщения" : "Messages"}
      intro={ru
        ? "Общайтесь с участниками HiMeet, отправляйте сообщения и звоните прямо из переписки."
        : "Chat with HiMeet members, send messages and call directly from conversations."}
    >
      <div className="hm-messenger-page-grid pb-24">
        <div className="min-w-0 space-y-4">
          {social.token && <GuestInbox token={social.token} />}
          <ChatPanel
            token={social.token}
            addr={social.addr}
            busy={social.busy}
            signIn={social.signIn}
            initial={params.get("with") || ""}
          />
        </div>
        <aside className="hm-profile-dock">
          {social.me ? (
            <section className="hm-profile-card">
              <div className="hm-profile-card-top">
                <span className="hm-profile-kicker">{ru ? "ВАШ HIMEET" : "YOUR HIMEET"}</span>
                <span className="hm-profile-online"><i />{ru ? "Аккаунт активен" : "Account active"}</span>
              </div>
              <a className="hm-profile-identity" href={profileUrl(social.me.name)}>
                <Avatar name={social.me.name} src={social.me.avatar} size={58} />
                <span className="min-w-0">
                  <b>@{social.me.name}</b>
                  <small>{ru ? "Мой единый профиль" : "My unified profile"}</small>
                </span>
                <span className="hm-profile-arrow">↗</span>
              </a>
              {social.me.bio && <p className="hm-profile-bio">{social.me.bio}</p>}
              <div className="hm-profile-stats">
                <span><b>{social.me.followers}</b><small>{ru ? "Подписчики" : "Followers"}</small></span>
                <span><b>{social.me.following}</b><small>{ru ? "Подписки" : "Following"}</small></span>
                <span><b>{social.me.posts}</b><small>{ru ? "Посты" : "Posts"}</small></span>
              </div>
              <a className="hm-profile-edit" href={profileUrl(social.me.name) + "&edit=1"}>✎ {ru ? "Редактировать профиль" : "Edit profile"}</a>
              <div className="hm-profile-links">
                <a href={ROUTES.communities}>◉ {ru ? "Сообщества" : "Communities"}</a>
                <a href={ROUTES.ads}>▤ {ru ? "Объявления" : "Classifieds"}</a>
                <a href={ROUTES.chess}>♞ {ru ? "Игры" : "Games"}</a>
              </div>
              <p className="hm-profile-footnote">{ru ? "Один профиль используется во всех разделах HiMeet." : "One profile is shared across every HiMeet section."}</p>
            </section>
          ) : (
            <section className="hm-profile-card hm-profile-guest">
              <span className="hm-profile-kicker">HIMEET</span>
              <b>{ru ? "Ваш единый профиль" : "Your unified profile"}</b>
              <p>{ru ? "Войдите, чтобы управлять профилем и использовать его во всех разделах." : "Sign in to manage your profile across all sections."}</p>
              <a className="hm-profile-edit" href={ROUTES.profile}>{ru ? "Открыть профиль" : "Open profile"}</a>
            </section>
          )}
        </aside>
      </div>
      <nav aria-label={ru ? "Нижняя навигация" : "Bottom navigation"} className="hm-bottom-nav fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]">
        <div className="hm-bottom-inner mx-auto grid max-w-3xl grid-cols-6 gap-1 px-2 py-2">
          <a href={ROUTES.home + "#games"} className="hm-bottom-item">
            <span className="text-xl leading-none" aria-hidden="true">⌂</span><span>{ru ? "Главная" : "Home"}</span>
          </a>
          <a href={ROUTES.messages} aria-current="page" className="hm-bottom-item hm-bottom-item-active">
            <span className="text-xl leading-none" aria-hidden="true">💬</span><span>{ru ? "Общение" : "Chat"}</span>
          </a>
          <a href={ROUTES.chess} className="hm-bottom-item">
            <span className="text-xl leading-none" aria-hidden="true">♞</span><span>{ru ? "Играть" : "Play"}</span>
          </a>
          <a href={ROUTES.tournaments} className="hm-bottom-item">
            <span className="text-xl leading-none" aria-hidden="true">🏆</span><span>{ru ? "Турниры" : "Tournaments"}</span>
          </a>
          <a href={ROUTES.profile} className="hm-bottom-item">
            <span className="text-xl leading-none" aria-hidden="true">◎</span><span>{ru ? "Профиль" : "Profile"}</span>
          </a>
          <a href={ROUTES.token} className="hm-bottom-item">
            <span className="text-xl leading-none" aria-hidden="true">◈</span><span>{ru ? "Заработать" : "Earn"}</span>
          </a>
        </div>
      </nav>
    </PageShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<section className="card text-center opacity-70">…</section>}>
      <MessagesContent />
    </Suspense>
  );
}
