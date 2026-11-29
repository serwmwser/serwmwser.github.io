"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PageShell from "@/components/PageShell";
import ChatPanel from "@/components/ChatPanel";
import GuestInbox from "@/components/GuestInbox";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { ROUTES } from "@/lib/urls";

function MessagesContent() {
  const params = useSearchParams();
  const { lang } = useApp();
  const social = useSocial();
  const ru = lang === "ru";

  return (
    <PageShell
      wide
      showProfileDock={false}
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
