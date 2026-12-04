"use client";
// Вкладка «Участники» (для владельца): список участников сообщества с аватаром, ролью и тарифом.
import { useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { profileUrl } from "@/lib/urls";
import { listMembers, type Community, type CommunityMember } from "@/lib/communities";

const date = (t: number, ru: boolean) => (t ? new Date(t).toLocaleDateString(ru ? "ru-RU" : "en-GB") : "");

export default function CommunityMembers({ c }: { c: Community }) {
  const { lang } = useApp();
  const { token } = useSocial();
  const ru = lang === "ru";
  const [items, setItems] = useState<CommunityMember[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!token) return;
    let alive = true;
    setFailed(false);
    listMembers(token, c.slug).then((r) => { if (alive) setItems(r.filter((m) => m.state === "active")); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [token, c.slug]);

  return (
    <section className="card space-y-3">
      <h2 className="text-lg font-bold">{ru ? "Участники" : "Members"}{items ? ` (${items.length})` : ""}</h2>
      {failed && <p className="text-sm opacity-70">{ru ? "Не удалось загрузить список." : "Could not load the list."}</p>}
      {!items && !failed && <p className="text-sm opacity-60">…</p>}
      {items && items.length === 0 && <p className="text-sm opacity-70">{ru ? "Пока нет участников." : "No members yet."}</p>}
      <ul className="grid gap-2 sm:grid-cols-2">
        {(items || []).map((m) => (
          <li key={m.addr} className="flex items-center gap-3 rounded-xl border border-black/10 dark:border-white/15 p-2">
            <Avatar name={m.name || "?"} size={40} />
            <div className="min-w-0 flex-1">
              {m.name
                ? <Link href={profileUrl(m.name)} className="block truncate text-sm font-semibold underline-offset-2 hover:underline">@{m.name}</Link>
                : <span className="block truncate text-sm font-semibold">{m.addr.slice(0, 6)}…{m.addr.slice(-4)}</span>}
              <span className="block truncate text-xs opacity-70">
                {m.role === "mod" ? (ru ? "Модератор · " : "Moderator · ") : ""}{m.planName}{m.joined ? ` · ${date(m.joined, ru)}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
