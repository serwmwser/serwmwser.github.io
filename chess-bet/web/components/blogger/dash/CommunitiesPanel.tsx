"use client";
// Вкладка «Сообщества HiMeet»: живая лента главного сообщества (туда уходит «Опубликовать сейчас»)
// и ссылки на каталог и свои сообщества. Если сервер недоступен, показываются только ссылки.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import CommunityPosts from "@/components/CommunityPosts";
import { MAIN_SLUG, communityUrl, getCommunity, myCommunities, type Community } from "@/lib/communities";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { hrefForAppRoute } from "@/lib/routeRegistry";

export default function CommunitiesPanel() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { token } = useSocial();
  const [main, setMain] = useState<Community | null>(null);
  const [mine, setMine] = useState<Community[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let alive = true;
    if (!token) { setState("error"); return; }
    setState("loading");
    getCommunity(token, MAIN_SLUG)
      .then((c) => { if (alive) { setMain(c); setState("ready"); } })
      .catch(() => { if (alive) setState("error"); });
    myCommunities(token)
      .then((list) => { if (alive) setMine(list.filter((c) => c.slug !== MAIN_SLUG)); })
      .catch(() => { /* список «моих сообществ» просто не покажется */ });
    return () => { alive = false; };
  }, [token, retry]);

  const reload = useCallback(() => setRetry((n) => n + 1), []);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold">{ru ? "Сообщества HiMeet" : "HiMeet Communities"}</h2>
            <p className="mt-1 max-w-2xl text-sm opacity-70">
              {ru
                ? "Кнопка «Опубликовать сейчас» в еженедельнике отправляет пост в ленту главного сообщества HiMeet. Здесь видно, что уже опубликовано, и можно ответить читателям."
                : "The “Publish now” button in the week planner sends a post to the HiMeet main community feed. Here you can see what is already published and reply to readers."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={hrefForAppRoute("communities")} className="rounded-xl border px-3.5 py-2 text-sm font-bold hover:bg-violet-500/10">{ru ? "Каталог сообществ" : "Community catalog"}</Link>
            <a href={communityUrl(MAIN_SLUG)} className="rounded-xl bg-violet-700 px-3.5 py-2 text-sm font-bold text-white hover:opacity-90">{ru ? "Открыть ленту HiMeet" : "Open the HiMeet feed"}</a>
          </div>
        </div>

        {mine.length > 0 && (
          <div className="mt-4">
            <p className="mb-1.5 text-xs font-bold opacity-70">{ru ? "Мои сообщества" : "My communities"}</p>
            <ul className="flex flex-wrap gap-1.5">
              {mine.slice(0, 12).map((c) => (
                <li key={c.slug}>
                  <a href={communityUrl(c.slug)} className="inline-flex max-w-[240px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold hover:bg-violet-500/10">
                    <span className="truncate">{c.name}</span>
                    {c.paid && <span className="text-[10px] opacity-60" aria-hidden="true">★</span>}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label={ru ? "Лента главного сообщества" : "Main community feed"}>
        {state === "loading" && (
          <div className="space-y-3" role="status" aria-live="polite">
            <span className="sr-only">{ru ? "Загружаем ленту…" : "Loading the feed…"}</span>
            {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border bg-violet-500/5" />)}
          </div>
        )}
        {state === "error" && (
          <div className="rounded-2xl border border-dashed p-5 text-center">
            <p className="text-sm opacity-75">
              {ru ? "Не удалось загрузить ленту — возможно, нет связи или нужно войти заново." : "Could not load the feed — the network may be down or you may need to sign in again."}
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={reload} className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-violet-500/10">{ru ? "Повторить" : "Try again"}</button>
              <a href={communityUrl(MAIN_SLUG)} className="rounded-xl border px-4 py-2 text-sm font-bold hover:bg-violet-500/10">{ru ? "Открыть ленту на сайте" : "Open the feed on the site"}</a>
            </div>
          </div>
        )}
        {state === "ready" && main && (
          <div className="rounded-2xl border bg-white p-3 sm:p-4 dark:bg-slate-950">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="text-sm font-extrabold">{main.name || "HiMeet"}</p>
              <p className="text-[11px] opacity-65">{ru ? `Участников: ${main.members}` : `Members: ${main.members}`}</p>
            </div>
            <CommunityPosts c={main} />
          </div>
        )}
      </section>
    </div>
  );
}
