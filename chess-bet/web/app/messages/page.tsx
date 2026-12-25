"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import PageShell from "@/components/PageShell";
import ChatPanel from "@/components/ChatPanel";
import GuestInbox from "@/components/GuestInbox";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";

function MessagesContent() {
  const params = useSearchParams();
  const { lang } = useApp();
  const social = useSocial();
  const ru = lang === "ru";

  return (
    <PageShell
      wide
      showProfileDock={true}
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
