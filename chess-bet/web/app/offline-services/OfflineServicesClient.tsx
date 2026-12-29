"use client";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import OfflineServices from "@/components/OfflineServices";
import { useApp } from "@/lib/ctx";

/** Общая страница офлайн-сервисов: /offline-services/ и короткий вход /breathing/. */
export default function OfflineServicesClient({ mode = "all" }: { mode?: "all" | "breathing" }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const breathingOnly = mode === "breathing";
  return (
    <PageShell
      title={breathingOnly
        ? (ru ? "Дыхание — Офлайн-сервисы" : "Breathing — Offline services")
        : (ru ? "Офлайн-сервисы" : "Offline services")}
      intro={breathingOnly
        ? (ru
          ? "Дыхательные практики 4–7–8, квадратное дыхание, 5–5, удлинённый выдох и спокойное дыхание. Работают без интернета, история сессий хранится на телефоне."
          : "Breathing practices: 4–7–8, box breathing, 5–5, extended exhale and calm breathing. They work offline and session history stays on your phone.")
        : (ru
          ? "Дыхательные практики, медитации и релаксация, белый шум и звуки природы, зарядка для глаз и упражнения для спины. Всё работает без интернета: звук создаётся на устройстве, история сессий хранится на телефоне."
          : "Breathing practices, meditation and relaxation, white noise and nature sounds, an eye workout and back exercises. Everything works offline: sound is generated on your device and session history stays on your phone.")}
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <Link href="/" className="underline">HiMeet</Link> ›{" "}
        {breathingOnly ? <Link href="/offline-services/" className="underline">{ru ? "Офлайн-сервисы" : "Offline services"}</Link> : <span>{ru ? "Офлайн-сервисы" : "Offline services"}</span>}
        {breathingOnly && <> › <span>{ru ? "Дыхание" : "Breathing"}</span></>}
      </nav>
      {!breathingOnly && (
        <section className="card space-y-2" aria-label={ru ? "Офлайн-игры" : "Offline games"}>
          <h2 className="text-lg font-bold">{ru ? "Офлайн-игры" : "Offline games"}</h2>
          <p className="text-sm opacity-80">{ru
            ? "15 бесплатных игр без интернета и ставок: от крестиков-ноликов и судоку до шашек, морского боя и косынки. Они также остаются в разделе «Играть»."
            : "15 free games with no internet and no stakes: from tic-tac-toe and sudoku to checkers, battleship and solitaire. They also remain in the Play section."}</p>
          <Link href="/offline-games/" prefetch={false} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-700 px-4 py-2 text-sm font-semibold text-white">
            {ru ? "Открыть офлайн-игры" : "Open offline games"}
          </Link>
        </section>
      )}
      <OfflineServices lang={lang} initialTab={breathingOnly ? "breathing" : undefined} />
    </PageShell>
  );
}
