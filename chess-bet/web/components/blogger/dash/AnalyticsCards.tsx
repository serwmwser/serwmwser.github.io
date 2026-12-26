"use client";
// Аналитика: три карточки-метрики (просмотры за 7 дней, вовлечённость, лучший формат),
// столбцы по дням и распределение просмотров по форматам.

import { useApp } from "@/lib/ctx";
import { useDash } from "./store";
import { fmtViews } from "./types";

function Delta({ v, ru }: { v: number; ru: boolean }) {
  if (!v) return <span className="text-[11px] opacity-60">{ru ? "без изменений" : "no change"}</span>;
  const up = v > 0;
  return (
    <span className={"text-[11px] font-bold " + (up ? "text-emerald-600" : "text-red-600")}>
      {up ? "▲" : "▼"} {Math.abs(Math.round(v))}% {ru ? "к прошлой неделе" : "vs last week"}
    </span>
  );
}

export default function AnalyticsCards() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { analytics, posts } = useDash();
  const { views7d, viewsDelta, engagement, engagementDelta, bestFormat, bestFormatNote, formats, days } = analytics;
  const maxDay = Math.max(1, ...days.map((d) => d.value));
  const published = posts.filter((p) => p.status === "published").length;

  const card = "rounded-2xl border bg-white p-4 shadow-sm dark:bg-slate-950";
  return (
    <section aria-labelledby="analytics-cards-title" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="analytics-cards-title" className="text-base font-extrabold">{ru ? "Обзор за 7 дней" : "7-day overview"}</h2>
        <span className="text-[11px] opacity-60">{ru ? `По ${published} опубликованным постам вашего плана` : `Across ${published} published posts in your plan`}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <div className={card}>
          <p className="text-xs font-semibold opacity-65">{ru ? "Просмотры за 7 дней" : "Views in 7 days"}</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{fmtViews(views7d, ru)}</p>
          <div className="mt-1.5"><Delta v={viewsDelta} ru={ru} /></div>
          <div className="mt-3 flex h-12 items-end gap-1" role="img" aria-label={ru ? "Просмотры по дням недели" : "Views by day of the week"}>
            {days.map((d) => (
              <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${d.label}: ${fmtViews(d.value, ru)}`}>
                <div className={"w-full rounded-t-md " + (d.value === maxDay && d.value > 0 ? "bg-emerald-500" : "bg-violet-500/60")} style={{ height: `${Math.max(6, Math.round((d.value / maxDay) * 100))}%` }} />
                <span className="text-[9px] leading-none opacity-60">{d.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <p className="text-xs font-semibold opacity-65">{ru ? "Вовлечённость" : "Engagement"}</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight">{engagement ? `${engagement}%` : "—"}</p>
          <div className="mt-1.5"><Delta v={engagementDelta} ru={ru} /></div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-violet-500/15" aria-hidden="true">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-600 to-emerald-500" style={{ width: `${Math.min(100, Math.max(2, engagement))}%` }} />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed opacity-60">{ru ? "Лайки, разделённые на просмотры. Ориентир для коротких видео — 3–6%." : "Likes divided by views. A good benchmark for short video is 3–6%."}</p>
        </div>

        <div className={card}>
          <p className="text-xs font-semibold opacity-65">{ru ? "Лучший формат" : "Best format"}</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight">{bestFormat && bestFormat !== "—" ? bestFormat : "—"}</p>
          <p className="mt-1.5 text-[11px] opacity-70">{bestFormatNote || (ru ? "Опубликуйте посты в разных форматах — покажем, что заходит лучше." : "Publish posts in different formats and we will show what works best.")}</p>
          {formats.length > 1 && (
            <ul className="mt-3 space-y-1.5">
              {formats.slice(0, 4).map((f) => (
                <li key={f.format} className="flex items-center gap-2 text-[11px]">
                  <span className="w-12 shrink-0 font-semibold tabular-nums">{f.format}</span>
                  <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-violet-500/15"><span className="block h-full rounded-full bg-violet-600" style={{ width: `${Math.max(2, f.share)}%` }} /></span>
                  <span className="w-9 shrink-0 text-right tabular-nums opacity-70">{f.share}%</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <p className="text-[11px] leading-relaxed opacity-60">
        {ru
          ? "Цифры в панели — это ваш локальный контент-план с демо-примерами. Подключение реальных API YouTube, TikTok и других площадок появится в следующих версиях."
          : "These numbers come from your local content plan with demo examples. Real YouTube, TikTok and other platform APIs will be connected in later versions."}
      </p>
    </section>
  );
}
