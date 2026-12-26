"use client";
// Список публикаций: миниатюра-формат, статус («Опубликовано», «Запланировано», «Черновик»),
// площадки, метрики и перенос запланированных постов по дням.

import { useApp } from "@/lib/ctx";
import { useDash } from "./store";
import { PLATFORMS, fmtNum, fmtWhen, platformCls, type DashPost, type PlatformId, type PostStatus } from "./types";

const STATUS: Record<PostStatus, { ru: string; en: string; icon: string; cls: string }> = {
  published: { ru: "Опубликовано", en: "Published", icon: "✓", cls: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300" },
  scheduled: { ru: "Запланировано", en: "Scheduled", icon: "◷", cls: "bg-violet-500/15 text-violet-700 border-violet-500/30 dark:text-violet-300" },
  draft: { ru: "Черновик", en: "Draft", icon: "✎", cls: "bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-300" },
};

export function StatusPill({ status }: { status: PostStatus }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const s = STATUS[status];
  return (
    <span className={"inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold " + s.cls}>
      <span aria-hidden="true">{s.icon}</span>{ru ? s.ru : s.en}
    </span>
  );
}

export function PlatformDots({ ids, max = 4 }: { ids: PlatformId[]; max?: number }) {
  const shown = ids.slice(0, max);
  const rest = ids.length - shown.length;
  return (
    <span className="inline-flex items-center gap-1">
      {shown.map((id) => {
        const p = PLATFORMS.find((x) => x.id === id);
        return p ? <span key={id} title={p.name} className={"rounded-md border px-1.5 py-0.5 text-[10px] font-bold " + platformCls(id)}>{p.short}</span> : null;
      })}
      {rest > 0 && <span className="text-[10px] font-semibold opacity-60">+{rest}</span>}
    </span>
  );
}

function Thumb({ p }: { p: DashPost }) {
  const isText = p.format === "текст" || p.format === "аудио";
  return (
    <span aria-hidden="true" className={"grid shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-600/25 to-teal-500/25 text-center text-[10px] font-extrabold leading-none " + (p.format === "9:16" ? "h-14 w-9" : "h-11 w-14")}>
      {isText ? (p.format === "аудио" ? "🎵" : "Aa") : p.format}
    </span>
  );
}

export default function RecentPosts({ limit, showActions = true }: { limit?: number; showActions?: boolean }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { posts, movePost, removePost } = useDash();
  const sorted = [...posts].sort((a, b) => b.at - a.at);
  const list = limit ? sorted.slice(0, limit) : sorted;

  if (!list.length) {
    return (
      <div className="rounded-2xl border border-dashed p-5 text-center text-sm opacity-65">
        {ru ? "Публикаций пока нет. Добавьте медиафайл и описание — пост появится здесь со статусом." : "No posts yet. Add a media file and a description and the post will show up here with its status."}
      </div>
    );
  }

  return (
    <ul className="divide-y rounded-2xl border bg-white dark:bg-slate-950">
      {list.map((p) => {
        return (
          <li key={p.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
            <Thumb p={p} />
            <div className="min-w-0 flex-1 basis-52">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="truncate text-sm font-bold" title={p.title}>{p.title}</p>
                <StatusPill status={p.status} />
                {p.origin === "demo" && <span className="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold opacity-60">{ru ? "пример" : "demo"}</span>}
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] opacity-70">
                <span>{p.status === "scheduled" ? (ru ? `на ${fmtWhen(p.at, ru)}` : `for ${fmtWhen(p.at, false)}`) : p.status === "published" ? fmtWhen(p.at, ru) : (ru ? "без даты" : "no date")}</span>
                <span aria-hidden="true">·</span>
                <PlatformDots ids={p.platforms} />
                {p.status === "published" && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">👁 {fmtNum(p.views)}</span>
                    <span className="tabular-nums">♥ {fmtNum(p.likes)}</span>
                  </>
                )}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {showActions && p.status === "scheduled" && (
                <>
                  <button type="button" onClick={() => movePost(p.id, -1)} className="rounded-lg border px-2 py-1 text-xs font-bold hover:bg-violet-500/10" aria-label={ru ? `Перенести «${p.title}» на день раньше` : `Move “${p.title}” one day earlier`} title={ru ? "На день раньше" : "One day earlier"}>−1 {ru ? "д" : "d"}</button>
                  <button type="button" onClick={() => movePost(p.id, 1)} className="rounded-lg border px-2 py-1 text-xs font-bold hover:bg-violet-500/10" aria-label={ru ? `Перенести «${p.title}» на день позже` : `Move “${p.title}” one day later`} title={ru ? "На день позже" : "One day later"}>+1 {ru ? "д" : "d"}</button>
                </>
              )}
              {p.link && (
                <a href={p.link} target="_blank" rel="noopener noreferrer" className="rounded-lg border px-2 py-1 text-xs font-bold hover:bg-violet-500/10">{ru ? "Открыть" : "Open"}</a>
              )}
              {showActions && (
                <button type="button" onClick={() => removePost(p.id)} className="rounded-lg px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-500/10" aria-label={ru ? `Удалить «${p.title}» из плана` : `Remove “${p.title}” from the plan`}>✕</button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
