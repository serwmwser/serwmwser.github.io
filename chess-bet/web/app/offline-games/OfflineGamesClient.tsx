"use client";
import PageShell from "@/components/PageShell";
import OfflineGames from "@/components/OfflineGames";
import { useApp } from "@/lib/ctx";

/** Отдельная страница пяти офлайн-игр: открывается из раздела «Игры» и не смешивается с шахматами. */
export default function OfflineGamesClient() {
  const { lang } = useApp();
  const ru = lang === "ru";
  return (
    <PageShell
      title={ru ? "Офлайн-игры" : "Offline games"}
      intro={ru
        ? "Пять игр без интернета и ставок: крестики-нолики, 2048, змейка, сапёр и пятнашки. Играйте с телефона или компьютера."
        : "Five games with no internet and no stakes: tic-tac-toe, 2048, snake, minesweeper and the 15-puzzle. Play on a phone or desktop."}
      wide
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <a href="/play/" className="underline">HiMeet · {ru ? "Игры" : "Games"}</a> › <span>{ru ? "Офлайн-игры" : "Offline games"}</span>
      </nav>
      <OfflineGames lang={lang} />
    </PageShell>
  );
}
