"use client";
import Link from "next/link";
import PageShell from "@/components/PageShell";
import OfflineGames from "@/components/OfflineGames";
import { useApp } from "@/lib/ctx";

/** Отдельная страница бесплатных офлайн-игр: открывается из раздела «Игры» и не смешивается с шахматами. */
export default function OfflineGamesClient() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <PageShell
      title={ru ? "Офлайн-игры" : "Offline games"}
      intro={ru
        ? "15 игр без интернета и ставок: от крестиков-ноликов и судоку до шашек, морского боя и косынки. Играйте с телефона или компьютера."
        : "15 games with no internet and no stakes: from tic-tac-toe and sudoku to checkers, battleship and solitaire. Play on a phone or desktop."}
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <a href="/play/" className="underline">HiMeet · {ru ? "Игры" : "Games"}</a> › <span>{ru ? "Офлайн-игры" : "Offline games"}</span>
      </nav>
      <section className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-label={ru ? "Игры HiMeet" : "HiMeet games"}>
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-bold">{ru ? "Мультяшные шахматы и другие игры HiMeet" : "Cartoon chess and other HiMeet games"}</h2>
          <p className="text-sm opacity-80">{ru
            ? "Мультяшные шахматы с ботом, партии с друзьями и другие игры платформы — бесплатно, без ставок."
            : "Cartoon chess against the bot, games with friends and other platform games — free, no stakes."}</p>
        </div>
        <Link href="/play/#games" prefetch={false} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#FFA05C] px-4 py-2 text-center text-sm font-semibold text-[#071A3A]">
          {ru ? "Открыть игры HiMeet →" : "Open HiMeet games →"}
        </Link>
      </section>
      <OfflineGames lang={lang} />
    </PageShell>
  );
}
