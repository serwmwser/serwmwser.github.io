"use client";
// Недельная сетка контент-плана: 7 дней × 3 слота (10:00, 15:00, 19:00).
// Пост переносится перетаскиванием (мышь) или в два касания (телефон): нажать на пост, затем на ячейку.

import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { useApp } from "@/lib/ctx";
import { useDash } from "./store";
import { addDays, dayKey, startOfWeek, slotAt, slotHour, DAYS_EN, DAYS_RU, fmtWhen, type DashPost } from "./types";
import { PlatformDots } from "./RecentPosts";

const SLOT_LABEL = ["10:00", "15:00", "19:00"] as const;

export default function PublishScheduler() {
  const { lang, toast } = useApp();
  const ru = lang === "ru";
  const { posts, reschedule, removePost } = useDash();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [dragId, setDragId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  const pickedRef = useRef<string | null>(null);
  pickedRef.current = pickedId;

  // Еженедельник на телефоне: пока телефон держат вертикально и экран узкий, сетка сама
  // показывается повёрнутой на 90° — все 7 дней видны сразу. Повернули телефон — сетка
  // становится обычной; кнопка «📱 Повернуть экран» / «Обычный вид» — запасной переключатель.
  const [phonePortrait, setPhonePortrait] = useState(false);
  const [flat, setFlat] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(orientation: portrait) and (max-width: 640px)");
    const on = () => setPhonePortrait(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  const rotated = phonePortrait && !flat;

  const todayKey = dayKey(new Date());
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const weekKeys = useMemo(() => new Set(days.map(dayKey)), [days]);

  // Ячейка → посты: запланированные и опубликованные на этой неделе.
  const cells = useMemo(() => {
    const map = new Map<string, DashPost[]>();
    const timed = new Set<string>();
    for (const p of posts) {
      if (p.status === "draft" || !p.at) continue;
      const d = new Date(p.at);
      const k = dayKey(d);
      if (!weekKeys.has(k)) continue;
      const key = `${k}|${slotHour(p.at)}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
      timed.add(p.id);
    }
    return map;
  }, [posts, weekKeys]);

  const drafts = posts.filter((p) => p.status === "draft");
  const weekCount = [...cells.values()].reduce((s, l) => s + l.length, 0);

  const moveTo = (id: string, target: number) => {
    const p = posts.find((x) => x.id === id);
    if (!p) return;
    if (p.status !== "draft" && p.at === target) return;
    if (target < Date.now() - 60_000) { toast(ru ? "Это время уже прошло — выберите ячейку позже" : "That time has passed — pick a later slot", "err"); return; }
    reschedule(id, target);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>, target: number) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain") || dragId;
    setDragId(null);
    setOverKey(null);
    if (id) { setPickedId(null); moveTo(id, target); }
  };

  const onCellClick = (target: number) => {
    const id = pickedRef.current;
    if (!id) return;
    setPickedId(null);
    moveTo(id, target);
  };

  const onCellKey = (e: KeyboardEvent<HTMLDivElement>, target: number) => {
    if (e.key === "Enter" || e.key === " ") {
      if (pickedRef.current) { e.preventDefault(); onCellClick(target); }
    }
    if (e.key === "Escape") setPickedId(null);
  };

  const rangeLabel = () => {
    const a = days[0], b = days[6];
    const f = (d: Date, withMonth: boolean) => d.toLocaleDateString(ru ? "ru-RU" : "en-US", withMonth ? { day: "numeric", month: "short" } : { day: "numeric" });
    if (a.getMonth() === b.getMonth()) return `${f(a, false)}–${f(b, true)} ${b.getFullYear()}`;
    return `${f(a, true)} – ${f(b, true)} ${b.getFullYear()}`;
  };

  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5 dark:bg-slate-950" aria-labelledby="scheduler-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFlat((v) => !v)}
            aria-pressed={rotated}
            title={rotated
              ? (ru ? "Показать сетку как обычно, с прокруткой вбок" : "Show the grid normally, scrolling sideways")
              : (ru ? "Повернуть сетку: все 7 дней сразу" : "Rotate the grid: all 7 days at once")}
            className="shrink-0 rounded-lg border border-violet-500/40 bg-violet-500/10 px-2.5 py-1.5 text-xs font-bold text-violet-700 sm:hidden dark:text-violet-300"
          >
            {rotated ? (ru ? "↕ Обычный вид" : "↕ Normal view") : (ru ? "📱 Повернуть экран" : "📱 Rotate")}
          </button>
          <div>
            <h2 id="scheduler-title" className="text-base font-extrabold">{ru ? "Еженедельник публикаций" : "Publishing week"}</h2>
            <p className="text-[11px] opacity-65">{rangeLabel()} · {ru ? `в плане: ${weekCount}` : `in plan: ${weekCount}`}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setWeekStart((w) => addDays(w, -7))} className="rounded-lg border px-2.5 py-1.5 text-sm font-bold hover:bg-violet-500/10" aria-label={ru ? "Предыдущая неделя" : "Previous week"}>‹</button>
          <button type="button" onClick={() => setWeekStart(startOfWeek(new Date()))} className="rounded-lg border px-3 py-1.5 text-xs font-bold hover:bg-violet-500/10">{ru ? "Эта неделя" : "This week"}</button>
          <button type="button" onClick={() => setWeekStart((w) => addDays(w, 7))} className="rounded-lg border px-2.5 py-1.5 text-sm font-bold hover:bg-violet-500/10" aria-label={ru ? "Следующая неделя" : "Next week"}>›</button>
        </div>
      </div>

      <p className="mb-2 text-[11px] leading-relaxed opacity-65">
        {ru
          ? "Перетащите запланированный пост или черновик в нужный день и время. На телефоне: коснитесь поста, затем коснитесь ячейки."
          : "Drag a scheduled post or draft into a day and time. On a phone: tap the post, then tap the slot."}
      </p>

      {/* На телефоне в вертикальном положении сетка сама повёрнута в горизонтальное (см. .sched-land в globals.css),
          на широком экране и в горизонтальном положении телефона — обычный ряд из 7 дней. */}
      <div className={rotated ? "mb-2 rounded-xl border border-violet-500/30 bg-violet-500/[.06] px-2 py-1.5 text-[11px] font-semibold text-violet-700 dark:text-violet-300" : "hidden"}>
        {ru ? "📱 Сетка развёрнута в горизонтальное положение — все 7 дней видны сразу. Поверните телефон боком, и она встанет как обычно." : "📱 The grid is rotated to landscape — all 7 days at once. Turn the phone sideways and it returns to normal."}
      </div>
      <div className={"sched-stage" + (rotated ? " sched-land" : "")}>
      <div className="sched-scroll -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="sched-grid grid min-w-[760px] grid-cols-[52px_repeat(7,minmax(0,1fr))] gap-1.5" role="grid" aria-label={ru ? "Сетка публикаций на неделю" : "Weekly publishing grid"}>
          <div role="columnheader" aria-hidden="true" />
          {days.map((d, i) => {
            const key = dayKey(d);
            const today = key === todayKey;
            return (
              <div role="columnheader" key={key} className={"rounded-xl px-1 py-1.5 text-center " + (today ? "bg-violet-700 text-white" : "bg-violet-500/[.06]")}>
                <p className="text-xs font-extrabold">{(ru ? DAYS_RU : DAYS_EN)[i]}</p>
                <p className={"text-[11px] tabular-nums " + (today ? "opacity-90" : "opacity-65")}>{d.getDate()} {d.toLocaleDateString(ru ? "ru-RU" : "en-US", { month: "short" }).replace(".", "")}</p>
              </div>
            );
          })}

          {SLOT_LABEL.map((label, si) => {
            const hour = Number(label.slice(0, 2));
            return (
              <div key={label} role="row" className="contents">
                <div role="rowheader" className="flex items-start justify-end pr-1 pt-2 text-[11px] font-bold tabular-nums opacity-60">{label}</div>
                {days.map((d) => {
                  const dayK = dayKey(d);
                  const cellKey = `${dayK}|${hour}`;
                  const target = slotAt(d, hour);
                  const list = cells.get(cellKey) || [];
                  const past = target < Date.now() - 60_000;
                  const over = overKey === cellKey;
                  const pickable = !!pickedId;
                  return (
                    <div
                      key={cellKey}
                      role="gridcell"
                      tabIndex={0}
                      aria-label={`${(ru ? DAYS_RU : DAYS_EN)[days.indexOf(d)]}, ${label}`}
                      aria-selected={over}
                      onClick={() => onCellClick(target)}
                      onKeyDown={(e) => onCellKey(e, target)}
                      onDragOver={(e) => { if (dragId) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; if (overKey !== cellKey) setOverKey(cellKey); } }}
                      onDragLeave={() => { if (overKey === cellKey) setOverKey(null); }}
                      onDrop={(e) => onDrop(e, target)}
                      className={
                        "sched-cell min-h-[92px] rounded-xl border p-1 transition outline-none focus-visible:ring-2 focus-visible:ring-violet-500 " +
                        (over ? "border-violet-500 bg-violet-500/15" : "border-dashed " + (past ? "border-current/10 opacity-60" : "border-current/20")) +
                        (pickable && !past ? " cursor-pointer hover:border-violet-500 hover:bg-violet-500/[.07]" : "")
                      }
                    >
                      {list.length === 0 ? (
                        <span className="sched-empty grid h-full min-h-[80px] place-items-center text-center text-[10px] leading-tight opacity-45">
                          {pickable ? (ru ? "Перенести сюда" : "Move here") : past ? "—" : (ru ? "+ слот свободен" : "+ free slot")}
                        </span>
                      ) : (
                        <ul className="space-y-1">
                          {list.map((p) => {
                            const picked = pickedId === p.id;
                            const draggable = p.status === "scheduled" || p.status === "draft";
                            return (
                              <li key={p.id}>
                                <div
                                  draggable={draggable}
                                  onDragStart={(e) => { setDragId(p.id); setPickedId(null); e.dataTransfer.setData("text/plain", p.id); e.dataTransfer.effectAllowed = "move"; }}
                                  onDragEnd={() => { setDragId(null); setOverKey(null); }}
                                  onClick={(e) => {
                                    if (!draggable) return;
                                    e.stopPropagation();
                                    setPickedId(picked ? null : p.id);
                                  }}
                                  title={`${p.title} — ${fmtWhen(p.at, ru)}`}
                                  className={
                                    "rounded-lg border px-1.5 py-1 text-[11px] leading-tight transition " +
                                    (p.status === "published" ? "border-emerald-500/30 bg-emerald-500/10" : "cursor-grab border-violet-500/40 bg-violet-500/10 active:cursor-grabbing") +
                                    (picked ? " ring-2 ring-violet-500" : "") + (dragId === p.id ? " opacity-50" : "")
                                  }
                                >
                                  <p className="line-clamp-2 font-bold">
                                    {p.status === "published" ? "✓ " : ""}{p.title}
                                  </p>
                                  <span className="mt-0.5 flex items-center justify-between gap-1">
                                    <PlatformDots ids={p.platforms} max={3} />
                                    <span className="text-[10px] tabular-nums opacity-60">{p.at ? new Date(p.at).toLocaleTimeString(ru ? "ru-RU" : "en-US", { hour: "2-digit", minute: "2-digit" }) : ""}</span>
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      </div>

      <div className="mt-4 rounded-2xl border border-dashed p-3">
        <p className="mb-1.5 text-xs font-bold">{ru ? "Идеи и черновики" : "Ideas and drafts"} <span className="font-normal opacity-60">({drafts.length})</span></p>
        {drafts.length === 0 ? (
          <p className="text-[11px] opacity-60">{ru ? "Черновиков нет. Пустой черновик в форме публикации тоже можно поставить в сетку." : "No drafts. An empty draft in the composer can also be placed on the grid."}</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {drafts.map((p) => {
              const picked = pickedId === p.id;
              return (
                <li key={p.id} className={"flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] " + (picked ? "border-violet-500 bg-violet-500/15 ring-2 ring-violet-500" : "bg-violet-500/[.06]")}>
                  <button type="button" onClick={() => setPickedId(picked ? null : p.id)} className="max-w-[200px] truncate font-semibold" title={ru ? "Выбрать, затем коснитесь ячейки" : "Select, then tap a slot"}>{p.title}</button>
                  <button type="button" onClick={() => { if (pickedId === p.id) setPickedId(null); removePost(p.id); }} className="px-1 text-red-600 hover:opacity-70" aria-label={`${ru ? "Удалить" : "Remove"} ${p.title}`}>✕</button>
                </li>
              );
            })}
          </ul>
        )}
        {pickedId && (
          <p className="mt-2 text-[11px] font-semibold text-violet-600">
            {ru ? "Пост выбран — теперь коснитесь (или нажмите) нужной ячейки в сетке. Esc — отмена." : "A post is selected — now tap the slot you want. Esc to cancel."}
          </p>
        )}
      </div>
    </section>
  );
}
