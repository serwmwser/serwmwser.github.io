"use client";
import LoginPrompt from "@/components/LoginPrompt";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import PageShell from "@/components/PageShell";
import Avatar from "@/components/Avatar";
import DailyQuests from "@/components/DailyQuests";
import { useApp } from "@/lib/ctx";
import { useSocial } from "@/lib/social";
import { ROUTES, profileUrl } from "@/lib/urls";
import { clockText, hhmm, tourErr, useNow, useTournament, useTournaments, type TourInfo, type TourStatus } from "@/lib/tournaments";

const tourUrl = (id: string) => `${ROUTES.tournaments}?id=${encodeURIComponent(id)}`;

const STATUS: Record<TourStatus, [string, string]> = {
  upcoming: ["Скоро", "Upcoming"], running: ["Идёт", "Live"], finishing: ["Завершается", "Finishing"],
  finished: ["Завершён", "Finished"], cancelled: ["Отменён", "Cancelled"],
};
function Badge({ s, ru }: { s: TourStatus; ru: boolean }) {
  const live = s === "running";
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${live ? "bg-emerald-500 text-white" : "bg-black/10 dark:bg-white/10"}`}>
      {live ? "● " : ""}{ru ? STATUS[s][0] : STATUS[s][1]}
    </span>
  );
}

/** Подпись времени: до старта или до конца */
function timerText(t: TourInfo, now: number, ru: boolean): string {
  if (t.status === "upcoming") return `${ru ? "Старт через" : "Starts in"} ${clockText(t.start - now)}`;
  if (t.status === "running") return `${ru ? "До конца" : "Ends in"} ${clockText(t.end - now)}`;
  if (t.status === "finishing") return ru ? "Доигрываются последние партии" : "Last games are finishing";
  return "";
}

function Rules({ ru }: { ru: boolean }) {
  return (
    <section className="card space-y-2">
      <h2 className="text-lg font-bold">{ru ? "Как это работает" : "How it works"}</h2>
      <ul className="list-disc ps-5 space-y-1 text-sm opacity-90">
        {ru ? (
          <>
            <li>Блиц-арена каждый час (3 минуты на партию, 30 минут турнира) и дневная арена в 18:00 UTC (5 минут, 60 минут турнира).</li>
            <li>Вход бесплатный и без ставок. Нужен вход на сайте. Записаться можно заранее и даже после старта, до последних 5 минут.</li>
            <li>Пока вы на странице турнира, сервер сам подбирает соперника и открывает партию. Закончили партию — вернитесь на страницу, и начнётся следующая.</li>
            <li>Победа даёт 2 очка, ничья 1. Партии короче 5 ходов очков не дают (кроме мата).</li>
            <li>Не пришли в партию за 90 секунд, и вы выбываете из турнира. Ушли из партии на 2 минуты, засчитывается поражение.</li>
            <li>Награды: очки XP, значок «Первый турнир» и кубки за 1–3 места (если сыграли минимум 4 человека). Денег в турнирах нет.</li>
          </>
        ) : (
          <>
            <li>A blitz arena every hour (3 minutes per game, 30-minute tournament) and a daily arena at 18:00 UTC (5 minutes, 60-minute tournament).</li>
            <li>Free entry, no stakes. You need to be signed in. Join in advance or after the start, until the last 5 minutes.</li>
            <li>While you stay on the tournament page, the server pairs you with an opponent and opens the game. When a game ends, come back to the page and the next one starts.</li>
            <li>A win gives 2 points, a draw 1. Games shorter than 5 moves give no points (except checkmate).</li>
            <li>Do not show up within 90 seconds and you are removed from the tournament. Leave a game for 2 minutes and it counts as a loss.</li>
            <li>Rewards: XP points, the “First tournament” badge and cups for places 1–3 (if at least 4 players took part). No money is involved.</li>
          </>
        )}
      </ul>
    </section>
  );
}

function ListView({ token, signIn }: { token: string; signIn: () => Promise<string> }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { data, skew, error } = useTournaments(token);
  const now = useNow() + skew;
  return (
    <>
      <section className="space-y-3" aria-label={ru ? "Ближайшие турниры" : "Upcoming tournaments"}>
        <h2 className="text-lg font-bold">{ru ? "Ближайшие турниры" : "Upcoming tournaments"}</h2>
        {!data && <p className="text-sm opacity-60">{error ? (ru ? "Не удалось загрузить список" : "Could not load the list") : "…"}</p>}
        {data?.live.map((t) => (
          <Link key={t.id} href={tourUrl(t.id)} className="card block hover:brightness-105 transition">
            <div className="flex items-center justify-between gap-2">
              <b>{ru ? t.ru : t.en}</b>
              <Badge s={t.status} ru={ru} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-80">
              <span>🕒 {hhmm(t.start)}–{hhmm(t.end)}</span>
              <span>👥 {t.players}</span>
              {t.registered && <span className="font-semibold text-emerald-600">✓ {ru ? "вы записаны" : "you are in"}</span>}
            </div>
            <div className="mt-1 text-sm font-semibold">{timerText(t, now, ru)}</div>
          </Link>
        ))}
      </section>

      {!token && <LoginPrompt text={ru ? "Подключите кошелёк, чтобы участвовать в турнирах." : "Connect your wallet to join tournaments."} />}

      {data && data.past.length > 0 && (
        <section className="space-y-3" aria-label={ru ? "Недавние турниры" : "Recent tournaments"}>
          <h2 className="text-lg font-bold">{ru ? "Недавние турниры" : "Recent tournaments"}</h2>
          {data.past.map((t) => (
            <Link key={t.id} href={tourUrl(t.id)} className="card block hover:brightness-105 transition">
              <div className="flex items-center justify-between gap-2">
                <b>{ru ? t.ru : t.en} · {hhmm(t.start)}</b>
                <Badge s={t.status} ru={ru} />
              </div>
              {t.top.length > 0 && (
                <div className="mt-1 text-sm opacity-80">
                  {t.top.map((p, i) => <span key={p.name} className="me-3">{["🥇", "🥈", "🥉"][i]} {p.name} ({p.score})</span>)}
                </div>
              )}
            </Link>
          ))}
        </section>
      )}

      <DailyQuests token={token} signIn={signIn} />
      <Rules ru={ru} />
    </>
  );
}

function DetailView({ id, token, signIn }: { id: string; token: string; signIn: () => Promise<string> }) {
  const { lang } = useApp();
  const ru = lang === "ru";
  const { one, skew, error, busy, join, leave } = useTournament(id, token);
  const now = useNow() + skew;

  if (!one) {
    return (
      <section className="card text-center text-sm opacity-70">
        {error ? tourErr(error, ru) : "…"}
        <div className="mt-3"><Link href={ROUTES.tournaments} className="btn btn-ghost !py-2">{ru ? "← Все турниры" : "← All tournaments"}</Link></div>
      </section>
    );
  }
  const t = one.tour, me = one.me;
  const open = (t.status === "upcoming" || t.status === "running") && now < t.end - 5 * 60_000;
  const registered = !!me?.registered;

  return (
    <>
      <Link href={ROUTES.tournaments} className="text-sm underline opacity-80">{ru ? "← Все турниры" : "← All tournaments"}</Link>
      <section className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{ru ? t.ru : t.en}</h2>
          <Badge s={t.status} ru={ru} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm opacity-80">
          <span>🕒 {hhmm(t.start)}–{hhmm(t.end)}</span>
          <span>👥 {t.players}</span>
          <span>⏱ {t.minutes} {ru ? "мин на партию" : "min per game"}</span>
        </div>
        <div className="text-base font-semibold">{timerText(t, now, ru)}</div>

        {registered && t.status === "running" && !me?.current && (
          <p className="rounded-xl bg-emerald-500/10 p-3 text-sm">
            ⏳ {ru ? "Ищем соперника… Оставайтесь на этой странице, партия откроется сама." : "Looking for an opponent… Stay on this page, the game will open by itself."}
          </p>
        )}
        {registered && t.status === "upcoming" && (
          <p className="rounded-xl bg-emerald-500/10 p-3 text-sm">✓ {ru ? "Вы записаны. Оставайтесь на странице: партия начнётся после старта." : "You are in. Stay on this page: your game starts after the kick-off."}</p>
        )}
        {me && registered && (
          <p className="text-sm">{ru ? "Ваши очки" : "Your score"}: <b>{me.score}</b> · {ru ? "партий" : "games"}: {me.games}{me.rank ? ` · ${ru ? "место" : "rank"} ${me.rank}` : ""}</p>
        )}

        {error && <p className="text-sm text-red-500">{tourErr(error, ru)}</p>}

        <div className="flex flex-wrap gap-2">
          {token && !registered && open && <button type="button" disabled={busy} className="btn btn-primary" onClick={() => void join()}>{ru ? "Участвовать" : "Join"}</button>}
          {token && registered && open && !me?.current && <button type="button" disabled={busy} className="btn btn-ghost" onClick={() => void leave()}>{ru ? "Выйти из турнира" : "Leave"}</button>}
          {token && !registered && !open && (t.status === "upcoming" || t.status === "running") && <span className="text-sm opacity-70">{ru ? "Вход закрыт: до конца осталось меньше 5 минут" : "Entry closed: less than 5 minutes left"}</span>}
        </div>
      </section>

      <section className="card space-y-2" aria-label={ru ? "Таблица" : "Standings"}>
        <h2 className="text-lg font-bold">{ru ? "Таблица" : "Standings"}</h2>
        {one.standings.length === 0 ? (
          <p className="text-sm opacity-60">{ru ? "Пока никого. Станьте первым!" : "Nobody yet. Be the first!"}</p>
        ) : (
          <ol className="divide-y divide-black/5 dark:divide-white/10">
            {one.standings.map((s) => (
              <li key={s.name} className={`flex items-center gap-3 py-2 ${s.me ? "font-semibold" : ""}`}>
                <span className="w-7 text-center text-sm opacity-70">{s.rank <= 3 && s.games > 0 ? ["🥇", "🥈", "🥉"][s.rank - 1] : s.rank}</span>
                <Avatar name={s.name} src={s.avatar} size={32} />
                <Link href={profileUrl(s.name)} className="truncate hover:underline">{s.name}</Link>
                <span className="ms-auto flex items-center gap-3 text-sm">
                  <span title={ru ? "Победы / партии" : "Wins / games"} className="opacity-60">{s.wins}/{s.games}</span>
                  <span title={s.playing ? (ru ? "Играет" : "Playing") : s.online ? (ru ? "Ждёт пару" : "Waiting") : (ru ? "Не на странице" : "Away")}>{s.playing ? "♟" : s.online ? "🟢" : "⚪"}</span>
                  <b className="w-8 text-end">{s.score}</b>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <Rules ru={ru} />
    </>
  );
}

function Content() {
  const { lang } = useApp();
  const ru = lang === "ru";
  const s = useSocial();
  const id = useSearchParams().get("id") || "";
  return (
    <PageShell
      title={ru ? "Шахматные турниры" : "Free Chess Tournaments"}
      intro={ru ? "Бесплатные арены каждый час: играйте, набирайте очки, получайте значки и кубки." : "Free arenas every hour: play, score points, earn badges and cups."}
    >
      <nav aria-label="Breadcrumb" className="text-xs opacity-70">
        <Link href={ROUTES.home} className="underline">HiMeet</Link> › <span>{ru ? "Турниры" : "Tournaments"}</span>
      </nav>
      <section className="card space-y-2" aria-labelledby="tournament-intro">
        <h2 id="tournament-intro" className="text-lg font-bold">
          {ru ? "Бесплатные шахматные турниры онлайн" : "Free online chess tournaments"}
        </h2>
        <p className="text-sm opacity-90">
          {ru
            ? "Участвуйте в бесплатных шахматных турнирах HiMeet: блиц-арены проходят каждый час, а ежедневная арена начинается в 18:00 UTC. Вход без оплаты и денежных ставок."
            : "Join free online chess tournaments on HiMeet. Blitz arenas run every hour, and the daily arena starts at 18:00 UTC. Entry is free and no money is at stake."}
        </p>
        <p className="text-sm opacity-90">
          {ru
            ? "Играйте партии, набирайте турнирные очки и получайте XP, значки и кубки за призовые места. Для участия войдите в HiMeet и запишитесь на открытую арену."
            : "Play rated tournament games, earn points, XP and badges, and compete for cups. Sign in to HiMeet and join an open arena to take part."}
        </p>
      </section>
      {id ? <DetailView id={id} token={s.token} signIn={s.signIn} /> : <ListView token={s.token} signIn={s.signIn} />}
      <nav className="card space-y-2" aria-label={ru ? "Другие разделы HiMeet" : "Explore more on HiMeet"}>
        <h2 className="text-lg font-bold">{ru ? "Другие возможности HiMeet" : "Explore more on HiMeet"}</h2>
        <p className="text-sm opacity-80">
          {ru
            ? "Продолжите играть, тренировать тактику и общаться с шахматным сообществом."
            : "Keep playing, practise tactics and connect with the chess community."}
        </p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Link href={ROUTES.chess} className="underline">{ru ? "Играть в шахматы онлайн" : "Play online chess"}</Link>
          <Link href={ROUTES.puzzles} className="underline">{ru ? "Шахматные задачи" : "Chess puzzles"}</Link>
          <Link href={ROUTES.communities} className="underline">{ru ? "Шахматные сообщества" : "Chess communities"}</Link>
          <Link href={ROUTES.join} className="underline">{ru ? "Создать профиль HiMeet" : "Create a HiMeet profile"}</Link>
        </div>
      </nav>
    </PageShell>
  );
}

export default function TournamentsPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-3xl px-3 pt-8 pb-12 space-y-4">
        <nav aria-label="Breadcrumb" className="text-xs opacity-70"><a className="underline" href="/">HiMeet</a> › Tournaments</nav>
        <h1 className="text-2xl font-extrabold">Free Online Chess Tournaments on HiMeet</h1>
        <section className="space-y-2">
          <h2 className="text-lg font-bold">Play free chess tournaments online</h2>
          <p>Join hourly blitz arenas and the daily chess tournament starting at 18:00 UTC. Tournament entry is free: there is no entry fee and no money stake. Sign in to HiMeet, choose an open arena and register while registration is available.</p>
          <p>Play your games, earn tournament points and compete with other players on the standings table. Players can earn XP, badges and cups for tournament participation and results. The tournament page shows the current arena status, start and end times, player count and standings.</p>
        </section>
        <section lang="ru" className="space-y-2">
          <h2 className="text-lg font-bold">Бесплатные шахматные турниры онлайн</h2>
          <p>Участвуйте в блиц-аренах HiMeet каждый час и в ежедневном турнире, который начинается в 18:00 UTC. Вход бесплатный: нет вступительного взноса и денежных ставок. Войдите в HiMeet, выберите открытую арену и зарегистрируйтесь, пока регистрация доступна.</p>
          <p>Играйте партии, набирайте турнирные очки и соревнуйтесь в таблице результатов. За участие и результаты можно получать XP, значки и кубки. На странице турниров отображаются статус арены, время начала и окончания, число игроков и турнирная таблица.</p>
        </section>
        <nav aria-label="Explore HiMeet chess" className="flex flex-wrap gap-4 text-sm">
          <a className="underline" href="/chess/">Play online chess / Играть в шахматы</a>
          <a className="underline" href="/puzzles/">Chess puzzles / Шахматные задачи</a>
          <a className="underline" href="/communities/">Chess communities / Сообщества</a>
          <a className="underline" href="/join/">Create a HiMeet profile / Создать профиль</a>
        </nav>
      </main>}>
      <Content />
    </Suspense>
  );
}
